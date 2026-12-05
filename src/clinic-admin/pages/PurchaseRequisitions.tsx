import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { useAuth } from '@/contexts/AuthContext';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Search, CheckCircle, XCircle, Trash2, ArrowRight } from 'lucide-react';
import { format } from 'date-fns';

interface PR {
  id: string;
  pr_number: string;
  pr_date: string;
  requested_by: string;
  priority: string;
  status: string;
  total_estimated_amount: number;
  notes: string | null;
  created_at: string;
}

interface InventoryItem {
  id: string;
  item_name: string;
  item_category: string;
}

interface PRLineItem {
  inventory_item_id: string;
  item_description: string;
  quantity: number;
  unit: string;
  estimated_unit_price: number;
}

interface Vendor {
  id: string;
  vendor_name: string;
}

export default function PurchaseRequisitions() {
  const { clinic } = useClinic();
  const { user } = useAuth();
  const { selectedBranchId } = useBranchFilter();
  const [prs, setPRs] = useState<PR[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isConvertOpen, setIsConvertOpen] = useState(false);
  const [convertingPR, setConvertingPR] = useState<PR | null>(null);
  const [selectedVendorId, setSelectedVendorId] = useState('');

  // Create form
  const [priority, setPriority] = useState('normal');
  const [notes, setNotes] = useState('');
  const [lineItems, setLineItems] = useState<PRLineItem[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);

  const fetchPRs = useCallback(async () => {
    if (!clinic?.id) return;
    setLoading(true);
    const { data, error } = await supabase.from('purchase_requisitions' as any)
      .select('*').eq('clinic_id', clinic.id).order('created_at', { ascending: false });
    if (error) { console.error(error); toast.error('Failed to load requisitions'); }
    else setPRs((data as unknown as PR[]) || []);
    setLoading(false);
  }, [clinic?.id]);

  useEffect(() => { fetchPRs(); }, [fetchPRs]);

  useEffect(() => {
    if (!clinic?.id) return;
    const fetchData = async () => {
      const [{ data: items }, { data: vends }] = await Promise.all([
        supabase.from('inventory_items').select('id, item_name, item_category').eq('clinic_id', clinic.id).eq('is_active', true).order('item_name'),
        supabase.from('vendors').select('id, vendor_name').eq('clinic_id', clinic.id).eq('is_active', true).order('vendor_name'),
      ]);
      setInventoryItems(items || []);
      setVendors(vends || []);
    };
    fetchData();
  }, [clinic?.id]);

  const addLineItem = () => {
    setLineItems([...lineItems, { inventory_item_id: '', item_description: '', quantity: 1, unit: 'pcs', estimated_unit_price: 0 }]);
  };

  const updateLineItem = (index: number, field: keyof PRLineItem, value: any) => {
    const updated = [...lineItems];
    updated[index] = { ...updated[index], [field]: value };
    if (field === 'inventory_item_id') {
      const item = inventoryItems.find(i => i.id === value);
      if (item) updated[index].item_description = item.item_name;
    }
    setLineItems(updated);
  };

  const removeLineItem = (index: number) => {
    setLineItems(lineItems.filter((_, i) => i !== index));
  };

  const createPR = async () => {
    if (!clinic?.id || !user?.id || lineItems.length === 0) {
      toast.error('Please add at least one item');
      return;
    }

    const totalEstimated = lineItems.reduce((sum, i) => sum + (i.quantity * i.estimated_unit_price), 0);

    try {
      const { data: pr, error } = await supabase.from('purchase_requisitions' as any).insert({
        clinic_id: clinic.id,
        requested_by: user.id,
        priority,
        status: 'draft',
        notes: notes || null,
        total_estimated_amount: totalEstimated,
        branch_id: selectedBranchId || null,
      } as any).select().single();

      if (error) throw error;

      const items = lineItems.map(item => ({
        requisition_id: (pr as any).id,
        inventory_item_id: item.inventory_item_id || null,
        item_description: item.item_description,
        quantity: item.quantity,
        unit: item.unit,
        estimated_unit_price: item.estimated_unit_price,
        estimated_total: item.quantity * item.estimated_unit_price,
      }));

      const { error: itemsErr } = await supabase
        .from('purchase_requisition_items' as any)
        .insert(items as any);

      if (itemsErr) throw itemsErr;

      toast.success('Purchase requisition created');
      setIsCreateOpen(false);
      resetForm();
      fetchPRs();
    } catch (err: any) { toast.error(err.message); }
  };

  const updateStatus = async (id: string, newStatus: string) => {
    const { error } = await supabase.from('purchase_requisitions' as any).update({
      status: newStatus,
      ...(newStatus === 'approved' ? { approved_by: user?.id, approved_at: new Date().toISOString() } : {}),
    } as any).eq('id', id);
    if (error) toast.error(error.message);
    else { toast.success(`PR ${newStatus}`); fetchPRs(); }
  };

  const openConvertDialog = (pr: PR) => {
    setConvertingPR(pr);
    setSelectedVendorId('');
    setIsConvertOpen(true);
  };

  const convertToPO = async () => {
    if (!clinic?.id || !convertingPR || !selectedVendorId) {
      toast.error('Please select a vendor');
      return;
    }

    try {
      // Fetch PR items
      const { data: prItems } = await supabase
        .from('purchase_requisition_items' as any)
        .select('*')
        .eq('requisition_id', convertingPR.id);

      if (!prItems || (prItems as any[]).length === 0) {
        toast.error('No items in this PR');
        return;
      }

      // Create PO
      const { data: po, error: poErr } = await supabase
        .from('purchase_orders')
        .insert({
          clinic_id: clinic.id,
          vendor_id: selectedVendorId,
          status: 'draft',
          total_amount: convertingPR.total_estimated_amount || 0,
          notes: `Converted from PR ${convertingPR.pr_number}`,
          branch_id: selectedBranchId || null,
          created_by: user?.id,
        } as any)
        .select()
        .single();

      if (poErr) throw poErr;

      // Create PO items from PR items
      const poItems = (prItems as any[]).map((item: any) => ({
        purchase_order_id: po.id,
        inventory_item_id: item.inventory_item_id,
        quantity_ordered: item.quantity,
        unit_price: item.estimated_unit_price || 0,
        total_amount: (item.quantity || 0) * (item.estimated_unit_price || 0),
        quantity_received: 0,
      }));

      const { error: poItemsErr } = await supabase
        .from('purchase_order_items')
        .insert(poItems);

      if (poItemsErr) throw poItemsErr;

      // Mark PR as converted
      await supabase.from('purchase_requisitions' as any)
        .update({ status: 'converted' } as any)
        .eq('id', convertingPR.id);

      toast.success(`PO created from PR ${convertingPR.pr_number}`);
      setIsConvertOpen(false);
      setConvertingPR(null);
      fetchPRs();
    } catch (err: any) { toast.error(err.message); }
  };

  const resetForm = () => {
    setPriority('normal');
    setNotes('');
    setLineItems([]);
  };

  const filtered = prs.filter(p => p.pr_number?.toLowerCase().includes(search.toLowerCase()));

  const getStatusBadge = (status: string) => {
    const colors: Record<string, string> = { draft: 'bg-muted text-muted-foreground', pending: 'bg-amber-100 text-amber-800', approved: 'bg-green-100 text-green-800', rejected: 'bg-red-100 text-red-800', converted: 'bg-blue-100 text-blue-800' };
    return <Badge className={colors[status] || 'bg-muted text-muted-foreground'}>{status}</Badge>;
  };

  const getPriorityBadge = (priority: string) => {
    const colors: Record<string, string> = { low: 'bg-muted text-muted-foreground', normal: 'bg-blue-100 text-blue-800', high: 'bg-amber-100 text-amber-800', urgent: 'bg-red-100 text-red-800' };
    return <Badge className={colors[priority] || 'bg-muted text-muted-foreground'}>{priority}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Purchase Requisitions</h1>
          <p className="text-sm text-muted-foreground">Request items before creating purchase orders</p>
        </div>
        <Button onClick={() => { resetForm(); setIsCreateOpen(true); }}>
          <Plus className="h-4 w-4 mr-2" />New Requisition
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search PR number..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>PR Number</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Est. Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-40">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No requisitions found</TableCell></TableRow>
              ) : filtered.map(p => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium font-mono">{p.pr_number}</TableCell>
                  <TableCell>{format(new Date(p.pr_date), 'dd MMM yyyy')}</TableCell>
                  <TableCell>{getPriorityBadge(p.priority)}</TableCell>
                  <TableCell>₹{(p.total_estimated_amount || 0).toLocaleString()}</TableCell>
                  <TableCell>{getStatusBadge(p.status)}</TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      {p.status === 'pending' && (
                        <>
                          <Button variant="ghost" size="icon" onClick={() => updateStatus(p.id, 'approved')} title="Approve"><CheckCircle className="h-4 w-4 text-green-600" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => updateStatus(p.id, 'rejected')} title="Reject"><XCircle className="h-4 w-4 text-destructive" /></Button>
                        </>
                      )}
                      {p.status === 'draft' && (
                        <Button variant="ghost" size="sm" onClick={() => updateStatus(p.id, 'pending')}>Submit</Button>
                      )}
                      {p.status === 'approved' && (
                        <Button variant="ghost" size="sm" onClick={() => openConvertDialog(p)}>
                          <ArrowRight className="h-4 w-4 mr-1" />Convert to PO
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Create PR Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Purchase Requisition</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Priority</Label>
                <Select value={priority} onValueChange={setPriority}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="normal">Normal</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Notes</Label>
                <Textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Additional notes..." rows={2} />
              </div>
            </div>

            <div className="flex items-center justify-between">
              <Label>Line Items</Label>
              <Button variant="outline" size="sm" onClick={addLineItem}>
                <Plus className="h-3 w-3 mr-1" />Add Item
              </Button>
            </div>

            {lineItems.length > 0 && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead className="w-20">Qty</TableHead>
                    <TableHead className="w-20">Unit</TableHead>
                    <TableHead className="w-28">Est. Price</TableHead>
                    <TableHead className="w-28">Total</TableHead>
                    <TableHead className="w-12"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lineItems.map((item, idx) => (
                    <TableRow key={idx}>
                      <TableCell>
                        <Select value={item.inventory_item_id} onValueChange={v => updateLineItem(idx, 'inventory_item_id', v)}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select item" />
                          </SelectTrigger>
                          <SelectContent>
                            {inventoryItems.map(inv => (
                              <SelectItem key={inv.id} value={inv.id}>{inv.item_name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Input type="number" min={1} value={item.quantity} onChange={e => updateLineItem(idx, 'quantity', parseInt(e.target.value) || 1)} />
                      </TableCell>
                      <TableCell>
                        <Input value={item.unit} onChange={e => updateLineItem(idx, 'unit', e.target.value)} />
                      </TableCell>
                      <TableCell>
                        <Input type="number" min={0} value={item.estimated_unit_price} onChange={e => updateLineItem(idx, 'estimated_unit_price', parseFloat(e.target.value) || 0)} />
                      </TableCell>
                      <TableCell className="font-medium">₹{(item.quantity * item.estimated_unit_price).toLocaleString()}</TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" onClick={() => removeLineItem(idx)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
              <Button onClick={createPR} disabled={lineItems.length === 0}>Create Requisition</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Convert to PO Dialog */}
      <Dialog open={isConvertOpen} onOpenChange={setIsConvertOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Convert {convertingPR?.pr_number} to Purchase Order</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Select Vendor *</Label>
              <Select value={selectedVendorId} onValueChange={setSelectedVendorId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select vendor" />
                </SelectTrigger>
                <SelectContent>
                  {vendors.map(v => (
                    <SelectItem key={v.id} value={v.id}>{v.vendor_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="text-sm text-muted-foreground">
              This will create a draft PO with all items from the requisition.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsConvertOpen(false)}>Cancel</Button>
              <Button onClick={convertToPO} disabled={!selectedVendorId}>Convert to PO</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
