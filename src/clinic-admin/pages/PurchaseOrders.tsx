import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Plus, Search, Package, Trash2, MoreVertical, Edit, Ban, Download,
  PackageCheck, Eye, Mail, X, UserPlus, RefreshCw, Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Textarea } from '@/components/ui/textarea';
import { ExportDataButton } from '@/shared/components/tables';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { QuickAddSupplierDialog } from '../components/inventory/QuickAddSupplierDialog';
import { ReceiveOrderDialog } from '../components/inventory/ReceiveOrderDialog';
import { exportPurchaseOrderToXlsx } from '../utils/exportPurchaseOrder';

interface Vendor { id: string; vendor_name: string }
interface InventoryItem { id: string; item_name: string; unit_of_measure: string | null; purchase_price: number | null }
interface POItem {
  inventory_item_id: string;
  item_name: string;
  quantity_ordered: number;
  unit_price: number;
  tax_rate: number;
  line_total: number;
}
interface GRNRef { invoice_date: string | null; invoice_number: string | null }
interface PurchaseOrder {
  id: string;
  po_number: string;
  po_date: string;
  expected_delivery_date: string | null;
  status: string;
  subtotal: number | null;
  tax_amount: number | null;
  total_amount: number | null;
  notes: string | null;
  vendor_id: string;
  tax_type: string | null;
  vendors?: { vendor_name: string };
  goods_received_notes?: GRNRef[];
}

const EDITABLE_STATUSES = ['draft', 'sent', 'approved', 'partially_received'];

const PurchaseOrders = () => {
  const { clinicId } = useClinicAdminAuth();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const { selectedBranchId } = useBranchFilter();
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [sendingEmail, setSendingEmail] = useState<string | null>(null);
  const [checkingReplenishment, setCheckingReplenishment] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [supplierFilter, setSupplierFilter] = useState('all');
  const [invStartDate, setInvStartDate] = useState('');
  const [invEndDate, setInvEndDate] = useState('');

  // Dialogs
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [quickAddSupplierOpen, setQuickAddSupplierOpen] = useState(false);
  const [receivingOrder, setReceivingOrder] = useState<PurchaseOrder | null>(null);
  const [cancellingOrder, setCancellingOrder] = useState<PurchaseOrder | null>(null);
  const [viewingOrder, setViewingOrder] = useState<PurchaseOrder | null>(null);
  const [viewingItems, setViewingItems] = useState<any[]>([]);

  // Form
  const [formData, setFormData] = useState({
    vendor_id: '',
    po_date: new Date().toISOString().split('T')[0],
    expected_delivery_date: '',
    tax_type: 'exclusive' as 'inclusive' | 'exclusive',
    notes: '',
    mark_purchased: false,
    invoice_date: new Date().toISOString().split('T')[0],
    invoice_number: '',
    bill_file: null as File | null,
    add_expense: false,
    expense_amount: 0,
    expense_payment_method: 'cash',
    expense_notes: '',
  });
  const [lineItems, setLineItems] = useState<POItem[]>([]);

  useEffect(() => {
    if (clinicId) {
      fetchOrders();
      fetchVendors();
      fetchInventoryItems();
    }
  }, [clinicId, selectedBranchId]);

  const fetchOrders = async () => {
    if (!clinicId) return;
    setLoading(true);
    let query = supabase
      .from('purchase_orders')
      .select('*, vendors(vendor_name), goods_received_notes(invoice_date, invoice_number)')
      .eq('clinic_id', clinicId)
      .order('created_at', { ascending: false });
    if (selectedBranchId) query = query.eq('branch_id', selectedBranchId);
    const { data, error } = await query;
    if (!error) setOrders((data as any) || []);
    setLoading(false);
  };

  const fetchVendors = async () => {
    if (!clinicId) return;
    const { data } = await supabase
      .from('vendors')
      .select('id, vendor_name')
      .eq('clinic_id', clinicId)
      .eq('is_active', true)
      .order('vendor_name');
    setVendors(data || []);
  };

  const fetchInventoryItems = async () => {
    if (!clinicId) return;
    const { data } = await supabase
      .from('inventory_items')
      .select('id, item_name, unit_of_measure, purchase_price')
      .eq('clinic_id', clinicId);
    setInventoryItems(data || []);
  };

  const addLineItem = () => {
    setLineItems([...lineItems, {
      inventory_item_id: '', item_name: '',
      quantity_ordered: 1, unit_price: 0, tax_rate: 18, line_total: 0,
    }]);
  };

  const computeLineTotal = (qty: number, price: number, tax: number, taxType: 'inclusive' | 'exclusive') => {
    if (taxType === 'inclusive') return qty * price;
    return qty * price * (1 + tax / 100);
  };

  const updateLineItem = (index: number, field: string, value: any) => {
    const updated = [...lineItems];
    updated[index] = { ...updated[index], [field]: value };
    if (field === 'inventory_item_id') {
      const item = inventoryItems.find(i => i.id === value);
      if (item) {
        updated[index].item_name = item.item_name;
        updated[index].unit_price = item.purchase_price || 0;
      }
    }
    const it = updated[index];
    updated[index].line_total = computeLineTotal(it.quantity_ordered, it.unit_price, it.tax_rate, formData.tax_type);
    setLineItems(updated);
  };

  // Recompute when tax_type toggles
  useEffect(() => {
    setLineItems(prev => prev.map(it => ({
      ...it, line_total: computeLineTotal(it.quantity_ordered, it.unit_price, it.tax_rate, formData.tax_type),
    })));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.tax_type]);

  const removeLineItem = (index: number) => setLineItems(lineItems.filter((_, i) => i !== index));

  const totals = useMemo(() => {
    if (formData.tax_type === 'inclusive') {
      const total = lineItems.reduce((s, i) => s + i.quantity_ordered * i.unit_price, 0);
      const taxAmount = lineItems.reduce((s, i) => {
        const line = i.quantity_ordered * i.unit_price;
        return s + line * i.tax_rate / (100 + i.tax_rate);
      }, 0);
      return { subtotal: total - taxAmount, taxAmount, total };
    }
    const subtotal = lineItems.reduce((s, i) => s + i.quantity_ordered * i.unit_price, 0);
    const taxAmount = lineItems.reduce((s, i) => s + i.quantity_ordered * i.unit_price * i.tax_rate / 100, 0);
    return { subtotal, taxAmount, total: subtotal + taxAmount };
  }, [lineItems, formData.tax_type]);

  const resetForm = () => {
    setFormData({
      vendor_id: '', po_date: new Date().toISOString().split('T')[0],
      expected_delivery_date: '', tax_type: 'exclusive', notes: '',
      mark_purchased: false,
      invoice_date: new Date().toISOString().split('T')[0],
      invoice_number: '', bill_file: null,
      add_expense: false, expense_amount: 0, expense_payment_method: 'cash', expense_notes: '',
    });
    setLineItems([]);
    setEditingId(null);
    setIsDialogOpen(false);
  };

  const openCreate = () => {
    resetForm();
    setIsDialogOpen(true);
  };

  const openEdit = async (order: PurchaseOrder) => {
    if (!EDITABLE_STATUSES.includes(order.status)) {
      toast.error('Only orders with status Ordered/Draft can be edited');
      return;
    }
    setEditingId(order.id);
    setFormData({
      vendor_id: order.vendor_id,
      po_date: order.po_date,
      expected_delivery_date: order.expected_delivery_date || '',
      tax_type: (order.tax_type as any) || 'exclusive',
      notes: order.notes || '',
      mark_purchased: false,
      invoice_date: new Date().toISOString().split('T')[0],
      invoice_number: '', bill_file: null,
      add_expense: false, expense_amount: 0, expense_payment_method: 'cash', expense_notes: '',
    });
    const { data: items } = await supabase
      .from('purchase_order_items')
      .select('*, inventory_items(item_name)')
      .eq('purchase_order_id', order.id);
    setLineItems((items || []).map((i: any) => ({
      inventory_item_id: i.inventory_item_id,
      item_name: i.inventory_items?.item_name || '',
      quantity_ordered: i.quantity_ordered,
      unit_price: Number(i.unit_price),
      tax_rate: Number(i.tax_percent || 0),
      line_total: Number(i.total_amount || 0),
    })));
    setIsDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (!clinicId || !formData.vendor_id || lineItems.length === 0) {
      toast.error('Please select a supplier and add at least one item');
      return;
    }
    if (formData.mark_purchased && !formData.invoice_number.trim()) {
      toast.error('Invoice number is required when marking as purchased');
      return;
    }

    const baseFields = {
      vendor_id: formData.vendor_id,
      po_date: formData.po_date,
      expected_delivery_date: formData.expected_delivery_date || null,
      tax_type: formData.tax_type,
      subtotal: totals.subtotal,
      tax_amount: totals.taxAmount,
      total_amount: totals.total,
      notes: formData.notes || null,
    };

    const { data: saved, error: saveError } = await supabase.rpc('save_clinic_purchase_order', {
      p_clinic_id: clinicId, p_branch_id: selectedBranchId || null, p_order_id: editingId || null,
      p_fields: baseFields, p_items: lineItems.map(item => ({ inventory_item_id: item.inventory_item_id,
        quantity_ordered: item.quantity_ordered, unit_price: item.unit_price, tax_percent: item.tax_rate, total_amount: item.line_total })),
    });
    if (saveError || !saved) { toast.error(saveError?.message || 'Failed to save order'); return; }
    const po = Array.isArray(saved) ? saved[0] : saved;
    if (!po) { toast.error('Order unavailable'); return; }
    const poId = po.id;
    const poNumber = po.po_number;

    // Mark-as-purchased: create GRN + optional expense
    if (formData.mark_purchased && poId && !editingId) {
      let billPath: string | null = null;
      if (formData.bill_file) {
        const ext = formData.bill_file.name.split('.').pop();
        const path = `${clinicId}/${poId}/${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage.from('purchase-bills').upload(path, formData.bill_file);
        if (!upErr) billPath = path;
      }
      const grnNumber = `GRN-${new Date().getFullYear().toString().slice(-2)}-${Math.floor(Math.random()*100000).toString().padStart(5,'0')}`;
      const { error: grnError } = await supabase.from('goods_received_notes').insert({
        clinic_id: clinicId,
        branch_id: selectedBranchId || null,
        vendor_id: formData.vendor_id,
        purchase_order_id: poId,
        grn_number: grnNumber,
        grn_date: formData.po_date,
        invoice_date: formData.invoice_date,
        invoice_number: formData.invoice_number.trim(),
        invoice_amount: totals.total,
        notes: billPath ? `bill:${billPath}` : null,
        status: 'received',
      });
      if (grnError) { toast.error(`Order saved, but receipt failed: ${grnError.message}`); fetchOrders(); resetForm(); return; }
      const { error: statusError } = await supabase.from('purchase_orders').update({ status: 'received' }).eq('id', poId).eq('clinic_id', clinicId).select('id').single();
      if (statusError) { toast.error(statusError.message); return; }
      if (formData.add_expense && formData.expense_amount > 0) {
        const { error: expenseError } = await supabase.from('expenses').insert({
          clinic_id: clinicId,
          branch_id: selectedBranchId || null,
          vendor_id: formData.vendor_id,
          description: `Stock purchase for ${poNumber}`,
          amount: formData.expense_amount,
          payment_method: formData.expense_payment_method,
          notes: formData.expense_notes || null,
          expense_date: formData.invoice_date,
          status: 'approved',
        });
        if (expenseError) { toast.error(`Order saved, but expense failed: ${expenseError.message}`); fetchOrders(); resetForm(); return; }
      }
    }

    toast.success(editingId ? `Order ${poNumber} updated` : `Order ${poNumber} created`);
    fetchOrders();
    resetForm();
  };

  const handleCancelConfirmed = async () => {
    if (!cancellingOrder || !clinicId) return;
    const { error } = await supabase
      .from('purchase_orders')
      .update({ status: 'cancelled' })
      .eq('id', cancellingOrder.id).eq('clinic_id', clinicId).select('id').single();
    if (error) toast.error('Failed to cancel order');
    else { toast.success(`Order ${cancellingOrder.po_number} cancelled`); fetchOrders(); }
    setCancellingOrder(null);
  };

  const handleExport = async (order: PurchaseOrder) => {
    const { data: items } = await supabase
      .from('purchase_order_items')
      .select('*, inventory_items(item_name)')
      .eq('purchase_order_id', order.id);
    const grn = order.goods_received_notes?.[0];
    exportPurchaseOrderToXlsx(
      {
        po_number: order.po_number,
        po_date: order.po_date,
        expected_delivery_date: order.expected_delivery_date,
        status: order.status,
        tax_type: order.tax_type,
        notes: order.notes,
        subtotal: order.subtotal,
        tax_amount: order.tax_amount,
        total_amount: order.total_amount,
        vendor_name: order.vendors?.vendor_name,
        invoice_number: grn?.invoice_number,
        invoice_date: grn?.invoice_date,
      },
      (items || []).map((i: any) => ({
        item_name: i.inventory_items?.item_name || '-',
        quantity_ordered: Number(i.quantity_ordered),
        unit_price: Number(i.unit_price),
        tax_percent: Number(i.tax_percent || 0),
        total_amount: Number(i.total_amount || 0),
      })),
    );
  };

  const handleView = async (order: PurchaseOrder) => {
    setViewingOrder(order);
    const { data: items } = await supabase
      .from('purchase_order_items')
      .select('*, inventory_items(item_name)')
      .eq('purchase_order_id', order.id);
    setViewingItems(items || []);
  };

  const sendEmailToVendor = async (orderId: string) => {
    setSendingEmail(orderId);
    try {
      const response = await supabase.functions.invoke('send-purchase-order-email', {
        body: { purchase_order_id: orderId },
      });
      if (response.error) throw new Error(response.error.message || 'Failed to send email');
      toast.success(response.data?.message || 'Email sent to supplier');
      fetchOrders();
    } catch (error: any) {
      toast.error(error.message || 'Failed to send email');
    } finally { setSendingEmail(null); }
  };

  const checkAutoReplenishment = async () => {
    if (!clinicId) return;
    setCheckingReplenishment(true);
    try {
      const response = await supabase.functions.invoke('check-auto-replenishment', { body: { clinic_id: clinicId } });
      if (response.error) throw new Error(response.error.message || 'Failed');
      const { pos_created, po_numbers, skipped_items } = response.data;
      if (pos_created > 0) { toast.success(`Created ${pos_created} auto-PO(s): ${po_numbers.join(', ')}`); fetchOrders(); }
      else toast.info('No items need replenishment at this time');
      if (skipped_items?.length > 0) toast.warning(`${skipped_items.length} item(s) skipped - no preferred vendor set`);
    } catch (e: any) { toast.error(e.message || 'Failed'); }
    finally { setCheckingReplenishment(false); }
  };

  const getStatusColor = (status: string): 'default' | 'secondary' | 'destructive' | 'outline' => {
    switch (status) {
      case 'draft': return 'secondary';
      case 'sent': return 'default';
      case 'partial': return 'outline';
      case 'partially_received': return 'outline';
      case 'received': return 'default';
      case 'cancelled': return 'destructive';
      default: return 'secondary';
    }
  };

  const clearFilters = () => {
    setSearchQuery(''); setStatusFilter('all'); setSupplierFilter('all');
    setInvStartDate(''); setInvEndDate('');
  };
  const hasActiveFilters = searchQuery || statusFilter !== 'all' || supplierFilter !== 'all' || invStartDate || invEndDate;

  const filteredOrders = orders.filter(o => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      if (!o.po_number.toLowerCase().includes(q) && !(o.vendors?.vendor_name?.toLowerCase().includes(q))) return false;
    }
    if (statusFilter !== 'all' && o.status !== statusFilter) return false;
    if (supplierFilter !== 'all' && o.vendor_id !== supplierFilter) return false;
    if (invStartDate || invEndDate) {
      const invDate = o.goods_received_notes?.[0]?.invoice_date;
      if (!invDate) return false;
      if (invStartDate && invDate < invStartDate) return false;
      if (invEndDate && invDate > invEndDate) return false;
    }
    return true;
  });

  useEffect(() => {
    setActions(
      <div className="flex items-center gap-2">
        <ExportDataButton
          data={orders}
          filename={`purchase-orders-${format(new Date(), 'yyyy-MM-dd')}`}
          columns={[
            { key: 'po_number', label: 'PO Number' },
            { key: 'vendor_name' as any, label: 'Supplier' },
            { key: 'po_date', label: 'Order Date' },
            { key: 'expected_delivery_date', label: 'Expected Delivery' },
            { key: 'status', label: 'Status' },
            { key: 'subtotal', label: 'Subtotal' },
            { key: 'tax_amount', label: 'Tax' },
            { key: 'total_amount', label: 'Total' },
          ]}
        />
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" onClick={checkAutoReplenishment} disabled={checkingReplenishment}>
                {checkingReplenishment ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                <span className="ml-2 hidden sm:inline">Check Auto-PO</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent><p>Check for items below reorder point and create draft POs</p></TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4 mr-2" /> New Order
        </Button>
      </div>
    );
    return () => clearActions();
  }, [setActions, clearActions, checkingReplenishment, orders]);

  return (
    <div className="space-y-3">
      {/* Create / Edit dialog */}
      <Dialog open={isDialogOpen} onOpenChange={(o) => { if (!o) resetForm(); else setIsDialogOpen(o); }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edit Order' : 'New Order'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-6 py-2">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-2 col-span-2">
                <Label>Supplier *</Label>
                <div className="flex gap-2">
                  <Select value={formData.vendor_id} onValueChange={(v) => setFormData({ ...formData, vendor_id: v })}>
                    <SelectTrigger><SelectValue placeholder="Select supplier" /></SelectTrigger>
                    <SelectContent>
                      {vendors.map(v => <SelectItem key={v.id} value={v.id}>{v.vendor_name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Button type="button" variant="outline" size="icon" onClick={() => setQuickAddSupplierOpen(true)} title="Add new supplier">
                    <UserPlus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Order Date *</Label>
                <Input type="date" value={formData.po_date} onChange={(e) => setFormData({ ...formData, po_date: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Expected Delivery</Label>
                <Input type="date" value={formData.expected_delivery_date} onChange={(e) => setFormData({ ...formData, expected_delivery_date: e.target.value })} />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Tax Type</Label>
              <RadioGroup
                value={formData.tax_type}
                onValueChange={(v) => setFormData({ ...formData, tax_type: v as 'inclusive' | 'exclusive' })}
                className="flex gap-6"
              >
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="exclusive" id="tax-excl" />
                  <Label htmlFor="tax-excl" className="cursor-pointer font-normal">Exclusive (rate excludes tax)</Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="inclusive" id="tax-incl" />
                  <Label htmlFor="tax-incl" className="cursor-pointer font-normal">Inclusive (rate includes tax)</Label>
                </div>
              </RadioGroup>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <Label>Products</Label>
                <Button variant="outline" size="sm" onClick={addLineItem}>
                  <Plus className="h-4 w-4 mr-1" /> Add Product
                </Button>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead className="w-24">Qty</TableHead>
                    <TableHead className="w-32">Rate</TableHead>
                    <TableHead className="w-24">Tax %</TableHead>
                    <TableHead className="w-32">Total</TableHead>
                    <TableHead className="w-12"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lineItems.map((item, index) => (
                    <TableRow key={index}>
                      <TableCell>
                        <Select value={item.inventory_item_id} onValueChange={(v) => updateLineItem(index, 'inventory_item_id', v)}>
                          <SelectTrigger><SelectValue placeholder="Select product" /></SelectTrigger>
                          <SelectContent>
                            {inventoryItems.map(i => <SelectItem key={i.id} value={i.id}>{i.item_name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Input type="number" min={1} value={item.quantity_ordered}
                          onChange={(e) => updateLineItem(index, 'quantity_ordered', parseInt(e.target.value) || 1)} />
                      </TableCell>
                      <TableCell>
                        <Input type="number" min={0} step={0.01} value={item.unit_price}
                          onChange={(e) => updateLineItem(index, 'unit_price', parseFloat(e.target.value) || 0)} />
                      </TableCell>
                      <TableCell>
                        <Input type="number" min={0} value={item.tax_rate}
                          onChange={(e) => updateLineItem(index, 'tax_rate', parseFloat(e.target.value) || 0)} />
                      </TableCell>
                      <TableCell className="font-medium">₹{item.line_total.toFixed(2)}</TableCell>
                      <TableCell>
                        <Button variant="ghost" size="sm" onClick={() => removeLineItem(index)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {lineItems.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                        No products added. Click "Add Product" to start.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {lineItems.length > 0 && (
              <div className="flex justify-end">
                <div className="w-72 space-y-2 text-sm">
                  <div className="flex justify-between"><span>Subtotal:</span><span>₹{totals.subtotal.toFixed(2)}</span></div>
                  <div className="flex justify-between"><span>CGST:</span><span>₹{(totals.taxAmount / 2).toFixed(2)}</span></div>
                  <div className="flex justify-between"><span>SGST:</span><span>₹{(totals.taxAmount / 2).toFixed(2)}</span></div>
                  <div className="flex justify-between font-bold text-base border-t pt-2">
                    <span>Total:</span><span>₹{totals.total.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label>Remarks</Label>
              <Textarea value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} placeholder="Additional notes" rows={2} />
            </div>

            {!editingId && (
              <div className="border-t pt-4 space-y-4">
                <div className="flex items-center gap-2">
                  <Checkbox id="mark-purchased" checked={formData.mark_purchased}
                    onCheckedChange={(c) => setFormData({ ...formData, mark_purchased: !!c })} />
                  <Label htmlFor="mark-purchased" className="cursor-pointer">Mark as Purchased (treat as received)</Label>
                </div>
                {formData.mark_purchased && (
                  <div className="space-y-3 p-3 rounded-md bg-muted/40">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label>Invoice Date *</Label>
                        <Input type="date" value={formData.invoice_date}
                          onChange={(e) => setFormData({ ...formData, invoice_date: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <Label>Invoice Number *</Label>
                        <Input value={formData.invoice_number}
                          onChange={(e) => setFormData({ ...formData, invoice_number: e.target.value })} placeholder="INV-12345" />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label>Bill Image (optional)</Label>
                      <Input type="file" accept="image/*,application/pdf"
                        onChange={(e) => setFormData({ ...formData, bill_file: e.target.files?.[0] || null })} />
                    </div>
                    <div className="flex items-center gap-2 pt-2">
                      <Checkbox id="add-expense" checked={formData.add_expense}
                        onCheckedChange={(c) => setFormData({ ...formData, add_expense: !!c })} />
                      <Label htmlFor="add-expense" className="cursor-pointer">Record as Expense</Label>
                    </div>
                    {formData.add_expense && (
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label>Amount (₹)</Label>
                          <Input type="number" min={0} value={formData.expense_amount}
                            onChange={(e) => setFormData({ ...formData, expense_amount: parseFloat(e.target.value) || 0 })} />
                        </div>
                        <div className="space-y-1">
                          <Label>Payment Method</Label>
                          <select className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                            value={formData.expense_payment_method}
                            onChange={(e) => setFormData({ ...formData, expense_payment_method: e.target.value })}>
                            <option value="cash">Cash</option>
                            <option value="upi">UPI</option>
                            <option value="card">Card</option>
                            <option value="bank_transfer">Bank Transfer</option>
                            <option value="cheque">Cheque</option>
                          </select>
                        </div>
                        <div className="col-span-2 space-y-1">
                          <Label>Notes</Label>
                          <Textarea rows={2} value={formData.expense_notes}
                            onChange={(e) => setFormData({ ...formData, expense_notes: e.target.value })} />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={resetForm}>Cancel</Button>
              <Button onClick={handleSubmit}>{editingId ? 'Update' : 'Create'}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Quick add supplier */}
      <QuickAddSupplierDialog
        open={quickAddSupplierOpen}
        onOpenChange={setQuickAddSupplierOpen}
        clinicId={clinicId}
        onCreated={(v) => {
          setVendors(prev => [...prev, v]);
          setFormData(fd => ({ ...fd, vendor_id: v.id }));
        }}
      />

      {/* Receive dialog */}
      <ReceiveOrderDialog
        open={!!receivingOrder}
        onOpenChange={(o) => !o && setReceivingOrder(null)}
        clinicId={clinicId}
        branchId={selectedBranchId}
        purchaseOrder={receivingOrder}
        onReceived={fetchOrders}
      />

      {/* Cancel confirm */}
      <AlertDialog open={!!cancellingOrder} onOpenChange={(o) => !o && setCancellingOrder(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel order?</AlertDialogTitle>
            <AlertDialogDescription>
              Order <strong>{cancellingOrder?.po_number}</strong> will be marked as cancelled. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep Order</AlertDialogCancel>
            <AlertDialogAction onClick={handleCancelConfirmed} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Cancel Order
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* View dialog */}
      <Dialog open={!!viewingOrder} onOpenChange={(o) => { if (!o) { setViewingOrder(null); setViewingItems([]); } }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Order {viewingOrder?.po_number}</DialogTitle></DialogHeader>
          {viewingOrder && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                <div><span className="text-muted-foreground">Supplier:</span> {viewingOrder.vendors?.vendor_name || '-'}</div>
                <div><span className="text-muted-foreground">Order Date:</span> {format(new Date(viewingOrder.po_date), 'dd MMM yyyy')}</div>
                <div><span className="text-muted-foreground">Status:</span> <Badge variant={getStatusColor(viewingOrder.status)}>{viewingOrder.status}</Badge></div>
                <div><span className="text-muted-foreground">Tax Type:</span> {viewingOrder.tax_type || 'exclusive'}</div>
                <div><span className="text-muted-foreground">Invoice #:</span> {viewingOrder.goods_received_notes?.[0]?.invoice_number || '-'}</div>
                <div><span className="text-muted-foreground">Invoice Date:</span> {viewingOrder.goods_received_notes?.[0]?.invoice_date ? format(new Date(viewingOrder.goods_received_notes[0].invoice_date!), 'dd MMM yyyy') : '-'}</div>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Qty</TableHead>
                    <TableHead>Rate</TableHead>
                    <TableHead>Tax %</TableHead>
                    <TableHead>Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {viewingItems.map((i: any) => (
                    <TableRow key={i.id}>
                      <TableCell>{i.inventory_items?.item_name || '-'}</TableCell>
                      <TableCell>{i.quantity_ordered}</TableCell>
                      <TableCell>₹{Number(i.unit_price).toFixed(2)}</TableCell>
                      <TableCell>{Number(i.tax_percent || 0)}%</TableCell>
                      <TableCell>₹{Number(i.total_amount || 0).toFixed(2)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="text-right font-bold">Total: ₹{Number(viewingOrder.total_amount || 0).toLocaleString()}</div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Filters + Table */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search PO number or supplier..." value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)} className="pl-9" />
            </div>
            <Select value={supplierFilter} onValueChange={setSupplierFilter}>
              <SelectTrigger className="w-48"><SelectValue placeholder="Supplier" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Suppliers</SelectItem>
                {vendors.map(v => <SelectItem key={v.id} value={v.id}>{v.vendor_name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="draft">Ordered</SelectItem>
                <SelectItem value="sent">Sent</SelectItem>
                <SelectItem value="partial">Partial</SelectItem>
                <SelectItem value="received">Received</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex items-center gap-1">
              <Input type="date" value={invStartDate} onChange={(e) => setInvStartDate(e.target.value)}
                className="w-40" placeholder="Invoice from" title="Invoice start date" />
              <span className="text-muted-foreground text-sm">–</span>
              <Input type="date" value={invEndDate} onChange={(e) => setInvEndDate(e.target.value)}
                className="w-40" placeholder="Invoice to" title="Invoice end date" />
            </div>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} title="Clear filters">
                <X className="h-4 w-4 mr-1" /> Clear
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No orders found.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>PO Number</TableHead>
                  <TableHead>Supplier</TableHead>
                  <TableHead>Order Date</TableHead>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOrders.map((order) => {
                  const grn = order.goods_received_notes?.[0];
                  const canEdit = EDITABLE_STATUSES.includes(order.status);
                  const canCancel = EDITABLE_STATUSES.includes(order.status);
                  const canReceive = ['draft', 'sent', 'partial'].includes(order.status);
                  return (
                    <TableRow key={order.id}>
                      <TableCell className="font-medium">{order.po_number}</TableCell>
                      <TableCell>{order.vendors?.vendor_name || '-'}</TableCell>
                      <TableCell>{format(new Date(order.po_date), 'dd MMM yyyy')}</TableCell>
                      <TableCell>{grn?.invoice_number || '-'}</TableCell>
                      <TableCell className="font-medium">₹{order.total_amount?.toLocaleString() || 0}</TableCell>
                      <TableCell>
                        <Badge variant={getStatusColor(order.status)}>
                          {order.status === 'draft' ? 'Ordered' : order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleView(order)}>
                              <Eye className="h-4 w-4 mr-2" /> View Details
                            </DropdownMenuItem>
                            {order.status === 'draft' && (
                              <DropdownMenuItem onClick={() => sendEmailToVendor(order.id)} disabled={sendingEmail === order.id}>
                                {sendingEmail === order.id ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Mail className="h-4 w-4 mr-2" />}
                                Email to Supplier
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem onClick={() => handleExport(order)}>
                              <Download className="h-4 w-4 mr-2" /> Export
                            </DropdownMenuItem>
                            {canEdit && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => openEdit(order)}>
                                  <Edit className="h-4 w-4 mr-2" /> Edit
                                </DropdownMenuItem>
                              </>
                            )}
                            {canReceive && (
                              <DropdownMenuItem onClick={() => setReceivingOrder(order)}>
                                <PackageCheck className="h-4 w-4 mr-2" /> Receive
                              </DropdownMenuItem>
                            )}
                            {canCancel && (
                              <DropdownMenuItem
                                className="text-destructive focus:text-destructive"
                                onClick={() => setCancellingOrder(order)}
                              >
                                <Ban className="h-4 w-4 mr-2" /> Cancel
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default PurchaseOrders;
