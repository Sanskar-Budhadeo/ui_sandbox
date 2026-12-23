import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Check, Package } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Textarea } from '@/components/ui/textarea';
import { AdminDataTable, AdminDataTableColumn } from '@/shared/components/tables/AdminDataTable';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import GRNPostExpenseDialog, { GRNExpensePayment } from '../components/grn/GRNPostExpenseDialog';

interface Vendor {
  id: string;
  vendor_name: string;
}

interface PurchaseOrder {
  id: string;
  po_number: string;
  vendor_id: string;
  vendors?: { vendor_name: string };
}

interface POItem {
  id: string;
  inventory_item_id: string;
  quantity_ordered: number;
  quantity_received: number;
  unit_price: number;
  inventory_items?: { item_name: string };
}

interface GRNItem {
  purchase_order_item_id: string | null;
  inventory_item_id: string;
  item_name: string;
  quantity_ordered: number;
  quantity_received: number;
  quantity_accepted: number;
  quantity_rejected: number;
  rejection_reason: string;
  batch_number: string;
  expiry_date: string;
  unit_price: number;
}

interface GRN extends Record<string, unknown> {
  id: string;
  grn_number: string;
  grn_date: string;
  invoice_number: string | null;
  invoice_date: string | null;
  status: string;
  invoice_amount: number | null;
  total_amount?: number | null;
  notes: string | null;
  vendors?: { vendor_name: string };
  purchase_orders?: { po_number: string };
}

const GoodsReceivedNotes = () => {
  const { clinicId } = useClinicAdminAuth();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const { selectedBranchId } = useBranchFilter();
  const [grns, setGrns] = useState<GRN[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [poItems, setPOItems] = useState<POItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  
  // Search with debounce
  const { searchInput: searchQuery, debouncedValue: debouncedSearch, setSearchInput: setSearchQuery } = useDebouncedSearch(300);
  
  const [formData, setFormData] = useState({
    vendor_id: '',
    purchase_order_id: '',
    invoice_number: '',
    invoice_date: '',
    notes: ''
  });
  const [lineItems, setLineItems] = useState<GRNItem[]>([]);
  const [pendingPostGRN, setPendingPostGRN] = useState<GRN | null>(null);

  // Set header actions
  useEffect(() => {
    setActions(
      <Button onClick={() => { resetForm(); setIsDialogOpen(true); }}>
        <Plus className="h-4 w-4 mr-2" /> Receive Goods
      </Button>
    );
    return () => clearActions();
  }, [setActions, clearActions]);

  // Fetch GRNs with server-side pagination
  useEffect(() => {
    if (clinicId) {
      fetchGRNs();
    }
  }, [clinicId, currentPage, pageSize, debouncedSearch, selectedBranchId]);

  useEffect(() => {
    if (clinicId) {
      fetchVendors();
      fetchPurchaseOrders();
    }
  }, [clinicId]);

  // Reset to page 1 when search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch]);

  const fetchGRNs = async () => {
    if (!clinicId) return;
    setLoading(true);
    
    const from = (currentPage - 1) * pageSize;
    const to = from + pageSize - 1;
    
    let query = supabase
      .from('goods_received_notes')
      .select('*, vendors(vendor_name), purchase_orders(po_number)', { count: 'exact' })
      .eq('clinic_id', clinicId)
      .order('created_at', { ascending: false })
      .range(from, to);
    if (selectedBranchId) query = query.eq('branch_id', selectedBranchId);

    if (debouncedSearch.trim()) {
      query = query.or(`grn_number.ilike.%${debouncedSearch}%,invoice_number.ilike.%${debouncedSearch}%`);
    }

    const { data, error, count } = await query;

    if (!error) {
      setGrns(data || []);
      setTotalCount(count || 0);
    }
    setLoading(false);
  };

  const fetchVendors = async () => {
    if (!clinicId) return;
    const { data } = await supabase
      .from('vendors')
      .select('id, vendor_name')
      .eq('clinic_id', clinicId)
      .eq('is_active', true);
    setVendors(data || []);
  };

  const fetchPurchaseOrders = async () => {
    if (!clinicId) return;
    const { data } = await supabase
      .from('purchase_orders')
      .select('id, po_number, vendor_id, vendors(vendor_name)')
      .eq('clinic_id', clinicId)
      .in('status', ['sent', 'partial']);
    setPurchaseOrders(data || []);
  };

  const fetchPOItems = async (poId: string) => {
    const { data } = await supabase
      .from('purchase_order_items')
      .select('*, inventory_items(item_name)')
      .eq('purchase_order_id', poId);
    
    if (data) {
      setPOItems(data);
      setLineItems(data.map(item => ({
        purchase_order_item_id: item.id,
        inventory_item_id: item.inventory_item_id,
        item_name: item.inventory_items?.item_name || '',
        quantity_ordered: item.quantity_ordered - item.quantity_received,
        quantity_received: item.quantity_ordered - item.quantity_received,
        quantity_accepted: item.quantity_ordered - item.quantity_received,
        quantity_rejected: 0,
        rejection_reason: '',
        batch_number: '',
        expiry_date: '',
        unit_price: item.unit_price
      })));
    }
  };

  const handlePOSelect = (poId: string) => {
    const po = purchaseOrders.find(p => p.id === poId);
    setFormData({ 
      ...formData, 
      purchase_order_id: poId,
      vendor_id: po?.vendor_id || ''
    });
    fetchPOItems(poId);
  };

  const updateLineItem = (index: number, field: string, value: any) => {
    const updated = [...lineItems];
    updated[index] = { ...updated[index], [field]: value };
    
    if (field === 'quantity_rejected') {
      updated[index].quantity_accepted = updated[index].quantity_received - value;
    }
    
    setLineItems(updated);
  };

  const generateGRNNumber = () => {
    const year = new Date().getFullYear().toString().slice(-2);
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `GRN-${year}-${random}`;
  };

  const handleSubmit = async () => {
    if (!clinicId || !formData.vendor_id || lineItems.length === 0) {
      toast.error('Please select a vendor/PO and verify items');
      return;
    }

    const totalAmount = lineItems.reduce((sum, item) => sum + (item.quantity_accepted * item.unit_price), 0);
    const grnNumber = generateGRNNumber();

    const { data: grn, error: grnError } = await supabase
      .from('goods_received_notes')
      .insert({
        clinic_id: clinicId,
        vendor_id: formData.vendor_id,
        purchase_order_id: formData.purchase_order_id || null,
        grn_number: grnNumber,
        grn_date: new Date().toISOString().split('T')[0],
        invoice_number: formData.invoice_number || null,
        invoice_date: formData.invoice_date || null,
        status: 'pending',
        invoice_amount: totalAmount,
        notes: formData.notes || null,
        branch_id: selectedBranchId || null
      })
      .select()
      .single();

    if (grnError) {
      toast.error('Failed to create GRN');
      return;
    }

    const { error: itemsError } = await supabase
      .from('grn_items')
      .insert(lineItems.filter(item => item.quantity_received > 0).map(item => ({
        grn_id: grn.id,
        po_item_id: item.purchase_order_item_id,
        inventory_item_id: item.inventory_item_id,
        quantity_received: item.quantity_received,
        quantity_accepted: item.quantity_accepted,
        quantity_rejected: item.quantity_rejected,
        rejection_reason: item.rejection_reason || null,
        batch_number: item.batch_number || null,
        expiry_date: item.expiry_date || null,
        unit_price: item.unit_price,
        total_amount: item.quantity_accepted * item.unit_price
      })));

    if (itemsError) {
      toast.error('Failed to add GRN items');
    } else {
      toast.success(`GRN ${grnNumber} created successfully`);
      fetchGRNs();
      resetForm();
    }
  };

  const postGRN = async (grnId: string, payment?: GRNExpensePayment) => {
    try {
      // 1. Fetch GRN + items
      const { data: grnData } = await supabase
        .from('goods_received_notes')
        .select('purchase_order_id, vendor_id, invoice_amount, grn_date, branch_id')
        .eq('id', grnId)
        .single();

      const { data: grnItems, error: fetchErr } = await supabase
        .from('grn_items' as any)
        .select('inventory_item_id, quantity_accepted, unit_price, batch_number, po_item_id')
        .eq('grn_id', grnId);

      if (fetchErr) throw fetchErr;

      // 2. Update GRN status to posted
      const { error } = await supabase
        .from('goods_received_notes')
        .update({ status: 'posted', verified_at: new Date().toISOString() })
        .eq('id', grnId);

      if (error) throw error;

      // 3. Insert stock_transactions for each accepted item
      const acceptedItems = ((grnItems as any[]) || []).filter((item: any) => item.quantity_accepted > 0);
      if (acceptedItems.length > 0) {
        const transactions = acceptedItems.map((item: any) => ({
          inventory_item_id: item.inventory_item_id,
          quantity: item.quantity_accepted,
          transaction_type: 'grn_receipt',
          reference_id: grnId,
          reference_type: 'grn',
          unit_price: item.unit_price || 0,
          batch_id: item.batch_id || null,
          batch_number: item.batch_number || null,
          notes: `GRN receipt - Batch: ${item.batch_number || 'N/A'}`,
          clinic_id: clinicId,
        }));

        const { error: txnErr } = await supabase
          .from('stock_transactions')
          .insert(transactions);

        if (txnErr) {
          console.error('Error creating stock transactions:', txnErr);
          toast.error('GRN posted but stock update failed — check transactions');
          fetchGRNs();
          return;
        }
      }

      // 4. Update PO item quantities and PO status
      const poId = grnData?.purchase_order_id;
      if (poId) {
        for (const item of acceptedItems) {
          if (item.po_item_id) {
            const { data: poItem } = await supabase
              .from('purchase_order_items')
              .select('quantity_received')
              .eq('id', item.po_item_id)
              .single();

            if (poItem) {
              await supabase
                .from('purchase_order_items')
                .update({ quantity_received: (poItem.quantity_received || 0) + item.quantity_accepted })
                .eq('id', item.po_item_id);
            }
          }
        }

        const { data: allPoItems } = await supabase
          .from('purchase_order_items')
          .select('quantity_ordered, quantity_received')
          .eq('purchase_order_id', poId);

        if (allPoItems && allPoItems.length > 0) {
          const allReceived = allPoItems.every(i => (i.quantity_received || 0) >= i.quantity_ordered);
          const anyReceived = allPoItems.some(i => (i.quantity_received || 0) > 0);
          const newPoStatus = allReceived ? 'received' : anyReceived ? 'partial' : 'sent';

          await supabase
            .from('purchase_orders')
            .update({ status: newPoStatus })
            .eq('id', poId);
        }
      }

      // 5. Auto-create matching Expense row (FRD §4)
      if (payment && !payment.skip_expense && payment.amount > 0) {
        // ensure "Inventory/Stock" category exists
        let categoryId: string | null = null;
        const { data: cat } = await supabase
          .from('expense_categories')
          .select('id')
          .eq('clinic_id', clinicId)
          .ilike('category_name', 'Inventory/Stock')
          .maybeSingle();
        if (cat?.id) {
          categoryId = cat.id;
        } else {
          const { data: newCat } = await supabase
            .from('expense_categories')
            .insert({ clinic_id: clinicId, category_name: 'Inventory/Stock', category_code: 'INV_STOCK', is_active: true })
            .select('id')
            .single();
          categoryId = newCat?.id ?? null;
        }

        const { error: expErr } = await supabase.from('expenses').insert({
          clinic_id: clinicId,
          branch_id: grnData?.branch_id ?? null,
          category_id: categoryId,
          vendor_id: grnData?.vendor_id ?? null,
          expense_date: payment.expense_date,
          amount: payment.amount,
          payment_method: payment.payment_method,
          payment_reference: payment.payment_reference || null,
          given_to: payment.given_to || null,
          description: `Auto-generated from GRN`,
          status: payment.payment_method === 'due' ? 'pending' : 'approved',
          grn_id: grnId,
        } as any);

        if (expErr) {
          console.error('Expense insert failed:', expErr);
          toast.error('GRN posted, but expense entry failed');
        }
      }

      toast.success('GRN posted — Inventory & Finance updated');
      fetchGRNs();
      fetchPurchaseOrders();
    } catch (err: any) {
      console.error('Error posting GRN:', err);
      toast.error('Failed to post GRN');
    }
  };

  const resetForm = () => {
    setFormData({ vendor_id: '', purchase_order_id: '', invoice_number: '', invoice_date: '', notes: '' });
    setLineItems([]);
    setPOItems([]);
    setIsDialogOpen(false);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending': return <Badge variant="secondary">Pending</Badge>;
      case 'verified': return <Badge variant="outline">Verified</Badge>;
      case 'posted': return <Badge>Posted</Badge>;
      default: return <Badge variant="secondary">{status}</Badge>;
    }
  };

  // Table columns configuration
  const columns: AdminDataTableColumn<GRN>[] = useMemo(() => [
    {
      key: 'grn_number',
      header: 'GRN Number',
      width: '140px',
      render: (row) => <span className="font-medium">{row.grn_number}</span>
    },
    {
      key: 'purchase_orders',
      header: 'PO Reference',
      width: '120px',
      render: (row) => row.purchase_orders?.po_number || '-'
    },
    {
      key: 'vendors',
      header: 'Vendor',
      render: (row) => row.vendors?.vendor_name || '-'
    },
    {
      key: 'grn_date',
      header: 'Date',
      width: '110px',
      render: (row) => format(new Date(row.grn_date), 'dd MMM yyyy')
    },
    {
      key: 'invoice_number',
      header: 'Invoice #',
      width: '120px',
      render: (row) => row.invoice_number || '-'
    },
    {
      key: 'total_amount',
      header: 'Amount',
      width: '100px',
      render: (row) => row.total_amount ? `₹${row.total_amount.toLocaleString()}` : '-'
    },
    {
      key: 'status',
      header: 'Status',
      width: '100px',
      render: (row) => getStatusBadge(row.status)
    }
  ], []);

  const rowActions = (row: GRN) => {
    if (row.status === 'pending') {
      return (
        <Button size="sm" variant="outline" onClick={() => setPendingPostGRN(row)}>
          <Check className="h-3 w-3 mr-1" /> Post
        </Button>
      );
    }
    return null;
  };

  return (
    <div className="space-y-3">
      <AdminDataTable
        data={grns}
        totalItems={totalCount}
        isLoading={loading}
        columns={columns}
        searchPlaceholder="Search GRN, invoice..."
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        currentPage={currentPage}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        onPageSizeChange={setPageSize}
        rowKey="id"
        rowActions={rowActions}
        emptyMessage="No GRNs found. Click 'Receive Goods' to create one."
        noResultsMessage="No GRNs match your search"
        minTableWidth="900px"
        headerContent={
          grns.length === 0 && !loading && !debouncedSearch ? (
            <div className="text-center py-8 text-muted-foreground">
              <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="text-sm">Start by receiving goods from a vendor</p>
            </div>
          ) : undefined
        }
      />

      {/* Create GRN Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Goods Received Note</DialogTitle>
          </DialogHeader>
          <div className="space-y-6 py-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label>Purchase Order</Label>
                <Select value={formData.purchase_order_id} onValueChange={handlePOSelect}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select PO (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    {purchaseOrders.map(po => (
                      <SelectItem key={po.id} value={po.id}>
                        {po.po_number} - {po.vendors?.vendor_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Vendor *</Label>
                <Select value={formData.vendor_id} onValueChange={(v) => setFormData({ ...formData, vendor_id: v })}>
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
              <div className="space-y-2">
                <Label>Invoice Number</Label>
                <Input
                  value={formData.invoice_number}
                  onChange={(e) => setFormData({ ...formData, invoice_number: e.target.value })}
                  placeholder="Vendor Invoice #"
                />
              </div>
              <div className="space-y-2">
                <Label>Invoice Date</Label>
                <Input
                  type="date"
                  value={formData.invoice_date}
                  onChange={(e) => setFormData({ ...formData, invoice_date: e.target.value })}
                />
              </div>
            </div>

            <div>
              <Label className="mb-2 block">Items Received</Label>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead className="w-20">Ordered</TableHead>
                    <TableHead className="w-24">Received</TableHead>
                    <TableHead className="w-24">Accepted</TableHead>
                    <TableHead className="w-24">Rejected</TableHead>
                    <TableHead className="w-28">Batch #</TableHead>
                    <TableHead className="w-28">Expiry</TableHead>
                    <TableHead className="w-24">Unit Cost</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lineItems.map((item, index) => (
                    <TableRow key={index}>
                      <TableCell className="font-medium">{item.item_name}</TableCell>
                      <TableCell>{item.quantity_ordered}</TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={0}
                          defaultValue={item.quantity_received}
                          onBlur={(e) => {
                            const val = parseInt(e.target.value) || 0;
                            updateLineItem(index, 'quantity_received', val);
                            updateLineItem(index, 'quantity_accepted', val - item.quantity_rejected);
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={0}
                          defaultValue={item.quantity_accepted}
                          onBlur={(e) => updateLineItem(index, 'quantity_accepted', parseInt(e.target.value) || 0)}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={0}
                          defaultValue={item.quantity_rejected}
                          onBlur={(e) => updateLineItem(index, 'quantity_rejected', parseInt(e.target.value) || 0)}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          defaultValue={item.batch_number}
                          onBlur={(e) => updateLineItem(index, 'batch_number', e.target.value)}
                          placeholder="Batch"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="date"
                          defaultValue={item.expiry_date}
                          onBlur={(e) => updateLineItem(index, 'expiry_date', e.target.value)}
                        />
                      </TableCell>
                      <TableCell>₹{item.unit_price.toFixed(2)}</TableCell>
                    </TableRow>
                  ))}
                  {lineItems.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                        Select a Purchase Order to load items, or add items manually
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Any discrepancies or notes about the delivery"
                rows={2}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={resetForm}>Cancel</Button>
              <Button onClick={handleSubmit}>Create GRN</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <GRNPostExpenseDialog
        open={!!pendingPostGRN}
        defaultAmount={Number(pendingPostGRN?.invoice_amount ?? pendingPostGRN?.total_amount ?? 0)}
        defaultGivenTo={pendingPostGRN?.vendors?.vendor_name}
        onCancel={() => setPendingPostGRN(null)}
        onConfirm={async (payload) => {
          const id = pendingPostGRN!.id;
          setPendingPostGRN(null);
          await postGRN(id, payload);
        }}
      />
    </div>
  );
};

export default GoodsReceivedNotes;
