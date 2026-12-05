import { loadClinicDoctors } from '@/lib/clinicDoctors';
import { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { Package, History, Send, Beaker, Plus } from 'lucide-react';

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  item: any | null;
  onRefresh?: () => void;
}

export function ProductDetailDialog({ open, onOpenChange, item, onRefresh }: Props) {
  const { clinic } = useClinic();
  const [tab, setTab] = useState('overview');
  const [staff, setStaff] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [issues, setIssues] = useState<any[]>([]);
  const [consumption, setConsumption] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const isRetailOnly = (item?.product_type || 'both') === 'retail';

  // Issue form
  const [issueForm, setIssueForm] = useState({
    issued_by: '',
    issued_to: '',
    quantity: 1,
    unit: '',
    issued_at: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
    notes: '',
  });

  // Consumption form
  const [consForm, setConsForm] = useState({
    consumed_by: '',
    quantity_used: 1,
    unit: '',
    service_id: '',
    notes: '',
  });

  const staffMap = useMemo(() => {
    const m = new Map<string, string>();
    staff.forEach(s => m.set(s.user_id, s.full_name || 'Staff'));
    return m;
  }, [staff]);

  const serviceMap = useMemo(() => {
    const m = new Map<string, string>();
    services.forEach(s => m.set(s.id, s.procedure_name || s.name));
    return m;
  }, [services]);

  useEffect(() => {
    if (!open || !item?.id || !clinic?.id) return;
    setIssueForm(f => ({ ...f, unit: item.unit_of_measure || '' }));
    setConsForm(f => ({ ...f, unit: item.unit_of_measure || '' }));
    fetchAll();
  }, [open, item?.id, clinic?.id]);

  const fetchAll = async () => {
    if (!clinic?.id || !item?.id) return;
    setLoading(true);
    try {
      const [staffRes, svcRes, issuesRes, consRes, txRes, batchesRes] = await Promise.all([
        loadClinicDoctors(clinic.id).then(data => ({ data })),
        supabase.from('procedures' as any)
          .select('id, procedure_name')
          .eq('clinic_id', clinic.id)
          .eq('is_active', true)
          .order('procedure_name')
          .limit(500),
        supabase.from('stock_issues' as any)
          .select('*')
          .eq('clinic_id', clinic.id)
          .eq('inventory_item_id', item.id)
          .order('issued_at', { ascending: false })
          .limit(100),
        supabase.from('stock_consumption' as any)
          .select('*')
          .eq('clinic_id', clinic.id)
          .eq('inventory_item_id', item.id)
          .order('consumed_at', { ascending: false })
          .limit(100),
        supabase.from('stock_transactions' as any)
          .select('*')
          .eq('clinic_id', clinic.id)
          .eq('inventory_item_id', item.id)
          .order('transaction_date', { ascending: false })
          .limit(200),
        supabase.from('inventory_batches' as any)
          .select('*, vendors(vendor_name), goods_received_notes(grn_number)')
          .eq('clinic_id', clinic.id)
          .eq('inventory_item_id', item.id)
          .order('expiry_date', { ascending: true, nullsFirst: false }),
      ]);
      setStaff(staffRes.data ?? []);
      setServices((svcRes.data as any[]) ?? []);
      setIssues((issuesRes.data as any[]) ?? []);
      setConsumption((consRes.data as any[]) ?? []);
      setHistory((txRes.data as any[]) ?? []);
      setBatches((batchesRes.data as any[]) ?? []);
    } catch (e: any) {
      toast.error(e.message || 'Failed to load');
    } finally {
      setLoading(false);
    }
  };

  const handleIssue = async () => {
    if (!clinic?.id || !item?.id) return;
    if (isRetailOnly) {
      toast.error('Retail-only products cannot be issued');
      return;
    }
    if (!issueForm.issued_by || !issueForm.issued_to || issueForm.quantity <= 0) {
      toast.error('Fill all required fields');
      return;
    }
    if (issueForm.issued_by === issueForm.issued_to) {
      toast.error('Issued By and Issued To must differ');
      return;
    }
    try {
      const { error } = await supabase.from('stock_issues' as any).insert({
        clinic_id: clinic.id,
        branch_id: item.branch_id || null,
        inventory_item_id: item.id,
        issued_by: issueForm.issued_by,
        issued_to: issueForm.issued_to,
        quantity: issueForm.quantity,
        unit: issueForm.unit || item.unit_of_measure,
        issued_at: new Date(issueForm.issued_at).toISOString(),
        notes: issueForm.notes || null,
      });
      if (error) throw error;
      toast.success('Product issued');
      setIssueForm({
        issued_by: '',
        issued_to: '',
        quantity: 1,
        unit: item.unit_of_measure || '',
        issued_at: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
        notes: '',
      });
      fetchAll();
      onRefresh?.();
    } catch (e: any) {
      toast.error(e.message || 'Failed to issue');
    }
  };

  const handleConsume = async () => {
    if (!clinic?.id || !item?.id) return;
    if (isRetailOnly) {
      toast.error('Retail-only products cannot be consumed');
      return;
    }
    if (!consForm.consumed_by || consForm.quantity_used <= 0) {
      toast.error('Fill all required fields');
      return;
    }
    try {
      const unitCost = Number(item.purchase_price) || 0;
      const { error } = await supabase.from('stock_consumption' as any).insert({
        clinic_id: clinic.id,
        branch_id: item.branch_id || null,
        inventory_item_id: item.id,
        quantity_used: consForm.quantity_used,
        unit_cost: unitCost,
        total_cost: unitCost * consForm.quantity_used,
        consumed_by: consForm.consumed_by,
        consumed_at: new Date().toISOString(),
        consumption_type: 'manual',
        reference_type: consForm.service_id ? 'procedure' : null,
        reference_id: consForm.service_id || null,
        notes: consForm.notes || null,
      });
      if (error) throw error;
      toast.success('Consumption recorded');
      setConsForm({
        consumed_by: '',
        quantity_used: 1,
        unit: item.unit_of_measure || '',
        service_id: '',
        notes: '',
      });
      fetchAll();
      onRefresh?.();
    } catch (e: any) {
      toast.error(e.message || 'Failed to record consumption');
    }
  };

  if (!item) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            {item.item_name}
            {item.product_type && (
              <Badge variant="outline" className="capitalize ml-2">{item.product_type}</Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="w-full justify-start">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="issue" disabled={isRetailOnly}>
              <Send className="h-3.5 w-3.5 mr-1.5" />Issue
            </TabsTrigger>
            <TabsTrigger value="consumption" disabled={isRetailOnly}>
              <Beaker className="h-3.5 w-3.5 mr-1.5" />Consumption
            </TabsTrigger>
            <TabsTrigger value="batches">
              <Package className="h-3.5 w-3.5 mr-1.5" />Batches
            </TabsTrigger>
            <TabsTrigger value="history">
              <History className="h-3.5 w-3.5 mr-1.5" />Stock History
            </TabsTrigger>
          </TabsList>

          {/* OVERVIEW */}
          <TabsContent value="overview" className="space-y-2 pt-4">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
              <Field label="Code" value={item.item_code} />
              <Field label="SKU" value={item.sku} />
              <Field label="Category" value={item.item_category} />
              <Field label="Usage Type" value={item.product_type || 'both'} />
              <Field label="Unit" value={item.unit_of_measure} />
              <Field label="Pack Size" value={item.pack_size} />
              <Field label="MRP" value={item.mrp ? `₹${item.mrp}` : '-'} />
              <Field label="Selling Price" value={item.selling_price ? `₹${item.selling_price}` : '-'} />
              <Field label="Cost" value={item.purchase_price ? `₹${item.purchase_price}` : '-'} />
              <Field label="GST %" value={item.gst_percent != null ? `${item.gst_percent}%` : '-'} />
              <Field label="HSN" value={item.hsn_code} />
              <Field label="Current Stock" value={item.current_stock ?? 0} />
              <Field label="Min Stock" value={item.minimum_stock} />
              <Field label="Manufacturer" value={item.manufacturer} />
              <Field label="Strength" value={item.strength} />
            </div>
            {item.description && (
              <div className="pt-2">
                <Label className="text-xs text-muted-foreground">Description</Label>
                <p className="text-sm">{item.description}</p>
              </div>
            )}
          </TabsContent>

          {/* ISSUE */}
          <TabsContent value="issue" className="space-y-4 pt-4">
            <div className="grid grid-cols-2 gap-3 p-4 border rounded-lg bg-muted/30">
              <div>
                <Label>Date *</Label>
                <Input
                  type="datetime-local"
                  value={issueForm.issued_at}
                  onChange={(e) => setIssueForm({ ...issueForm, issued_at: e.target.value })}
                />
              </div>
              <div>
                <Label>Quantity *</Label>
                <Input
                  type="number"
                  min={1}
                  value={issueForm.quantity}
                  onChange={(e) => setIssueForm({ ...issueForm, quantity: parseFloat(e.target.value) || 0 })}
                />
              </div>
              <div>
                <Label>Issued By *</Label>
                <Select value={issueForm.issued_by} onValueChange={v => setIssueForm({ ...issueForm, issued_by: v })}>
                  <SelectTrigger><SelectValue placeholder="Select staff" /></SelectTrigger>
                  <SelectContent>
                    {staff.map((s: any) => (
                      <SelectItem key={s.user_id} value={s.user_id}>
                        {s.full_name || 'Staff'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Issued To *</Label>
                <Select value={issueForm.issued_to} onValueChange={v => setIssueForm({ ...issueForm, issued_to: v })}>
                  <SelectTrigger><SelectValue placeholder="Select staff" /></SelectTrigger>
                  <SelectContent>
                    {staff.map((s: any) => (
                      <SelectItem key={s.user_id} value={s.user_id}>
                        {s.full_name || 'Staff'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2">
                <Label>Notes</Label>
                <Input
                  value={issueForm.notes}
                  onChange={(e) => setIssueForm({ ...issueForm, notes: e.target.value })}
                  placeholder="Optional"
                />
              </div>
              <div className="col-span-2">
                <Button onClick={handleIssue} className="w-full">
                  <Plus className="h-4 w-4 mr-2" />Issue Product
                </Button>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-semibold mb-2">Issue History</h4>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Qty</TableHead>
                    <TableHead>Issued By</TableHead>
                    <TableHead>Issued To</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {issues.length === 0 ? (
                    <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground text-sm">No issues yet</TableCell></TableRow>
                  ) : issues.map(r => (
                    <TableRow key={r.id}>
                      <TableCell className="text-xs">{format(new Date(r.issued_at), 'MMM d, yyyy HH:mm')}</TableCell>
                      <TableCell>{r.quantity} {r.unit}</TableCell>
                      <TableCell className="text-xs">{staffMap.get(r.issued_by) || '-'}</TableCell>
                      <TableCell className="text-xs">{staffMap.get(r.issued_to) || '-'}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{r.notes || '-'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          {/* CONSUMPTION */}
          <TabsContent value="consumption" className="space-y-4 pt-4">
            <div className="grid grid-cols-2 gap-3 p-4 border rounded-lg bg-muted/30">
              <div>
                <Label>Issued By *</Label>
                <Select value={consForm.consumed_by} onValueChange={v => setConsForm({ ...consForm, consumed_by: v })}>
                  <SelectTrigger><SelectValue placeholder="Select staff" /></SelectTrigger>
                  <SelectContent>
                    {staff.map((s: any) => (
                      <SelectItem key={s.user_id} value={s.user_id}>
                        {s.full_name || 'Staff'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Service / Procedure</Label>
                <Select value={consForm.service_id} onValueChange={v => setConsForm({ ...consForm, service_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Optional" /></SelectTrigger>
                  <SelectContent>
                    {services.map((s: any) => (
                      <SelectItem key={s.id} value={s.id}>{s.procedure_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Measurement *</Label>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={consForm.quantity_used}
                  onChange={(e) => setConsForm({ ...consForm, quantity_used: parseFloat(e.target.value) || 0 })}
                />
              </div>
              <div>
                <Label>Unit</Label>
                <Input
                  value={consForm.unit}
                  onChange={(e) => setConsForm({ ...consForm, unit: e.target.value })}
                  placeholder="ml, g, etc."
                />
              </div>
              <div className="col-span-2">
                <Label>Notes</Label>
                <Input
                  value={consForm.notes}
                  onChange={(e) => setConsForm({ ...consForm, notes: e.target.value })}
                  placeholder="Optional"
                />
              </div>
              <div className="col-span-2">
                <Button onClick={handleConsume} className="w-full">
                  <Plus className="h-4 w-4 mr-2" />Add Consumption
                </Button>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-semibold mb-2">Consumption History</h4>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Qty</TableHead>
                    <TableHead>By</TableHead>
                    <TableHead>Service</TableHead>
                    <TableHead>Type</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {consumption.length === 0 ? (
                    <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground text-sm">No consumption yet</TableCell></TableRow>
                  ) : consumption.map(r => (
                    <TableRow key={r.id} className={r.reversed_at ? 'opacity-50' : ''}>
                      <TableCell className="text-xs">{format(new Date(r.consumed_at), 'MMM d, yyyy HH:mm')}</TableCell>
                      <TableCell>{r.quantity_used}</TableCell>
                      <TableCell className="text-xs">{staffMap.get(r.consumed_by) || '-'}</TableCell>
                      <TableCell className="text-xs">{r.reference_id ? (serviceMap.get(r.reference_id) || '-') : '-'}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[10px] capitalize">
                          {r.reversed_at ? 'reversed' : (r.consumption_type || 'auto')}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          {/* STOCK HISTORY */}
          <TabsContent value="history" className="pt-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Before</TableHead>
                  <TableHead className="text-right">After</TableHead>
                  <TableHead>Reason / Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground text-sm">No stock movements yet</TableCell></TableRow>
                ) : history.map(r => {
                  const isOut = ['out', 'consumption', 'sale', 'damaged', 'expired', 'transfer_out', 'internal_use'].some(k => String(r.transaction_type).toLowerCase().includes(k));
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="text-xs">{format(new Date(r.transaction_date), 'MMM d, yyyy')}</TableCell>
                      <TableCell>
                        <Badge variant={isOut ? 'destructive' : 'secondary'} className="text-[10px] capitalize">
                          {r.transaction_type}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">{isOut ? '-' : '+'}{r.quantity}</TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground">{r.stock_before ?? '-'}</TableCell>
                      <TableCell className="text-right text-xs">{r.stock_after ?? '-'}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{r.adjustment_notes || r.notes || '-'}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TabsContent>

          {/* BATCHES */}
          <TabsContent value="batches" className="pt-4">
            {batches.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">
                No batches recorded yet. Batches are added automatically when goods are received with a batch number.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Batch #</TableHead>
                    <TableHead>Mfg Date</TableHead>
                    <TableHead>Expiry</TableHead>
                    <TableHead className="text-right">Received</TableHead>
                    <TableHead className="text-right">Remaining</TableHead>
                    <TableHead className="text-right">Purchase ₹</TableHead>
                    <TableHead>Vendor</TableHead>
                    <TableHead>GRN</TableHead>
                    <TableHead>Photo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {batches.map((b) => {
                    const exp = b.expiry_date ? new Date(b.expiry_date) : null;
                    const daysToExp = exp ? Math.floor((exp.getTime() - Date.now()) / 86400000) : null;
                    const expCls = daysToExp == null ? '' :
                      daysToExp < 0 ? 'text-scoring-critical font-medium' :
                      daysToExp < 30 ? 'text-scoring-poor font-medium' :
                      daysToExp < 90 ? 'text-scoring-average' : '';
                    return (
                      <TableRow key={b.id}>
                        <TableCell className="font-mono text-xs">{b.batch_number}</TableCell>
                        <TableCell className="text-xs">{b.manufacture_date ? format(new Date(b.manufacture_date), 'dd MMM yy') : '-'}</TableCell>
                        <TableCell className={`text-xs ${expCls}`}>{b.expiry_date ? format(new Date(b.expiry_date), 'dd MMM yy') : '-'}</TableCell>
                        <TableCell className="text-right text-xs">{b.quantity_received}</TableCell>
                        <TableCell className="text-right text-xs font-medium">{b.quantity_remaining}</TableCell>
                        <TableCell className="text-right text-xs">{b.purchase_price ?? '-'}</TableCell>
                        <TableCell className="text-xs">{b.vendors?.vendor_name || '-'}</TableCell>
                        <TableCell className="text-xs">{b.goods_received_notes?.grn_number || '-'}</TableCell>
                        <TableCell>
                          {b.product_photo_path ? (
                            <a
                              className="text-xs text-primary underline"
                              href="#"
                              onClick={async (e) => {
                                e.preventDefault();
                                const { data } = await supabase.storage.from('product-photos').createSignedUrl(b.product_photo_path, 60);
                                if (data?.signedUrl) window.open(data.signedUrl, '_blank');
                              }}
                            >View</a>
                          ) : <span className="text-xs text-muted-foreground">-</span>}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, value }: { label: string; value: any }) {
  return (
    <div>
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div className="text-sm font-medium">{value ?? <span className="text-muted-foreground">-</span>}</div>
    </div>
  );
}
