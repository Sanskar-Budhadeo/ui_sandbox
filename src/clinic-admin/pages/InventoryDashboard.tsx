import { fetchAllRows, fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { BranchSelect } from '../components/BranchSelect';
import { ReportEmptyState } from '../components/reports/ReportEmptyState';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { AnalyticsChart } from '@/shared/components/metrics';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useNavigate } from 'react-router-dom';
import { Package, IndianRupee, AlertTriangle, Clock, ArrowRight, BarChart3, PieChart as PieChartIcon, Plus, Minus, SlidersHorizontal, Wifi, RefreshCcw } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { format, addDays } from 'date-fns';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { insertStockTransactionSafe } from '@/components/inventory/core/insertStockTransactionSafe';
import { MasterBulkImportButton } from '@/components/bulk-upload';

const CATEGORY_COLORS: Record<string, string> = {
  medicine: '#8b5cf6',
  cosmetic: '#3b82f6',
  consumable: '#10b981',
  equipment: '#f59e0b',
  injectable: '#ef4444',
  supplement: '#84cc16',
  other: '#6b7280',
};

function getStockStatus(current: number, minimum: number) {
  if (current <= 0) return { label: 'Out of Stock', color: 'bg-scoring-critical text-white' };
  if (current <= minimum * 0.5) return { label: 'Critical', color: 'bg-scoring-poor text-white' };
  if (current <= minimum) return { label: 'Low', color: 'bg-scoring-average text-white' };
  return { label: 'OK', color: 'bg-scoring-excellent text-white' };
}

// ─── Stock Adjustment Dialog ──────────────────────────────────────────────────

interface StockAdjustmentDialogProps {
  open: boolean;
  onClose: () => void;
  items: any[];
  clinicId: string;
  branchId: string | null;
  userId: string;
  onSuccess: () => void;
}

function StockAdjustmentDialog({ open, onClose, items, clinicId, branchId, userId, onSuccess }: StockAdjustmentDialogProps) {
  const [selectedItemId, setSelectedItemId] = useState('');
  const [adjustmentType, setAdjustmentType] = useState<'add' | 'subtract'>('add');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');

  const selectedItem = items.find(i => i.id === selectedItemId);
  const filteredItems = items.filter(i =>
    i.item_name?.toLowerCase().includes(search.toLowerCase()) ||
    i.item_code?.toLowerCase().includes(search.toLowerCase())
  );

  const handleSubmit = async () => {
    if (!selectedItemId || !quantity || Number(quantity) <= 0) {
      toast.error('Select an item and enter a valid quantity');
      return;
    }

    const qty = Number(quantity);
    const currentStock = selectedItem?.current_stock || 0;

    if (adjustmentType === 'subtract' && qty > currentStock) {
      toast.error(`Cannot subtract ${qty} — only ${currentStock} in stock`);
      return;
    }

    setSaving(true);
    try {
      const adjustedQty = adjustmentType === 'add' ? qty : -qty;

      // Use safe wrapper: inserts the transaction (trigger applies the delta)
      // and verifies stock changed by exactly `adjustedQty`.
      const result = await insertStockTransactionSafe({
        clinicId,
        branchId: branchId || (selectedItem?.branch_id ?? null),
        inventoryItemId: selectedItemId,
        transactionType: 'adjustment',
        quantity: adjustedQty,
        adjustmentNotes: reason || null,
        performedBy: userId,
        notes: `Manual ${adjustmentType}: ${qty} units`,
      });
      if (!result.ok && result.error) throw new Error(result.error);

      toast.success(`Stock ${adjustmentType === 'add' ? 'increased' : 'decreased'} by ${qty} for ${selectedItem?.item_name}`);
      onSuccess();
      resetAndClose();
    } catch (err: any) {
      toast.error(err.message || 'Failed to adjust stock');
    } finally {
      setSaving(false);
    }
  };

  const resetAndClose = () => {
    setSelectedItemId('');
    setAdjustmentType('add');
    setQuantity('');
    setReason('');
    setSearch('');
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && resetAndClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <SlidersHorizontal className="h-5 w-5" /> Stock Adjustment
          </DialogTitle>
          <DialogDescription>Manually adjust stock levels with a recorded reason.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Item search & select */}
          <div className="space-y-2">
            <Label>Item</Label>
            <Input
              placeholder="Search items..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            {search && !selectedItemId && (
              <div className="max-h-40 overflow-y-auto border rounded-md">
                {filteredItems.slice(0, 20).map(item => (
                  <button
                    key={item.id}
                    className="w-full text-left px-3 py-2 hover:bg-muted text-sm flex justify-between"
                    onClick={() => { setSelectedItemId(item.id); setSearch(item.item_name); }}
                  >
                    <span className="font-medium">{item.item_name}</span>
                    <span className="text-muted-foreground">Stock: {item.current_stock ?? 0}</span>
                  </button>
                ))}
                {filteredItems.length === 0 && <p className="text-muted-foreground text-xs p-3">No items found</p>}
              </div>
            )}
            {selectedItem && (
              <div className="text-xs text-muted-foreground flex items-center gap-2">
                Current stock: <span className="font-semibold text-foreground">{selectedItem.current_stock ?? 0}</span>
                <Badge variant="outline" className="capitalize text-xs">{selectedItem.item_category}</Badge>
              </div>
            )}
          </div>

          {/* Adjustment type */}
          <div className="space-y-2">
            <Label>Adjustment Type</Label>
            <div className="flex gap-2">
              <Button
                type="button"
                variant={adjustmentType === 'add' ? 'default' : 'outline'}
                className="flex-1"
                onClick={() => setAdjustmentType('add')}
              >
                <Plus className="mr-1 h-4 w-4" /> Add Stock
              </Button>
              <Button
                type="button"
                variant={adjustmentType === 'subtract' ? 'destructive' : 'outline'}
                className="flex-1"
                onClick={() => setAdjustmentType('subtract')}
              >
                <Minus className="mr-1 h-4 w-4" /> Remove Stock
              </Button>
            </div>
          </div>

          {/* Quantity */}
          <div className="space-y-2">
            <Label>Quantity</Label>
            <Input
              type="number"
              min="1"
              placeholder="Enter quantity"
              value={quantity}
              onChange={e => setQuantity(e.target.value)}
            />
            {selectedItem && quantity && Number(quantity) > 0 && (
              <p className="text-xs text-muted-foreground">
                New stock will be: <span className="font-semibold text-foreground">
                  {adjustmentType === 'add'
                    ? (selectedItem.current_stock || 0) + Number(quantity)
                    : Math.max(0, (selectedItem.current_stock || 0) - Number(quantity))}
                </span>
              </p>
            )}
          </div>

          {/* Reason */}
          <div className="space-y-2">
            <Label>Reason / Notes</Label>
            <Textarea
              placeholder="e.g. Damaged goods, Physical count correction, Received samples..."
              value={reason}
              onChange={e => setReason(e.target.value)}
              rows={2}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={resetAndClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={saving || !selectedItemId || !quantity}>
            {saving ? 'Saving...' : 'Confirm Adjustment'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────

export default function InventoryDashboard() {
  const { clinicId } = useClinicAdminAuth();
  const { user } = useAuth();
  const { selectedBranchId, setSelectedBranchId } = useBranchFilter();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const navigate = useNavigate();

  const [items, setItems] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [adjustDialogOpen, setAdjustDialogOpen] = useState(false);
  const [isLive, setIsLive] = useState(true);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const loadSequence = useRef(0);
  const [loadError, setLoadError] = useState(false);

  // ── Data fetching ─────────────────────────────────────────────────────────

  const fetchAll = useCallback(async (showSpinner = false) => {
    const sequence = ++loadSequence.current;
    if (!clinicId) {
      setLoading(false);
      return;
    }
    if (showSpinner) setLoading(true);
    setLoadError(false);
    try {

    let itemQ = supabase
      .from('inventory_items')
      .select('id, item_name, item_code, item_category, current_stock, minimum_stock, reorder_level, purchase_price, selling_price, branch_id')
      .eq('clinic_id', clinicId)
      .eq('is_active', true).order('id');
    if (selectedBranchId) {
      itemQ = itemQ.or(`branch_id.eq.${selectedBranchId},branch_id.is.null`);
    }

    const thirtyDays = format(addDays(new Date(), 30), 'yyyy-MM-dd');
    const today = format(new Date(), 'yyyy-MM-dd');
    let batchQ = supabase
      .from('stock_batches')
      .select('id, batch_number, expiry_date, quantity_available, inventory_item_id, inventory_items!inner(clinic_id)')
      .eq('inventory_items.clinic_id', clinicId)
      .gte('expiry_date', today)
      .lte('expiry_date', thirtyDays)
      .gt('quantity_available', 0)
      .order('expiry_date').order('id').limit(50);
    if (selectedBranchId) batchQ = batchQ.eq('branch_id', selectedBranchId);

    let txQ = supabase
      .from('stock_transactions')
      .select('id, transaction_type, quantity, notes, created_at, inventory_item_id')
      .eq('clinic_id', clinicId)
      .order('created_at', { ascending: false })
      .limit(20);
    if (selectedBranchId) {
      txQ = txQ.eq('branch_id', selectedBranchId);
    }

    const [itemRes, batchRes, txRes] = await Promise.all([fetchAllRows(itemQ), batchQ, txQ]);
    for (const result of [itemRes, batchRes, txRes]) if (result.error) throw result.error;
    if (sequence !== loadSequence.current) return;

    const itemsData = itemRes.data || [];
    setItems(itemsData);

    const batchData = batchRes.data || [];
    const itemMap = new Map(itemsData.map((i: any) => [i.id, i]));
    const enrichedBatches = batchData
      .map((b: any) => ({ ...b, item: itemMap.get(b.inventory_item_id) }))
      .filter((b: any) => b.item);
    setBatches(enrichedBatches);

    const enrichedTx = (txRes.data || []).map((t: any) => ({
      ...t,
      item: itemMap.get(t.inventory_item_id),
    }));
    setTransactions(enrichedTx);

    } catch (error) {
      if (sequence === loadSequence.current) setLoadError(true);
      console.error('Inventory dashboard load failed:', error);
    } finally {
      if (sequence === loadSequence.current) setLoading(false);
    }
  }, [clinicId, selectedBranchId]);

  // Initial load
  useEffect(() => {
    setItems([]); setBatches([]); setTransactions([]);
    fetchAll(true);
    return () => { loadSequence.current += 1; };
  }, [fetchAll]);

  // ── Realtime subscriptions ────────────────────────────────────────────────

  useEffect(() => {
    if (!clinicId || !isLive) return;

    // Debounce to avoid rapid re-fetches on bulk changes
    const debouncedRefresh = () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = setTimeout(() => fetchAll(false), 800);
    };

    const channel = supabase
      .channel(`inventory-dashboard-${clinicId}-${Math.random().toString(36).slice(2)}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'inventory_items', filter: `clinic_id=eq.${clinicId}` },
        debouncedRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'stock_transactions', filter: `clinic_id=eq.${clinicId}` },
        debouncedRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'batch_tracking' },
        debouncedRefresh
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('[InventoryDashboard] Realtime connected');
        }
      });

    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      supabase.removeChannel(channel);
    };
  }, [clinicId, isLive, fetchAll]);

  // ── Computed data ─────────────────────────────────────────────────────────

  const kpis = useMemo(() => {
    const totalSKUs = items.length;
    const totalValue = items.reduce((sum, i) => sum + (i.current_stock || 0) * (i.purchase_price || 0), 0);
    const lowStockCount = items.filter(i => (i.current_stock || 0) <= (i.minimum_stock || i.reorder_level || 10)).length;
    const expiringCount = batches.length;
    return { totalSKUs, totalValue, lowStockCount, expiringCount };
  }, [items, batches]);

  const categoryData = useMemo(() => {
    const map = new Map<string, { qty: number; value: number }>();
    items.forEach(i => {
      const cat = (i.item_category || 'other').toLowerCase();
      const prev = map.get(cat) || { qty: 0, value: 0 };
      map.set(cat, {
        qty: prev.qty + (i.current_stock || 0),
        value: prev.value + (i.current_stock || 0) * (i.purchase_price || 0),
      });
    });
    return Array.from(map.entries())
      .filter(([_, d]) => d.value > 0 || d.qty > 0)
      .map(([name, d]) => ({
        name: name.charAt(0).toUpperCase() + name.slice(1).replace(/_/g, ' '),
        quantity: d.qty,
        value: Math.round(d.value),
        color: CATEGORY_COLORS[name] || '#6366f1',
      }))
      .sort((a, b) => b.value - a.value);
  }, [items]);

  const valueDistributionData = useMemo(() => {
    return categoryData.filter(c => c.value > 0);
  }, [categoryData]);

  const totalChartValue = useMemo(() => {
    return valueDistributionData.reduce((acc, c) => acc + c.value, 0);
  }, [valueDistributionData]);

  const lowStockItems = useMemo(() => {
    return items
      .filter(i => (i.current_stock || 0) <= (i.minimum_stock || i.reorder_level || 10))
      .sort((a, b) => (a.current_stock || 0) - (b.current_stock || 0))
      .slice(0, 10);
  }, [items]);

  // Register contextual actions into fixed hub header
  useEffect(() => {
    setActions(
      <div className="flex items-center gap-1.5 flex-wrap">
        <Button
          variant="outline"
          size="sm"
          className="h-8 px-2.5 text-xs"
          onClick={() => setIsLive(prev => !prev)}
          title={isLive ? 'Pause live updates' : 'Resume live updates'}
        >
          {isLive ? <Wifi className="h-3.5 w-3.5 mr-1 text-emerald-600" /> : <RefreshCcw className="h-3.5 w-3.5 mr-1" />}
          {isLive ? 'Live' : 'Paused'}
        </Button>
        <MasterBulkImportButton
          entity="inventory_batch"
          clinicId={clinicId}
          branchId={selectedBranchId}
          onComplete={fetchAll}
          label="Import Opening Stock"
        />
        <MasterBulkImportButton
          entity="auto_replenishment_rule"
          clinicId={clinicId}
          branchId={selectedBranchId}
          onComplete={fetchAll}
          label="Import Reorder Rules"
        />
        <Button size="sm" className="h-8 px-3 text-xs" onClick={() => setAdjustDialogOpen(true)}>
          <SlidersHorizontal className="h-3.5 w-3.5 mr-1.5" /> Adjust Stock
        </Button>
        <BranchSelect value={selectedBranchId} onChange={setSelectedBranchId} />
      </div>
    );
    return () => clearActions();
  }, [isLive, clinicId, selectedBranchId, fetchAll, setActions, clearActions, setSelectedBranchId]);

  // ── Render ────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}
        </div>
        <Skeleton className="h-72 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {loadError && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">
          <span role="alert">Inventory could not be refreshed.</span>
          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => fetchAll(true)}>Retry</Button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: 'Total SKUs',
            value: kpis.totalSKUs,
            sub: 'Active inventory items',
            icon: Package,
            iconClass: 'bg-slate-900 text-white border-slate-900',
            valueClass: 'text-slate-900',
          },
          {
            label: 'Total Value',
            value: `₹${kpis.totalValue.toLocaleString('en-IN')}`,
            sub: 'At cost price',
            icon: IndianRupee,
            iconClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
            valueClass: 'text-emerald-700',
          },
          {
            label: 'Low Stock Alerts',
            value: kpis.lowStockCount,
            sub: 'Below reorder level',
            icon: AlertTriangle,
            iconClass: 'bg-rose-50 text-rose-700 border-rose-200/80',
            valueClass: kpis.lowStockCount > 0 ? 'text-rose-700' : 'text-slate-900',
          },
          {
            label: 'Expiring Soon',
            value: kpis.expiringCount,
            sub: 'Within 30 days',
            icon: Clock,
            iconClass: 'bg-amber-50 text-amber-700 border-amber-200/80',
            valueClass: kpis.expiringCount > 0 ? 'text-amber-700' : 'text-slate-900',
          },
        ].map((card) => (
          <Card key={card.label} className="border-stone-200 rounded-xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
            <CardContent className="p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-wide text-stone-500">{card.label}</p>
                <p className={cn('text-xl font-bold tracking-tight mt-0.5 tabular-nums', card.valueClass)}>{card.value}</p>
                <p className="text-[11px] text-stone-500 mt-0.5">{card.sub}</p>
              </div>
              <div className={cn('w-9 h-9 rounded-lg border flex items-center justify-center shrink-0', card.iconClass)}>
                <card.icon className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <AnalyticsChart
          title="Stock by Category"
          description="Current quantity per category"
          data={categoryData}
          type="bar"
          dataKeys={[{ key: 'quantity', color: '#059669', name: 'Quantity' }]}
          xAxisKey="name"
          yAxisLabel="Units"
        />

        <Card className="border-stone-200 rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <PieChartIcon className="h-4 w-4 text-emerald-600" /> Value Distribution
              </CardTitle>
              {totalChartValue > 0 && (
                <Badge variant="outline" className="font-mono text-xs border-stone-200">
                  Total: ₹{totalChartValue.toLocaleString('en-IN')}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {valueDistributionData.length === 0 ? (
              <ReportEmptyState
                title="No inventory value recorded"
                description="Add cost prices or opening stock batches to see value distribution by category."
                height={230}
                showSampleCta={false}
              />
            ) : (
              <div className="space-y-4">
                <div className="relative h-[220px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={valueDistributionData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={85}
                        paddingAngle={3}
                        label={({ name, percent }) => {
                          if (percent < 0.08) return null;
                          return `${name} ${(percent * 100).toFixed(0)}%`;
                        }}
                        labelLine={false}
                      >
                        {valueDistributionData.map((entry, idx) => (
                          <Cell key={`cell-${idx}`} fill={entry.color} stroke="transparent" />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val: number, name: string) => {
                          const pct = totalChartValue > 0 ? ((val / totalChartValue) * 100).toFixed(1) : '0';
                          return [`₹${val.toLocaleString('en-IN')} (${pct}%)`, name];
                        }}
                        contentStyle={{
                          borderRadius: '8px',
                          border: '1px solid hsl(var(--border))',
                          backgroundColor: 'hsl(var(--background))',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                {/* Structured readable category breakdown */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t text-xs max-h-[160px] overflow-y-auto pr-1">
                  {valueDistributionData.map((item) => {
                    const pct = totalChartValue > 0 ? ((item.value / totalChartValue) * 100).toFixed(1) : '0';
                    return (
                      <div key={item.name} className="flex items-center justify-between p-1.5 rounded-md hover:bg-muted/40 transition-colors">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: item.color }} />
                          <span className="font-medium text-foreground truncate">{item.name}</span>
                        </div>
                        <div className="text-right flex-shrink-0 font-mono text-muted-foreground ml-2">
                          <span className="font-semibold text-foreground">₹{item.value.toLocaleString('en-IN')}</span>
                          <span className="ml-1 text-[11px]">({pct}%)</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Low Stock Alerts Table */}
      <Card className="card-elevated">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-scoring-poor" /> Low Stock Alerts</CardTitle>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setAdjustDialogOpen(true)}>
              <SlidersHorizontal className="h-4 w-4 mr-1" /> Adjust
            </Button>
            <Button variant="ghost" size="sm" onClick={() => navigate('/clinic-admin/inventory')}>
              View All <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {lowStockItems.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">All stock levels are healthy 🎉</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead className="text-right">Stock</TableHead>
                  <TableHead className="text-right">Reorder Lvl</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lowStockItems.map(item => {
                  const status = getStockStatus(item.current_stock || 0, item.minimum_stock || item.reorder_level || 10);
                  return (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.item_name}</TableCell>
                      <TableCell className="text-right">{item.current_stock ?? 0}</TableCell>
                      <TableCell className="text-right">{item.minimum_stock || item.reorder_level || 10}</TableCell>
                      <TableCell className="capitalize">{item.item_category || '—'}</TableCell>
                      <TableCell><Badge className={status.color}>{status.label}</Badge></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Expiring Items Table */}
      <Card className="card-elevated">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2"><Clock className="h-5 w-5 text-scoring-average" /> Expiring Within 30 Days</CardTitle>
          <Button variant="ghost" size="sm" onClick={() => navigate('/clinic-admin/inventory-expiry')}>
            View All <ArrowRight className="ml-1 h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent>
          {batches.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">No items expiring soon ✅</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead>Batch</TableHead>
                  <TableHead>Expiry</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {batches.slice(0, 10).map(b => (
                  <TableRow key={b.id}>
                    <TableCell className="font-medium">{b.item?.item_name || '—'}</TableCell>
                    <TableCell>{b.batch_number}</TableCell>
                    <TableCell>{format(new Date(b.expiry_date), 'dd MMM yyyy')}</TableCell>
                    <TableCell className="text-right">{b.quantity_available}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Recent Transactions Table */}
      <Card className="card-elevated">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2"><BarChart3 className="h-5 w-5" /> Recent Transactions</CardTitle>
          <Button variant="ghost" size="sm" onClick={() => navigate('/clinic-admin/stock-ledger')}>
            View All <ArrowRight className="ml-1 h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent>
          {transactions.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">No recent transactions</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead>Reference</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.map(tx => (
                  <TableRow key={tx.id}>
                    <TableCell>{format(new Date(tx.created_at), 'dd MMM, HH:mm')}</TableCell>
                    <TableCell className="font-medium">{tx.item?.item_name || '—'}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">{(tx.transaction_type || '').replace(/_/g, ' ')}</Badge>
                    </TableCell>
                    <TableCell className="text-right">{tx.quantity}</TableCell>
                    <TableCell className="text-muted-foreground text-xs">{tx.notes || '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Stock Adjustment Dialog */}
      {clinicId && user?.id && (
        <StockAdjustmentDialog
          open={adjustDialogOpen}
          onClose={() => setAdjustDialogOpen(false)}
          items={items}
          clinicId={clinicId}
          branchId={selectedBranchId}
          userId={user.id}
          onSuccess={() => fetchAll(false)}
        />
      )}
    </div>
  );
}
