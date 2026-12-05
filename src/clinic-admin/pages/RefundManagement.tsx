import { useState, useEffect, useCallback } from 'react';
import { useTablePagination } from '@/hooks/useTablePagination';
import { DataPagination } from '@/components/ui/data-pagination';
import { supabase } from '@/integrations/supabase/client';
import { updateInvoicePaymentStatus } from '@/components/billing/core';
import { useClinic } from '@/hooks/useClinic';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Search, CheckCircle, XCircle, RotateCcw, Plus } from 'lucide-react';
import { format } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { insertStockTransactionSafe } from '@/components/inventory/core/insertStockTransactionSafe';

interface Refund {
  id: string;
  refund_number: string;
  refund_amount: number;
  refund_method: string;
  refund_reason: string;
  refund_category: string;
  status: string;
  invoice_id: string | null;
  created_at: string;
}

export default function RefundManagement() {
  const { clinic } = useClinic();
  const { user } = useAuth();
  const [refunds, setRefunds] = useState<Refund[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const fetchRefunds = useCallback(async () => {
    if (!clinic?.id) return;
    setLoading(true);
    const { data, error } = await supabase.from('refunds' as any)
      .select('*').eq('clinic_id', clinic.id).order('created_at', { ascending: false });
    if (error) { console.error(error); toast.error('Failed to load refunds'); }
    else setRefunds((data as unknown as Refund[]) || []);
    setLoading(false);
  }, [clinic?.id]);

  useEffect(() => { fetchRefunds(); }, [fetchRefunds]);

  const [createOpen, setCreateOpen] = useState(false);
  const [newRefund, setNewRefund] = useState({ invoice_number: '', refund_amount: '', refund_method: 'cash', refund_reason: '', refund_category: 'service_issue' });
  const [invoiceLookup, setInvoiceLookup] = useState<any>(null);
  const [lookingUp, setLookingUp] = useState(false);

  const lookupInvoice = async () => {
    if (!newRefund.invoice_number || !clinic?.id) return;
    setLookingUp(true);
    const { data } = await supabase.from('invoices').select('id, invoice_number, total_amount, paid_amount, patient_id, profiles:patient_id(full_name)').eq('clinic_id', clinic.id).eq('invoice_number', newRefund.invoice_number).single();
    setInvoiceLookup(data || null);
    if (!data) toast.error('Invoice not found');
    setLookingUp(false);
  };

  const generateRefundNumber = () => {
    const yr = new Date().getFullYear().toString().slice(-2);
    const seq = String(refunds.length + 1).padStart(6, '0');
    return `RFN-${yr}-${seq}`;
  };

  const handleCreateRefund = async () => {
    if (!clinic?.id || !invoiceLookup) { toast.error('Please look up a valid invoice first'); return; }
    const amt = parseFloat(newRefund.refund_amount);
    if (!amt || amt <= 0) { toast.error('Enter a valid amount'); return; }
    if (amt > (invoiceLookup.paid_amount || 0)) { toast.error('Refund cannot exceed paid amount'); return; }

    const { error } = await supabase.from('refunds' as any).insert({
      clinic_id: clinic.id,
      invoice_id: invoiceLookup.id,
      patient_id: invoiceLookup.patient_id,
      refund_number: generateRefundNumber(),
      refund_amount: amt,
      refund_method: newRefund.refund_method,
      refund_reason: newRefund.refund_reason,
      refund_category: newRefund.refund_category,
      status: 'pending',
      requested_by: user?.id,
    } as any);

    if (error) { toast.error(error.message); return; }
    toast.success('Refund created');
    setCreateOpen(false);
    setNewRefund({ invoice_number: '', refund_amount: '', refund_method: 'cash', refund_reason: '', refund_category: 'service_issue' });
    setInvoiceLookup(null);
    fetchRefunds();
  };

  const filtered = refunds.filter(r => r.refund_number?.toLowerCase().includes(search.toLowerCase()) || r.refund_reason?.toLowerCase().includes(search.toLowerCase()));
  const { paginatedData: paginatedRefunds, currentPage, pageSize, totalItems, setCurrentPage, setPageSize: handlePageSizeChange } = useTablePagination(filtered);

  const getStatusBadge = (status: string) => {
    const colors: Record<string, string> = { pending: 'bg-amber-100 text-amber-800', approved: 'bg-green-100 text-green-800', processed: 'bg-blue-100 text-blue-800', rejected: 'bg-red-100 text-red-800' };
    return <Badge className={colors[status] || 'bg-muted text-muted-foreground'}>{status}</Badge>;
  };

  const restoreInventoryForRefund = async (refundId: string, invoiceId: string | null) => {
    if (!invoiceId || !clinic?.id) return;

    try {
      // Fetch invoice items that have inventory references
      const { data: invoiceItems } = await supabase
        .from('invoice_items')
        .select('item_type, inventory_item_id, quantity, ref_id')
        .eq('invoice_id', invoiceId);

      if (!invoiceItems || invoiceItems.length === 0) return;

      // 1. Restore product/medicine/consumable stock.
      // The DB trigger `update_stock_on_transaction` applies the delta
      // atomically when a stock_transactions row is inserted.
      // Do NOT manually update inventory_items.current_stock or it will double-count.
      const productItems = (invoiceItems as any[]).filter(
        (item: any) => ['product', 'medicine', 'consumable'].includes(item.item_type) && item.inventory_item_id
      );

      for (const item of productItems) {
        await insertStockTransactionSafe({
          clinicId: clinic.id,
          inventoryItemId: item.inventory_item_id,
          quantity: item.quantity,
          transactionType: 'refund_restore',
          referenceId: refundId,
          referenceType: 'refund',
          unitPrice: 0,
          notes: `Stock restored due to refund`,
        });
      }

      // 2. Restore procedure consumables (trigger applies the delta)
      const procedureItems = (invoiceItems as any[]).filter(
        (item: any) => ['consultation', 'procedure', 'lab_test'].includes(item.item_type) && item.ref_id
      );

      for (const item of procedureItems) {
        const { data: consumables } = await supabase
          .from('procedure_consumables_map')
          .select('inventory_item_id, default_quantity')
          .eq('procedure_id', item.ref_id);

        if (consumables) {
          for (const consumable of consumables) {
            const restoreQty = (consumable.default_quantity || 1) * item.quantity;

            await insertStockTransactionSafe({
              clinicId: clinic.id,
              inventoryItemId: consumable.inventory_item_id,
              quantity: restoreQty,
              transactionType: 'refund_restore',
              referenceId: refundId,
              referenceType: 'refund',
              unitPrice: 0,
              notes: `Consumable restored due to refund`,
            });
          }
        }
      }
    } catch (err) {
      console.error('Error restoring inventory for refund:', err);
      // Don't block the refund — log but continue
    }
  };

  const updateStatus = async (id: string, newStatus: string) => {
    const refund = refunds.find(r => r.id === id);

    const { error } = await supabase.from('refunds' as any).update({
      status: newStatus,
      ...(newStatus === 'approved' ? { approved_by: user?.id, approved_at: new Date().toISOString() } : {}),
      ...(newStatus === 'processed' ? { processed_at: new Date().toISOString() } : {})
    } as any).eq('id', id);

    if (error) {
      toast.error(error.message);
      return;
    }

    // Restore inventory when refund is processed
    if (newStatus === 'processed' && refund?.invoice_id) {
      await restoreInventoryForRefund(id, refund.invoice_id);

      // Update invoice paid_amount and status to reflect the refund
      try {
        const { data: invoiceData } = await supabase
          .from('invoices')
          .select('total_amount, paid_amount')
          .eq('id', refund.invoice_id)
          .single();

        if (invoiceData) {
          const newPaid = Math.max(0, (invoiceData.paid_amount || 0) - refund.refund_amount);
          await updateInvoicePaymentStatus(refund.invoice_id, invoiceData.total_amount, newPaid);
        }
      } catch (err) {
        console.error('Error updating invoice after refund:', err);
      }

      // Refund-as-voucher: issue a voucher to the patient
      if (refund.refund_method === 'voucher' && clinic?.id) {
        try {
          const { data: invForPatient } = await supabase
            .from('invoices')
            .select('patient_id')
            .eq('id', refund.invoice_id)
            .single();
          const patientId = (invForPatient as any)?.patient_id;
          if (patientId) {
            const code = `RFND-${refund.refund_number || Date.now().toString(36).toUpperCase()}`;
            await supabase.from('vouchers').insert({
              patient_id: patientId,
              clinic_id: clinic.id,
              code,
              amount: refund.refund_amount,
              notes: `Refund-to-voucher for invoice ${refund.invoice_id}`,
              created_by: user?.id || null,
            } as any);
            toast.success(`Voucher ${code} issued for ₹${refund.refund_amount}`);
          }
        } catch (err) {
          console.error('Error issuing refund voucher:', err);
          toast.error('Refund processed but voucher issuance failed');
        }
      }
    }

    toast.success(`Refund ${newStatus}`);
    fetchRefunds();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Refund Management</h1>
          <p className="text-sm text-muted-foreground">Track and approve patient refund requests</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />New Refund
        </Button>
      </div>

      {/* Create Refund Dialog */}
      <Dialog open={createOpen} onOpenChange={(o) => { setCreateOpen(o); if (!o) { setInvoiceLookup(null); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Create New Refund</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Invoice Number</Label>
              <div className="flex gap-2">
                <Input placeholder="INV-25-000001" value={newRefund.invoice_number} onChange={e => setNewRefund({ ...newRefund, invoice_number: e.target.value })} />
                <Button variant="outline" onClick={lookupInvoice} disabled={lookingUp}>Lookup</Button>
              </div>
              {invoiceLookup && (
                <div className="text-sm p-2 bg-muted rounded-md">
                  <p><strong>Patient:</strong> {(invoiceLookup.profiles as any)?.full_name}</p>
                  <p><strong>Total:</strong> ₹{invoiceLookup.total_amount} | <strong>Paid:</strong> ₹{invoiceLookup.paid_amount}</p>
                </div>
              )}
            </div>
            <div className="space-y-2">
              <Label>Refund Amount (₹)</Label>
              <Input type="number" placeholder="0" value={newRefund.refund_amount} onChange={e => setNewRefund({ ...newRefund, refund_amount: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Refund Method</Label>
              <Select value={newRefund.refund_method} onValueChange={v => setNewRefund({ ...newRefund, refund_method: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="wallet">Wallet Credit</SelectItem>
                  <SelectItem value="voucher">Voucher</SelectItem>
                  <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                  <SelectItem value="original_method">Original Payment Method</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={newRefund.refund_category} onValueChange={v => setNewRefund({ ...newRefund, refund_category: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="service_issue">Service Issue</SelectItem>
                  <SelectItem value="overcharge">Overcharge</SelectItem>
                  <SelectItem value="cancellation">Cancellation</SelectItem>
                  <SelectItem value="product_return">Product Return</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Reason</Label>
              <Textarea placeholder="Describe reason for refund..." value={newRefund.refund_reason} onChange={e => setNewRefund({ ...newRefund, refund_reason: e.target.value })} />
            </div>
            <Button className="w-full" onClick={handleCreateRefund} disabled={!invoiceLookup}>Create Refund</Button>
          </div>
        </DialogContent>
      </Dialog>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search refunds..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Refund #</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-32">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  <RotateCcw className="h-8 w-8 mx-auto mb-2 text-muted-foreground/50" />
                  No refunds yet
                </TableCell></TableRow>
              ) : paginatedRefunds.map(r => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium font-mono">{r.refund_number}</TableCell>
                  <TableCell>{format(new Date(r.created_at), 'dd MMM yyyy')}</TableCell>
                  <TableCell className="font-medium">₹{r.refund_amount.toLocaleString()}</TableCell>
                  <TableCell><Badge variant="outline">{r.refund_method}</Badge></TableCell>
                  <TableCell className="max-w-[200px] truncate">{r.refund_reason}</TableCell>
                  <TableCell>{getStatusBadge(r.status)}</TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      {r.status === 'pending' && (
                        <>
                          <Button variant="ghost" size="icon" onClick={() => updateStatus(r.id, 'approved')} title="Approve"><CheckCircle className="h-4 w-4 text-green-600" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => updateStatus(r.id, 'rejected')} title="Reject"><XCircle className="h-4 w-4 text-destructive" /></Button>
                        </>
                      )}
                      {r.status === 'approved' && (
                        <Button variant="ghost" size="sm" onClick={() => updateStatus(r.id, 'processed')}>Process</Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <DataPagination currentPage={currentPage} totalItems={totalItems} pageSize={pageSize} onPageChange={setCurrentPage} onPageSizeChange={handlePageSizeChange} />
    </div>
  );
}
