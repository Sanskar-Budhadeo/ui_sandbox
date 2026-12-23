import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { useBranchFilter } from '@/clinic-admin/hooks/useBranchFilter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { CollapsibleSection } from '@/components/ui/CollapsibleSection';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import {
  Package, Search, ArrowDownToLine, ArrowUpFromLine, ShoppingCart,
  Syringe, RefreshCw, Trash2, ArrowRightLeft, Boxes, User, FileText,
  Calendar, TrendingUp, TrendingDown, Filter, ChevronRight, Eye
} from 'lucide-react';

type JourneyEvent = {
  id: string;
  date: string;
  type: 'receipt' | 'sale' | 'consumption' | 'adjustment' | 'transfer' | 'writeoff' | 'refund';
  quantity: number;
  batchNumber: string | null;
  document: string | null;
  documentType: string | null;
  patientName: string | null;
  performedBy: string | null;
  unitPrice: number | null;
  notes: string | null;
  source: 'transaction' | 'consumption';
};

const EVENT_CONFIG: Record<string, { icon: React.ElementType; color: string; label: string; sign: string }> = {
  receipt: { icon: ArrowDownToLine, color: 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/30', label: 'Receipt', sign: '+' },
  sale: { icon: ShoppingCart, color: 'bg-category-cosmetic/10 text-category-cosmetic border-category-cosmetic/30', label: 'Sale', sign: '-' },
  consumption: { icon: Syringe, color: 'bg-category-medicine/10 text-category-medicine border-category-medicine/30', label: 'Consumed', sign: '-' },
  adjustment: { icon: RefreshCw, color: 'bg-scoring-average/10 text-scoring-average border-scoring-average/30', label: 'Adjustment', sign: '±' },
  transfer: { icon: ArrowRightLeft, color: 'bg-category-skin/10 text-category-skin border-category-skin/30', label: 'Transfer', sign: '→' },
  writeoff: { icon: Trash2, color: 'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/30', label: 'Write-off', sign: '-' },
  refund: { icon: ArrowUpFromLine, color: 'bg-scoring-good/10 text-scoring-good border-scoring-good/30', label: 'Refund', sign: '+' },
};

const mapTxnType = (t: string): JourneyEvent['type'] => {
  if (t === 'receipt' || t === 'purchase') return 'receipt';
  if (t === 'sale') return 'sale';
  if (t === 'consumption') return 'consumption';
  if (t === 'writeoff' || t === 'damaged' || t === 'expired') return 'writeoff';
  if (t === 'transfer_in' || t === 'transfer_out' || t === 'transfer') return 'transfer';
  if (t === 'refund_restore' || t === 'refund') return 'refund';
  return 'adjustment';
};

export default function ProductLifecycleJourney() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [eventFilter, setEventFilter] = useState<string>('all');

  // Fetch all inventory items for selection
  const { data: items = [], isLoading: itemsLoading } = useQuery({
    queryKey: ['lifecycle-items', clinicId, selectedBranchId],
    queryFn: async () => {
      if (!clinicId) return [];
      let q = supabase
        .from('inventory_items')
        .select('id, item_name, item_code, item_category, current_stock, minimum_stock, purchase_price, selling_price')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('item_name');
      if (selectedBranchId) {
        q = q.or(`branch_id.eq.${selectedBranchId},branch_id.is.null`);
      }
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  const selectedItem = items.find(i => i.id === selectedItemId);

  // Filter items by search + category
  const filteredItems = useMemo(() => {
    return items.filter(i => {
      const matchSearch = !searchTerm ||
        i.item_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        i.item_code?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchCategory = categoryFilter === 'all' || i.item_category === categoryFilter;
      return matchSearch && matchCategory;
    });
  }, [items, searchTerm, categoryFilter]);

  const categories = useMemo(() => {
    const cats = new Set(items.map(i => i.item_category).filter(Boolean));
    return Array.from(cats).sort();
  }, [items]);

  // Fetch journey data for selected item
  const { data: transactions = [] } = useQuery({
    queryKey: ['lifecycle-transactions', selectedItemId],
    queryFn: async () => {
      if (!selectedItemId) return [];
      const { data, error } = await supabase
        .from('stock_transactions')
        .select('*, invoices:invoice_id(invoice_number), performed_by_profile:performed_by(full_name)')
        .eq('inventory_item_id', selectedItemId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!selectedItemId,
  });

  const { data: consumptions = [] } = useQuery({
    queryKey: ['lifecycle-consumption', selectedItemId],
    queryFn: async () => {
      if (!selectedItemId) return [];
      const { data, error } = await supabase
        .from('stock_consumption')
        .select('*, patient:patient_id(full_name), consumed_by_profile:consumed_by(full_name)')
        .eq('inventory_item_id', selectedItemId)
        .order('consumed_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!selectedItemId,
  });

  const { data: batchesData = [] } = useQuery({
    queryKey: ['lifecycle-batches', selectedItemId],
    queryFn: async () => {
      if (!selectedItemId) return [];
      const { data, error } = await supabase
        .from('stock_batches')
        .select('*, vendors:vendor_id(vendor_name)')
        .eq('inventory_item_id', selectedItemId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!selectedItemId,
  });

  // Merge into unified timeline
  const journeyEvents: JourneyEvent[] = useMemo(() => {
    const txnEvents: JourneyEvent[] = transactions.map((t: any) => ({
      id: t.id,
      date: t.created_at,
      type: mapTxnType(t.transaction_type),
      quantity: Math.abs(t.quantity || 0),
      batchNumber: t.batch_number || null,
      document: t.invoices?.invoice_number || t.reference_id || null,
      documentType: t.invoices?.invoice_number ? 'Invoice' : t.reference_type || null,
      patientName: null,
      performedBy: t.performed_by_profile?.full_name || null,
      unitPrice: t.unit_price || null,
      notes: t.notes || null,
      source: 'transaction' as const,
    }));

    const consEvents: JourneyEvent[] = consumptions.map((c: any) => ({
      id: c.id,
      date: c.consumed_at || c.created_at,
      type: 'consumption' as const,
      quantity: c.quantity_used || 0,
      batchNumber: c.batch_number || null,
      document: c.consultation_id || c.session_id || null,
      documentType: c.consultation_id ? 'Consultation' : c.session_id ? 'Session' : null,
      patientName: c.patient?.full_name || null,
      performedBy: c.consumed_by_profile?.full_name || null,
      unitPrice: null,
      notes: c.notes || null,
      source: 'consumption' as const,
    }));

    return [...txnEvents, ...consEvents].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  }, [transactions, consumptions]);

  const summary = useMemo(() => {
    let received = 0, sold = 0, consumed = 0, discarded = 0;
    journeyEvents.forEach(e => {
      if (e.type === 'receipt' || e.type === 'refund') received += e.quantity;
      else if (e.type === 'sale') sold += e.quantity;
      else if (e.type === 'consumption') consumed += e.quantity;
      else if (e.type === 'writeoff') discarded += e.quantity;
    });
    return { received, sold, consumed, discarded };
  }, [journeyEvents]);

  const filteredEvents = eventFilter === 'all'
    ? journeyEvents
    : eventFilter === 'procurement'
      ? journeyEvents.filter(e => e.type === 'receipt' || e.type === 'refund')
      : eventFilter === 'usage'
        ? journeyEvents.filter(e => e.type === 'sale' || e.type === 'consumption')
        : journeyEvents.filter(e => e.type === eventFilter);

  if (itemsLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Product Selector */}
      <Card className="border-border rounded-xl overflow-hidden">
        <div className="h-1 bg-gradient-to-r from-primary via-category-medicine to-category-skin" />
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
              <Package className="w-4 h-4 text-primary" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">Select Product</h3>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name or code..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-[180px]">
                <Filter className="h-4 w-4 mr-1.5" />
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map(c => (
                  <SelectItem key={c} value={c!} className="capitalize">{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Item List */}
          <div className="max-h-[300px] overflow-y-auto border border-border rounded-lg">
            {filteredItems.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                {searchTerm ? 'No products match your search' : 'No inventory items found'}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Stock</TableHead>
                    <TableHead className="text-right">Value</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredItems.map(item => {
                    const isSelected = item.id === selectedItemId;
                    const stockValue = (item.current_stock || 0) * (item.purchase_price || 0);
                    const isLow = (item.current_stock || 0) <= (item.minimum_stock || 10);
                    return (
                      <TableRow
                        key={item.id}
                        className={cn(
                          'cursor-pointer transition-colors',
                          isSelected ? 'bg-primary/5 border-l-2 border-l-primary' : 'hover:bg-muted/30'
                        )}
                        onClick={() => {
                          setSelectedItemId(item.id);
                          setEventFilter('all');
                        }}
                      >
                        <TableCell className={cn('font-medium text-sm', isSelected && 'text-primary')}>
                          {item.item_name}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{item.item_code || '—'}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[10px] capitalize">{item.item_category || 'other'}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <span className={cn('text-sm font-medium', isLow ? 'text-scoring-poor' : 'text-foreground')}>
                            {item.current_stock ?? 0}
                          </span>
                        </TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">
                          ₹{stockValue.toLocaleString('en-IN')}
                        </TableCell>
                        <TableCell>
                          <ChevronRight className={cn('h-4 w-4', isSelected ? 'text-primary' : 'text-muted-foreground/30')} />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Journey View — shown when product is selected */}
      {selectedItem && (
        <motion.div
          key={selectedItemId}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          {/* Product Header */}
          <Card className="border-border rounded-xl overflow-hidden">
            <div className="h-1 bg-gradient-to-r from-scoring-excellent via-category-cosmetic to-scoring-poor" />
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Eye className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-foreground">{selectedItem.item_name}</h2>
                    <p className="text-xs text-muted-foreground">
                      {selectedItem.item_code && `${selectedItem.item_code} • `}
                      <span className="capitalize">{selectedItem.item_category || 'Other'}</span>
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-foreground">{selectedItem.current_stock ?? 0}</p>
                  <p className="text-[10px] text-muted-foreground uppercase">Current Stock</p>
                </div>
              </div>

              {/* Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {[
                  { label: 'Received', value: summary.received, icon: ArrowDownToLine, color: 'text-scoring-excellent', bg: 'bg-scoring-excellent/10' },
                  { label: 'Sold', value: summary.sold, icon: ShoppingCart, color: 'text-category-cosmetic', bg: 'bg-category-cosmetic/10' },
                  { label: 'Consumed', value: summary.consumed, icon: Syringe, color: 'text-category-medicine', bg: 'bg-category-medicine/10' },
                  { label: 'Discarded', value: summary.discarded, icon: Trash2, color: 'text-scoring-poor', bg: 'bg-scoring-poor/10' },
                  { label: 'Current', value: selectedItem.current_stock ?? 0, icon: Package, color: 'text-foreground', bg: 'bg-muted' },
                ].map(s => (
                  <div key={s.label} className="rounded-lg border border-border/50 bg-muted/20 p-2.5 text-center">
                    <div className={cn('w-6 h-6 rounded mx-auto mb-1 flex items-center justify-center', s.bg)}>
                      <s.icon className={cn('h-3.5 w-3.5', s.color)} />
                    </div>
                    <p className="text-lg font-bold text-foreground">{s.value}</p>
                    <p className="text-[10px] text-muted-foreground">{s.label}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Batches */}
          {batchesData.length > 0 && (
            <Card className="border-border rounded-xl">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Boxes className="h-4 w-4 text-primary" />
                  Active Batches ({batchesData.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Batch #</TableHead>
                        <TableHead>Vendor</TableHead>
                        <TableHead>GRN #</TableHead>
                        <TableHead>Mfg</TableHead>
                        <TableHead>Expiry</TableHead>
                        <TableHead className="text-right">Rcvd</TableHead>
                        <TableHead className="text-right">Avail</TableHead>
                        <TableHead className="text-right">Price</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {batchesData.map((b: any) => (
                        <TableRow key={b.id}>
                          <TableCell className="font-medium text-xs">{b.batch_number || '-'}</TableCell>
                          <TableCell className="text-xs">{b.vendors?.vendor_name || '-'}</TableCell>
                          <TableCell className="text-xs">{b.grn_id ? 'Linked' : '-'}</TableCell>
                          <TableCell className="text-xs">{b.manufacture_date ? format(new Date(b.manufacture_date), 'dd MMM yy') : '-'}</TableCell>
                          <TableCell className="text-xs">{b.expiry_date ? format(new Date(b.expiry_date), 'dd MMM yy') : '-'}</TableCell>
                          <TableCell className="text-right text-xs">{b.quantity_received}</TableCell>
                          <TableCell className="text-right text-xs">{b.quantity_available}</TableCell>
                          <TableCell className="text-right text-xs">₹{b.purchase_price || 0}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Movement Timeline */}
          <Card className="border-border rounded-xl overflow-hidden">
            <div className="h-1 bg-gradient-to-r from-category-medicine via-primary to-scoring-excellent" />
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  Movement Timeline
                  <Badge variant="secondary" className="text-[10px]">{filteredEvents.length}</Badge>
                </h3>
                <Select value={eventFilter} onValueChange={setEventFilter}>
                  <SelectTrigger className="w-[160px] h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Events</SelectItem>
                    <SelectItem value="procurement">Procurement</SelectItem>
                    <SelectItem value="usage">Sales & Usage</SelectItem>
                    <SelectItem value="receipt">Receipts</SelectItem>
                    <SelectItem value="sale">Sales</SelectItem>
                    <SelectItem value="consumption">Consumption</SelectItem>
                    <SelectItem value="adjustment">Adjustments</SelectItem>
                    <SelectItem value="writeoff">Write-offs</SelectItem>
                    <SelectItem value="transfer">Transfers</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {filteredEvents.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  No movement records found for this product.
                </div>
              ) : (
                <div className="space-y-1 max-h-[500px] overflow-y-auto">
                  {filteredEvents.map(event => {
                    const config = EVENT_CONFIG[event.type] || EVENT_CONFIG.adjustment;
                    const Icon = config.icon;
                    return (
                      <div key={`${event.source}-${event.id}`} className="flex items-start gap-3 p-2.5 rounded-lg border border-border/50 hover:bg-muted/30 transition-colors">
                        <div className={`p-1.5 rounded-lg border ${config.color} shrink-0 mt-0.5`}>
                          <Icon className="h-3.5 w-3.5" />
                        </div>
                        <div className="flex-1 min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0">{config.label}</Badge>
                            <span className="text-sm font-semibold">
                              {config.sign === '+' ? '+' : config.sign === '-' ? '−' : ''}{event.quantity}
                            </span>
                            {event.batchNumber && (
                              <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                                Batch: {event.batchNumber}
                              </span>
                            )}
                            {event.unitPrice != null && event.unitPrice > 0 && (
                              <span className="text-[10px] text-muted-foreground">@ ₹{event.unitPrice}</span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 text-[11px] text-muted-foreground flex-wrap">
                            <span className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {event.date ? format(new Date(event.date), 'dd MMM yyyy, hh:mm a') : '-'}
                            </span>
                            {event.document && (
                              <span className="flex items-center gap-1">
                                <FileText className="h-3 w-3" />
                                {event.documentType ? `${event.documentType}: ` : ''}{event.document}
                              </span>
                            )}
                            {event.patientName && (
                              <span className="flex items-center gap-1">
                                <User className="h-3 w-3" />
                                {event.patientName}
                              </span>
                            )}
                            {event.performedBy && <span>by {event.performedBy}</span>}
                          </div>
                          {event.notes && (
                            <p className="text-[10px] text-muted-foreground italic truncate">{event.notes}</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* No selection state */}
      {!selectedItemId && (
        <div className="text-center py-12">
          <Package className="w-12 h-12 text-muted-foreground/20 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Select a product above to view its lifecycle journey</p>
        </div>
      )}
    </div>
  );
}
