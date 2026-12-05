import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CollapsibleSection } from '@/components/ui/CollapsibleSection';
import { format } from 'date-fns';
import {
  Package, TrendingUp, TrendingDown, AlertTriangle, ArrowDownToLine,
  ArrowUpFromLine, ShoppingCart, Syringe, RefreshCw, Trash2, ArrowRightLeft,
  Boxes, User, FileText, Calendar
} from 'lucide-react';

interface ProductJourneyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inventoryItemId: string | null;
  itemName: string;
  currentStock: number;
}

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
  reversedAt?: string | null;
  reversalReason?: string | null;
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

export const ProductJourneyDialog: React.FC<ProductJourneyDialogProps> = ({
  open, onOpenChange, inventoryItemId, itemName, currentStock
}) => {
  const [eventFilter, setEventFilter] = useState<string>('all');

  // Fetch stock_transactions
  const { data: transactions = [] } = useQuery({
    queryKey: ['product-journey-transactions', inventoryItemId],
    queryFn: async () => {
      if (!inventoryItemId) return [];
      const { data, error } = await supabase
        .from('stock_transactions')
        .select('*, invoices:invoice_id(invoice_number), performed_by_profile:performed_by(full_name)')
        .eq('inventory_item_id', inventoryItemId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!inventoryItemId && open,
  });

  // Fetch stock_consumption
  const { data: consumptions = [] } = useQuery({
    queryKey: ['product-journey-consumption', inventoryItemId],
    queryFn: async () => {
      if (!inventoryItemId) return [];
      const { data, error } = await supabase
        .from('stock_consumption')
        .select('*, patient:patient_id(full_name), consumed_by_profile:consumed_by(full_name)')
        .eq('inventory_item_id', inventoryItemId)
        .order('consumed_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!inventoryItemId && open,
  });

  // Fetch stock_batches
  const { data: batchesData = [] } = useQuery({
    queryKey: ['product-journey-batches', inventoryItemId],
    queryFn: async () => {
      if (!inventoryItemId) return [];
      const { data, error } = await supabase
        .from('stock_batches')
        .select('*, vendors:vendor_id(vendor_name), grn:grn_id(grn_number)')
        .eq('inventory_item_id', inventoryItemId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!inventoryItemId && open,
  });

  // Map transaction_type to journey event type
  const mapTxnType = (t: string): JourneyEvent['type'] => {
    if (t === 'receipt' || t === 'purchase') return 'receipt';
    if (t === 'sale') return 'sale';
    if (t === 'consumption') return 'consumption';
    if (t === 'writeoff' || t === 'damaged' || t === 'expired') return 'writeoff';
    if (t === 'transfer_in' || t === 'transfer_out' || t === 'transfer') return 'transfer';
    if (t === 'refund_restore' || t === 'refund') return 'refund';
    return 'adjustment';
  };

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
      reversedAt: c.reversed_at || null,
      reversalReason: c.reversal_reason || null,
    }));

    return [...txnEvents, ...consEvents].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  }, [transactions, consumptions]);

  // Summary calculations
  const summary = useMemo(() => {
    let received = 0, sold = 0, consumed = 0, discarded = 0;
    journeyEvents.forEach(e => {
      if (e.reversedAt) return;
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

  const summaryCards = [
    { label: 'Received', value: summary.received, icon: ArrowDownToLine, color: 'text-scoring-excellent' },
    { label: 'Sold', value: summary.sold, icon: ShoppingCart, color: 'text-category-cosmetic' },
    { label: 'Consumed', value: summary.consumed, icon: Syringe, color: 'text-category-medicine' },
    { label: 'Discarded', value: summary.discarded, icon: Trash2, color: 'text-scoring-poor' },
    { label: 'Current', value: currentStock, icon: Package, color: 'text-foreground' },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5 text-primary" />
            Product Journey — {itemName}
          </DialogTitle>
        </DialogHeader>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
          {summaryCards.map(s => (
            <Card key={s.label} variant="minimal" padding="sm">
              <CardContent className="p-2 text-center">
                <s.icon className={`h-4 w-4 mx-auto mb-1 ${s.color}`} />
                <div className="text-lg font-bold">{s.value}</div>
                <div className="text-[10px] text-muted-foreground">{s.label}</div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Batches */}
        {batchesData.length > 0 && (
          <CollapsibleSection
            title="Active Batches"
            icon={<Boxes className="h-4 w-4 text-primary" />}
            description={`${batchesData.length} batch(es)`}
          >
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
                    <TableCell className="text-xs">{b.grn?.grn_number || '-'}</TableCell>
                    <TableCell className="text-xs">{b.manufacture_date ? format(new Date(b.manufacture_date), 'dd MMM yy') : '-'}</TableCell>
                    <TableCell className="text-xs">{b.expiry_date ? format(new Date(b.expiry_date), 'dd MMM yy') : '-'}</TableCell>
                    <TableCell className="text-right text-xs">{b.quantity_received}</TableCell>
                    <TableCell className="text-right text-xs">{b.quantity_available}</TableCell>
                    <TableCell className="text-right text-xs">₹{b.purchase_price || 0}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CollapsibleSection>
        )}

        {/* Timeline */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Movement Timeline</h3>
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
            <div className="space-y-1 max-h-[400px] overflow-y-auto">
              {filteredEvents.map(event => {
                const config = EVENT_CONFIG[event.type] || EVENT_CONFIG.adjustment;
                const Icon = config.icon;
                return (
                  <div key={`${event.source}-${event.id}`} className={`flex items-start gap-3 p-2 rounded-lg border border-border/50 hover:bg-muted/30 transition-colors ${event.reversedAt ? 'opacity-60' : ''}`}>
                    {/* Icon */}
                    <div className={`p-1.5 rounded-lg border ${config.color} shrink-0 mt-0.5`}>
                      <Icon className="h-3.5 w-3.5" />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0">{config.label}</Badge>
                        <span className={`text-sm font-semibold ${event.reversedAt ? 'line-through' : ''}`}>
                          {config.sign === '+' ? '+' : config.sign === '-' ? '−' : ''}{event.quantity}
                        </span>
                        {event.reversedAt && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-scoring-poor/10 text-scoring-poor border-scoring-poor/30">
                            Reversed
                          </Badge>
                        )}
                        {event.batchNumber && (
                          <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                            Batch: {event.batchNumber}
                          </span>
                        )}
                        {event.unitPrice != null && event.unitPrice > 0 && (
                          <span className="text-[10px] text-muted-foreground">
                            @ ₹{event.unitPrice}
                          </span>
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
                        {event.performedBy && (
                          <span>by {event.performedBy}</span>
                        )}
                      </div>

                      {event.notes && (
                        <p className="text-[10px] text-muted-foreground italic truncate">{event.notes}</p>
                      )}
                      {event.reversedAt && (
                        <p className="text-[10px] text-scoring-poor italic">
                          Reversed on {format(new Date(event.reversedAt), 'dd MMM yyyy, hh:mm a')}
                          {event.reversalReason ? ` — ${event.reversalReason}` : ''}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
