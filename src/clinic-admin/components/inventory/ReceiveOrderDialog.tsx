import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Card } from '@/components/ui/card';
import { Camera, Sparkles, Loader2, Check } from 'lucide-react';
import { toast } from 'sonner';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clinicId: string | null;
  branchId: string | null;
  purchaseOrder: {
    id: string;
    po_number: string;
    vendor_id: string;
    total_amount: number | null;
  } | null;
  onReceived: () => void;
}

interface POLine {
  id: string;
  inventory_item_id: string;
  quantity_ordered: number;
  quantity_received: number;
  unit_price: number;
  item_name: string;
  // editable
  qty_now: number;
  batch_number: string;
  manufacture_date: string;
  expiry_date: string;
  rejected: number;
  rejection_reason: string;
  photo_path: string | null;
  uploading: boolean;
  extracting: boolean;
  verified: boolean;
}

const genGrnNumber = () => {
  const y = new Date().getFullYear().toString().slice(-2);
  const r = Math.floor(Math.random() * 100000).toString().padStart(5, '0');
  return `GRN-${y}-${r}`;
};

export function ReceiveOrderDialog({ open, onOpenChange, clinicId, branchId, purchaseOrder, onReceived }: Props) {
  const [saving, setSaving] = useState(false);
  const [loadingLines, setLoadingLines] = useState(false);
  const [lines, setLines] = useState<POLine[]>([]);
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split('T')[0]);
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [billFile, setBillFile] = useState<File | null>(null);
  const [addExpense, setAddExpense] = useState(false);
  const [expense, setExpense] = useState({ description: '', amount: 0, payment_method: 'cash', notes: '' });

  useEffect(() => {
    if (!open || !purchaseOrder) return;
    void loadLines();
  }, [open, purchaseOrder?.id]);

  const loadLines = async () => {
    if (!purchaseOrder) return;
    setLoadingLines(true);
    const { data, error } = await supabase
      .from('purchase_order_items')
      .select('id, inventory_item_id, quantity_ordered, quantity_received, unit_price, expected_batch_number, expected_expiry_date, inventory_items(item_name)')
      .eq('purchase_order_id', purchaseOrder.id);
    if (error) { toast.error(error.message); setLoadingLines(false); return; }
    const mapped: POLine[] = (data || []).map((r: any) => {
      const remaining = Math.max((r.quantity_ordered || 0) - (r.quantity_received || 0), 0);
      return {
        id: r.id,
        inventory_item_id: r.inventory_item_id,
        quantity_ordered: r.quantity_ordered || 0,
        quantity_received: r.quantity_received || 0,
        unit_price: r.unit_price || 0,
        item_name: r.inventory_items?.item_name || 'Item',
        qty_now: remaining,
        batch_number: r.expected_batch_number || '',
        manufacture_date: '',
        expiry_date: r.expected_expiry_date || '',
        rejected: 0,
        rejection_reason: '',
        photo_path: null,
        uploading: false,
        extracting: false,
        verified: false,
      };
    });
    setLines(mapped);
    setLoadingLines(false);
  };

  const updateLine = (id: string, patch: Partial<POLine>) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const handlePhoto = async (lineId: string, file: File) => {
    if (!clinicId || !purchaseOrder) return;
    updateLine(lineId, { uploading: true });
    try {
      const ext = file.name.split('.').pop() || 'jpg';
      const path = `${clinicId}/${purchaseOrder.id}/${lineId}-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from('product-photos').upload(path, file, { upsert: true });
      if (upErr) throw upErr;
      updateLine(lineId, { photo_path: path, uploading: false, extracting: true });

      // Call AI extraction
      const { data, error } = await supabase.functions.invoke('extract-product-details', {
        body: { photo_path: path },
      });
      if (error) throw error;
      if (data && !data.error) {
        const patch: Partial<POLine> = { extracting: false };
        if (data.batch_number) patch.batch_number = String(data.batch_number);
        if (data.expiry_date) patch.expiry_date = data.expiry_date;
        if (data.manufacture_date) patch.manufacture_date = data.manufacture_date;
        updateLine(lineId, patch);
        toast.success('Details extracted from photo — please review');
      } else {
        updateLine(lineId, { extracting: false });
        toast.warning('Photo saved but AI extraction failed');
      }
    } catch (e: any) {
      updateLine(lineId, { uploading: false, extracting: false });
      toast.error(e.message || 'Photo upload failed');
    }
  };

  const reset = () => {
    setInvoiceDate(new Date().toISOString().split('T')[0]);
    setInvoiceNumber('');
    setBillFile(null);
    setAddExpense(false);
    setExpense({ description: '', amount: 0, payment_method: 'cash', notes: '' });
    setLines([]);
  };

  const handleReceive = async () => {
    if (!clinicId || !purchaseOrder) return;
    if (!invoiceNumber.trim()) { toast.error('Invoice number is required'); return; }
    const activeLines = lines.filter((l) => l.qty_now > 0);
    if (activeLines.length === 0) { toast.error('Set receive quantity for at least one item'); return; }
    for (const l of activeLines) {
      if (!l.batch_number.trim()) { toast.error(`Batch number required for ${l.item_name}`); return; }
      if (!l.expiry_date) { toast.error(`Expiry date required for ${l.item_name}`); return; }
    }

    setSaving(true);
    try {
      // 1. Upload bill
      let billPath: string | null = null;
      if (billFile) {
        const ext = billFile.name.split('.').pop();
        const path = `${clinicId}/${purchaseOrder.id}/${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage.from('purchase-bills').upload(path, billFile);
        if (upErr) throw new Error(`Bill upload failed: ${upErr.message}`);
        billPath = path;
      }

      // 2. Create GRN (no autofill — we'll insert items manually)
      const grnPayload = {
        clinic_id: clinicId,
        branch_id: branchId,
        vendor_id: purchaseOrder.vendor_id,
        purchase_order_id: purchaseOrder.id,
        grn_number: genGrnNumber(),
        grn_date: new Date().toISOString().split('T')[0],
        invoice_date: invoiceDate,
        invoice_number: invoiceNumber.trim(),
        invoice_amount: activeLines.reduce((s, l) => s + l.qty_now * l.unit_price, 0),
        notes: billPath ? `bill:${billPath}` : null,
        status: 'received',
      };
      const { data: grn, error: grnErr } = await supabase
        .from('goods_received_notes').insert(grnPayload).select('id').single();
      if (grnErr) throw new Error(`GRN failed: ${grnErr.message}`);

      // 3. Insert grn_items for each active line — trigger handles stock, batch, PO status
      const itemsPayload = activeLines.map((l) => ({
        grn_id: grn.id,
        po_item_id: l.id,
        inventory_item_id: l.inventory_item_id,
        quantity_received: l.qty_now,
        quantity_accepted: Math.max(l.qty_now - l.rejected, 0),
        quantity_rejected: l.rejected,
        rejection_reason: l.rejection_reason || null,
        unit_price: l.unit_price,
        total_amount: l.qty_now * l.unit_price,
        batch_number: l.batch_number.trim(),
        manufacture_date: l.manufacture_date || null,
        expiry_date: l.expiry_date,
        product_photo_path: l.photo_path,
        verified: l.verified,
      }));
      const { error: itemsErr } = await supabase.from('grn_items').insert(itemsPayload);
      if (itemsErr) throw new Error(`GRN items failed: ${itemsErr.message}`);

      // 4. Optional expense
      if (addExpense && expense.amount > 0) {
        await supabase.from('expenses').insert({
          clinic_id: clinicId, branch_id: branchId, vendor_id: purchaseOrder.vendor_id,
          description: expense.description || `Expense for ${purchaseOrder.po_number}`,
          amount: expense.amount, payment_method: expense.payment_method,
          notes: expense.notes || null, expense_date: invoiceDate, status: 'approved',
        });
      }

      toast.success(`Stock received for ${purchaseOrder.po_number} — batches added, vendor linked`);
      reset();
      onOpenChange(false);
      onReceived();
    } catch (e: any) {
      toast.error(e.message || 'Failed to receive order');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) reset(); onOpenChange(o); }}>
      <DialogContent className="max-w-5xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Receive Order {purchaseOrder?.po_number}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label>Invoice Date *</Label>
              <Input type="date" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Invoice Number *</Label>
              <Input value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} placeholder="INV-12345" />
            </div>
            <div className="space-y-1">
              <Label>Bill / Invoice Image</Label>
              <Input type="file" accept="image/*,application/pdf" onChange={(e) => setBillFile(e.target.files?.[0] || null)} />
            </div>
          </div>

          <div className="border rounded-md">
            <div className="px-3 py-2 bg-muted text-sm font-medium">Line Items (set qty, batch, expiry; click 📷 to auto-extract from product label)</div>
            {loadingLines ? (
              <div className="p-6 text-center text-sm text-muted-foreground">Loading items…</div>
            ) : lines.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">No outstanding items on this PO</div>
            ) : (
              <div className="divide-y">
                {lines.map((l) => {
                  const remaining = Math.max(l.quantity_ordered - l.quantity_received, 0);
                  return (
                    <Card key={l.id} className="p-3 border-0 rounded-none">
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div>
                          <div className="font-medium text-sm">{l.item_name}</div>
                          <div className="text-xs text-muted-foreground">
                            Ordered {l.quantity_ordered} · Already received {l.quantity_received} · Remaining {remaining}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            id={`photo-${l.id}`}
                            type="file"
                            accept="image/*"
                            capture="environment"
                            className="hidden"
                            onChange={(e) => { const f = e.target.files?.[0]; if (f) handlePhoto(l.id, f); }}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => document.getElementById(`photo-${l.id}`)?.click()}
                            disabled={l.uploading || l.extracting}
                          >
                            {l.uploading ? <Loader2 className="h-4 w-4 animate-spin" /> :
                             l.extracting ? <Sparkles className="h-4 w-4 animate-pulse text-primary" /> :
                             l.photo_path ? <Check className="h-4 w-4 text-scoring-excellent" /> :
                             <Camera className="h-4 w-4" />}
                            <span className="ml-1">
                              {l.uploading ? 'Uploading' : l.extracting ? 'Reading…' : l.photo_path ? 'Photo' : 'Capture'}
                            </span>
                          </Button>
                          <div className="flex items-center gap-1">
                            <Checkbox
                              id={`v-${l.id}`}
                              checked={l.verified}
                              onCheckedChange={(c) => updateLine(l.id, { verified: !!c })}
                            />
                            <Label htmlFor={`v-${l.id}`} className="text-xs cursor-pointer">Verified</Label>
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
                        <div className="space-y-1">
                          <Label className="text-xs">Qty Receiving</Label>
                          <Input type="number" min={0} max={remaining} value={l.qty_now}
                            onChange={(e) => updateLine(l.id, { qty_now: parseFloat(e.target.value) || 0 })} />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Batch No *</Label>
                          <Input value={l.batch_number} placeholder="BATCH-001"
                            onChange={(e) => updateLine(l.id, { batch_number: e.target.value })} />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Mfg Date</Label>
                          <Input type="date" value={l.manufacture_date}
                            onChange={(e) => updateLine(l.id, { manufacture_date: e.target.value })} />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Expiry *</Label>
                          <Input type="date" value={l.expiry_date}
                            onChange={(e) => updateLine(l.id, { expiry_date: e.target.value })} />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Rejected</Label>
                          <Input type="number" min={0} max={l.qty_now} value={l.rejected}
                            onChange={(e) => updateLine(l.id, { rejected: parseFloat(e.target.value) || 0 })} />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Rejection Reason</Label>
                          <Input value={l.rejection_reason} placeholder="—"
                            onChange={(e) => updateLine(l.id, { rejection_reason: e.target.value })} />
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 pt-2 border-t">
            <Checkbox id="add-expense" checked={addExpense} onCheckedChange={(c) => setAddExpense(!!c)} />
            <Label htmlFor="add-expense" className="cursor-pointer">Record as Expense</Label>
          </div>

          {addExpense && (
            <div className="space-y-3 p-3 rounded-md bg-muted/40">
              <div className="space-y-1">
                <Label>Description</Label>
                <Input value={expense.description} onChange={(e) => setExpense({ ...expense, description: e.target.value })} placeholder="Stock purchase" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Amount (₹) *</Label>
                  <Input type="number" min={0} value={expense.amount}
                    onChange={(e) => setExpense({ ...expense, amount: parseFloat(e.target.value) || 0 })} />
                </div>
                <div className="space-y-1">
                  <Label>Payment Method</Label>
                  <select className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                    value={expense.payment_method}
                    onChange={(e) => setExpense({ ...expense, payment_method: e.target.value })}>
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="card">Card</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cheque">Cheque</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1">
                <Label>Notes</Label>
                <Textarea rows={2} value={expense.notes} onChange={(e) => setExpense({ ...expense, notes: e.target.value })} />
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={handleReceive} disabled={saving || loadingLines}>
            {saving ? 'Receiving…' : 'Receive Stock'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
