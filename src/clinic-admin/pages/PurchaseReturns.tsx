import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { useAuth } from '@/contexts/AuthContext';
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
import { Search, RotateCcw, Plus, Trash2 } from 'lucide-react';
import { format } from 'date-fns';

interface PurchaseReturn {
  id: string;
  return_number: string;
  return_date: string;
  vendor_id: string;
  return_reason: string;
  total_amount: number;
  status: string;
  grn_id: string | null;
  created_at: string;
  vendors?: { vendor_name: string };
}

interface GRNOption {
  id: string;
  grn_number: string;
  vendor_id: string;
  vendors?: { vendor_name: string };
}

interface GRNItemOption {
  id: string;
  inventory_item_id: string;
  quantity_accepted: number;
  unit_price: number;
  batch_number: string | null;
  inventory_items?: { item_name: string };
}

interface ReturnLineItem {
  inventory_item_id: string;
  item_name: string;
  max_quantity: number;
  quantity: number;
  unit_price: number;
  batch_number: string;
  reason: string;
}

export default function PurchaseReturns() {
  const { clinic } = useClinic();
  const { user } = useAuth();
  const [returns, setReturns] = useState<PurchaseReturn[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // Create form state
  const [grns, setGrns] = useState<GRNOption[]>([]);
  const [selectedGrnId, setSelectedGrnId] = useState('');
  const [selectedVendorId, setSelectedVendorId] = useState('');
  const [returnReason, setReturnReason] = useState('');
  const [lineItems, setLineItems] = useState<ReturnLineItem[]>([]);

  const fetchReturns = useCallback(async () => {
    if (!clinic?.id) return;
    setLoading(true);
    const { data, error } = await supabase.from('purchase_returns' as any)
      .select('*, vendors(vendor_name)').eq('clinic_id', clinic.id).order('created_at', { ascending: false });
    if (error) { console.error(error); toast.error('Failed to load returns'); }
    else setReturns((data as unknown as PurchaseReturn[]) || []);
    setLoading(false);
  }, [clinic?.id]);

  useEffect(() => { fetchReturns(); }, [fetchReturns]);

  // Fetch posted GRNs for return creation
  useEffect(() => {
    if (!clinic?.id || !isDialogOpen) return;
    const fetchGrns = async () => {
      const { data } = await supabase
        .from('goods_received_notes')
        .select('id, grn_number, vendor_id, vendors(vendor_name)')
        .eq('clinic_id', clinic.id)
        .eq('status', 'posted')
        .order('created_at', { ascending: false });
      setGrns((data as unknown as GRNOption[]) || []);
    };
    fetchGrns();
  }, [clinic?.id, isDialogOpen]);

  const handleGrnSelect = async (grnId: string) => {
    setSelectedGrnId(grnId);
    const grn = grns.find(g => g.id === grnId);
    setSelectedVendorId(grn?.vendor_id || '');

    // Fetch GRN items
    const { data } = await supabase
      .from('grn_items' as any)
      .select('id, inventory_item_id, quantity_accepted, unit_price, batch_number, inventory_items(item_name)')
      .eq('grn_id', grnId);

    if (data) {
      setLineItems((data as unknown as GRNItemOption[]).filter(i => i.quantity_accepted > 0).map(item => ({
        inventory_item_id: item.inventory_item_id,
        item_name: item.inventory_items?.item_name || '',
        max_quantity: item.quantity_accepted,
        quantity: 0,
        unit_price: item.unit_price,
        batch_number: item.batch_number || '',
        reason: '',
      })));
    }
  };

  const updateLineItem = (index: number, field: keyof ReturnLineItem, value: any) => {
    const updated = [...lineItems];
    updated[index] = { ...updated[index], [field]: value };
    setLineItems(updated);
  };

  const handleCreateReturn = async () => {
    if (!clinic?.id || !selectedVendorId || !returnReason) {
      toast.error('Please select a GRN and provide a reason');
      return;
    }

    const itemsToReturn = lineItems.filter(i => i.quantity > 0);
    if (itemsToReturn.length === 0) {
      toast.error('Please specify return quantities');
      return;
    }

    // Validate quantities
    const overQuantity = itemsToReturn.find(i => i.quantity > i.max_quantity);
    if (overQuantity) {
      toast.error(`Return quantity exceeds received quantity for ${overQuantity.item_name}`);
      return;
    }

    const totalAmount = itemsToReturn.reduce((sum, i) => sum + (i.quantity * i.unit_price), 0);

    try {
      const { data: returnRecord, error: returnError } = await supabase
        .from('purchase_returns' as any)
        .insert({
          clinic_id: clinic.id,
          vendor_id: selectedVendorId,
          grn_id: selectedGrnId || null,
          return_reason: returnReason,
          total_amount: totalAmount,
          status: 'pending',
          created_by: user?.id,
        } as any)
        .select()
        .single();

      if (returnError) throw returnError;

      const returnItems = itemsToReturn.map(item => ({
        return_id: (returnRecord as any).id,
        inventory_item_id: item.inventory_item_id,
        quantity: item.quantity,
        unit_price: item.unit_price,
        total_amount: item.quantity * item.unit_price,
        batch_number: item.batch_number || null,
        return_reason: item.reason || returnReason,
      }));

      const { error: itemsError } = await supabase
        .from('purchase_return_items' as any)
        .insert(returnItems as any);

      if (itemsError) throw itemsError;

      toast.success('Purchase return created');
      setIsDialogOpen(false);
      resetForm();
      fetchReturns();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || 'Failed to create return');
    }
  };

  const approveReturn = async (returnId: string) => {
    if (!clinic?.id) return;
    try {
      // Fetch return items
      const { data: items } = await supabase
        .from('purchase_return_items' as any)
        .select('inventory_item_id, quantity')
        .eq('return_id', returnId);

      // Update status
      const { error } = await supabase
        .from('purchase_returns' as any)
        .update({ status: 'approved', approved_by: user?.id, approved_at: new Date().toISOString() } as any)
        .eq('id', returnId);

      if (error) throw error;

      // Deduct stock for returned items (negative stock transaction)
      if (items && (items as any[]).length > 0) {
        const transactions = (items as any[]).map((item: any) => ({
          inventory_item_id: item.inventory_item_id,
          quantity: -item.quantity, // negative = stock out
          transaction_type: 'purchase_return',
          reference_id: returnId,
          reference_type: 'purchase_return',
          unit_price: 0,
          notes: 'Purchase return - stock deducted',
          clinic_id: clinic.id,
        }));

        await supabase.from('stock_transactions').insert(transactions);
      }

      toast.success('Return approved — stock deducted');
      fetchReturns();
    } catch (err: any) {
      toast.error(err.message || 'Failed to approve');
    }
  };

  const resetForm = () => {
    setSelectedGrnId('');
    setSelectedVendorId('');
    setReturnReason('');
    setLineItems([]);
  };

  const filtered = returns.filter(r =>
    r.return_number?.toLowerCase().includes(search.toLowerCase()) ||
    r.return_reason?.toLowerCase().includes(search.toLowerCase()) ||
    r.vendors?.vendor_name?.toLowerCase().includes(search.toLowerCase())
  );

  const getStatusBadge = (status: string) => {
    const colors: Record<string, string> = {
      draft: 'bg-muted text-muted-foreground',
      pending: 'bg-amber-100 text-amber-800',
      approved: 'bg-green-100 text-green-800',
      completed: 'bg-blue-100 text-blue-800',
      rejected: 'bg-red-100 text-red-800',
    };
    return <Badge className={colors[status] || 'bg-muted text-muted-foreground'}>{status}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Purchase Returns</h1>
          <p className="text-sm text-muted-foreground">Manage returns to vendors and debit notes</p>
        </div>
        <Button onClick={() => { resetForm(); setIsDialogOpen(true); }}>
          <Plus className="h-4 w-4 mr-2" />Create Return
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search returns..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Return #</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Vendor</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-28">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  <RotateCcw className="h-8 w-8 mx-auto mb-2 text-muted-foreground/50" />
                  No purchase returns yet
                </TableCell></TableRow>
              ) : filtered.map(r => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium font-mono">{r.return_number}</TableCell>
                  <TableCell>{format(new Date(r.return_date), 'dd MMM yyyy')}</TableCell>
                  <TableCell>{r.vendors?.vendor_name || '-'}</TableCell>
                  <TableCell className="max-w-[200px] truncate">{r.return_reason}</TableCell>
                  <TableCell>₹{(r.total_amount || 0).toLocaleString()}</TableCell>
                  <TableCell>{getStatusBadge(r.status)}</TableCell>
                  <TableCell>
                    {r.status === 'pending' && (
                      <Button variant="ghost" size="sm" onClick={() => approveReturn(r.id)}>Approve</Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Create Return Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Purchase Return</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>GRN Reference *</Label>
                <Select value={selectedGrnId} onValueChange={handleGrnSelect}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select GRN" />
                  </SelectTrigger>
                  <SelectContent>
                    {grns.map(g => (
                      <SelectItem key={g.id} value={g.id}>
                        {g.grn_number} — {g.vendors?.vendor_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Return Reason *</Label>
                <Textarea
                  value={returnReason}
                  onChange={e => setReturnReason(e.target.value)}
                  placeholder="Damaged goods, wrong items, quality issues..."
                  rows={2}
                />
              </div>
            </div>

            {lineItems.length > 0 && (
              <div>
                <Label className="mb-2 block">Items to Return</Label>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead className="w-24">Max Qty</TableHead>
                      <TableHead className="w-24">Return Qty</TableHead>
                      <TableHead className="w-24">Unit Price</TableHead>
                      <TableHead className="w-24">Total</TableHead>
                      <TableHead>Batch</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lineItems.map((item, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="font-medium">{item.item_name}</TableCell>
                        <TableCell>{item.max_quantity}</TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min={0}
                            max={item.max_quantity}
                            value={item.quantity}
                            onChange={e => updateLineItem(idx, 'quantity', Math.min(parseInt(e.target.value) || 0, item.max_quantity))}
                          />
                        </TableCell>
                        <TableCell>₹{item.unit_price.toFixed(2)}</TableCell>
                        <TableCell>₹{(item.quantity * item.unit_price).toFixed(2)}</TableCell>
                        <TableCell>{item.batch_number || '-'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleCreateReturn} disabled={lineItems.filter(i => i.quantity > 0).length === 0 || !returnReason}>
                Create Return
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
