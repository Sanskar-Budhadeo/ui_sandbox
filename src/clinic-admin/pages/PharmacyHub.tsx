import React, { useMemo } from 'react';
import { fetchAllRows } from '@/lib/supabase/fetchAllRows';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { addDays, format } from 'date-fns';
import {
  Pill, Package, AlertTriangle, CalendarClock, ShoppingCart, Truck,
  ArrowLeftRight, ClipboardList, BarChart3, Loader2, ArrowRight, Boxes,
} from 'lucide-react';

/**
 * Pharmacy Hub — one clinic-level home for everything the pharmacy touches.
 *
 * The underlying screens (dispensing, stock, POs, GRN, batches, reports) already
 * exist but were scattered across the admin sidebar. This hub answers the four
 * questions a pharmacist actually opens the system with: what do I dispense now,
 * what am I about to run out of, what is about to expire, and what is on order.
 */

const EXPIRY_WINDOW_DAYS = 60;

interface LowStockRow {
  id: string;
  item_name: string;
  current_stock: number | null;
  reorder_level: number | null;
  minimum_stock: number | null;
  unit_of_measure: string | null;
}

interface ExpiringRow {
  id: string;
  batch_number: string | null;
  expiry_date: string | null;
  quantity_available: number | null;
  inventory_item: { item_name: string } | null;
}

const StatCard: React.FC<{
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon: React.ElementType;
  tone?: 'default' | 'warn' | 'danger';
  onClick?: () => void;
}> = ({ label, value, hint, icon: Icon, tone = 'default', onClick }) => {
  const toneClass =
    tone === 'danger'
      ? 'text-scoring-critical'
      : tone === 'warn'
      ? 'text-scoring-average'
      : 'text-primary';
  return (
    <Card
      className={onClick ? 'cursor-pointer transition-shadow hover:shadow-md' : undefined}
      onClick={onClick}
    >
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
            <p className="text-2xl font-semibold">{value}</p>
            {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
          </div>
          <Icon className={`h-5 w-5 ${toneClass}`} />
        </div>
      </CardContent>
    </Card>
  );
};

export default function PharmacyHub() {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const navigate = useNavigate();

  const todayStart = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  }, []);

  const { data: stock = [], isLoading: stockLoading } = useQuery({
    queryKey: ['pharmacy-hub-stock', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) throw new Error("Clinic context missing");
      const { data, error } = await fetchAllRows(supabase
        .from('inventory_items')
        .select('id, item_name, current_stock, reorder_level, minimum_stock, unit_of_measure')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('item_name').order('id'));
      if (error) throw error;
      return (data || []) as LowStockRow[];
    },
  });

  const { data: expiring = [], isLoading: expiryLoading } = useQuery({
    queryKey: ['pharmacy-hub-expiring', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) throw new Error("Clinic context missing");
      const { data, error } = await supabase
        .from('stock_batches')
        .select('id, batch_number, expiry_date, quantity_available, inventory_item:inventory_items!inner(item_name, clinic_id)')
        .eq('inventory_item.clinic_id', clinicId)
        .gt('quantity_available', 0)
        .lte('expiry_date', format(addDays(new Date(), EXPIRY_WINDOW_DAYS), 'yyyy-MM-dd'))
        .order('expiry_date')
        .limit(50);
      if (error) throw error;
      return (data || []) as unknown as ExpiringRow[];
    },
  });

  const { data: counts } = useQuery({
    queryKey: ['pharmacy-hub-counts', clinicId, todayStart],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) throw new Error("Clinic context missing");
      const [dispensedToday, openPOs, pendingRx] = await Promise.all([
        supabase
          .from('dispensing_records')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', clinicId)
          .gte('dispensed_at', todayStart),
        supabase
          .from('purchase_orders')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', clinicId)
          .in('status', ['draft', 'pending', 'approved', 'partially_received']),
        supabase
          .from('prescriptions')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', clinicId)
          .gte('created_at', todayStart),
      ]);
      return {
        dispensedToday: dispensedToday.count ?? 0,
        openPOs: openPOs.count ?? 0,
        pendingRx: pendingRx.count ?? 0,
      };
    },
  });

  const lowStock = useMemo(
    () =>
      stock
        .filter((i) => {
          const threshold = i.reorder_level ?? i.minimum_stock ?? 0;
          return threshold > 0 && (i.current_stock ?? 0) <= threshold;
        })
        .sort((a, b) => (a.current_stock ?? 0) - (b.current_stock ?? 0)),
    [stock]
  );
  const outOfStock = useMemo(() => stock.filter((i) => (i.current_stock ?? 0) <= 0), [stock]);

  const shortcuts = [
    { label: 'Dispensing queue', href: '/clinic-admin/dispensing', icon: Pill },
    { label: 'Stock & items', href: '/clinic-admin/inventory-hub', icon: Boxes },
    { label: 'Purchase orders', href: '/clinic-admin/purchase-orders', icon: ShoppingCart },
    { label: 'Goods received (GRN)', href: '/clinic-admin/grn', icon: Truck },
    { label: 'Requisitions', href: '/clinic-admin/purchase-requisitions', icon: ClipboardList },
    { label: 'Branch transfers', href: '/clinic-admin/inventory-transfers', icon: ArrowLeftRight },
    { label: 'Expiry report', href: '/clinic-admin/inventory-expiry', icon: CalendarClock },
    { label: 'Stock ledger', href: '/clinic-admin/stock-ledger', icon: BarChart3 },
    { label: 'Stockout alerts', href: '/clinic-admin/stockout-alerts', icon: AlertTriangle },
    { label: 'Stock adjustment', href: '/clinic-admin/stock-adjustment', icon: Package },
  ];

  const shortcutGroups = [
    {
      title: 'Dispensing',
      items: [
        { label: 'Dispensing queue', href: '/clinic-admin/dispensing', icon: Pill },
      ],
    },
    {
      title: 'Inventory',
      items: [
        { label: 'Stock & items', href: '/clinic-admin/inventory-hub', icon: Boxes },
        { label: 'Branch transfers', href: '/clinic-admin/inventory-transfers', icon: ArrowLeftRight },
        { label: 'Expiry report', href: '/clinic-admin/inventory-expiry', icon: CalendarClock },
        { label: 'Stock ledger', href: '/clinic-admin/stock-ledger', icon: BarChart3 },
        { label: 'Stockout alerts', href: '/clinic-admin/stockout-alerts', icon: AlertTriangle },
        { label: 'Stock adjustment', href: '/clinic-admin/stock-adjustment', icon: Package },
      ],
    },
    {
      title: 'Purchasing',
      items: [
        { label: 'Purchase orders', href: '/clinic-admin/purchase-orders', icon: ShoppingCart },
        { label: 'Goods received (GRN)', href: '/clinic-admin/grn', icon: Truck },
        { label: 'Requisitions', href: '/clinic-admin/purchase-requisitions', icon: ClipboardList },
      ],
    },
  ];

  return (
    <div className="min-h-full bg-white space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-950">Pharmacy</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Dispensing, stock health, purchasing and batch expiry in one place.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => navigate('/clinic-admin/dispensing')}
          className="h-9 px-4 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 hover:shadow-sm transition-all duration-150 text-xs sm:text-sm font-medium shrink-0"
        >
          Open dispensing queue <ArrowRight className="h-4 w-4 ml-1.5" />
        </Button>
      </div>

      {/* Compact Inventory Health Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
        <button
          type="button"
          onClick={() => navigate('/clinic-admin/dispensing')}
          className="px-4 py-3 flex items-start gap-3 text-left hover:bg-[#FAF8F4]/70 transition-colors"
        >
          <div className="h-9 w-9 rounded-lg bg-[#FAF8F4] border border-neutral-200 flex items-center justify-center shrink-0">
            <Pill className="h-4 w-4 text-neutral-800" />
          </div>
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">Dispensed Today</div>
            <div className="text-lg font-bold text-neutral-950 leading-none mt-1 tabular-nums">{counts?.dispensedToday ?? '—'}</div>
            <div className="text-[11px] text-neutral-500 mt-1">{counts?.pendingRx ?? 0} prescriptions written today</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/clinic-admin/stockout-alerts')}
          className="px-4 py-3 flex items-start gap-3 text-left hover:bg-[#FAF8F4]/70 transition-colors"
        >
          <div className={`h-9 w-9 rounded-lg border flex items-center justify-center shrink-0 ${lowStock.length ? 'bg-amber-50 border-amber-200/80' : 'bg-[#FAF8F4] border-neutral-200'}`}>
            <AlertTriangle className={`h-4 w-4 ${lowStock.length ? 'text-amber-700' : 'text-neutral-700'}`} />
          </div>
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">Low Stock Items</div>
            <div className="text-lg font-bold text-neutral-950 leading-none mt-1 tabular-nums">{stockLoading ? '—' : lowStock.length}</div>
            <div className="text-[11px] text-neutral-500 mt-1">At or below reorder level</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/clinic-admin/inventory-hub')}
          className="px-4 py-3 flex items-start gap-3 text-left hover:bg-[#FAF8F4]/70 transition-colors"
        >
          <div className={`h-9 w-9 rounded-lg border flex items-center justify-center shrink-0 ${outOfStock.length ? 'bg-red-50 border-red-200/80' : 'bg-[#FAF8F4] border-neutral-200'}`}>
            <Package className={`h-4 w-4 ${outOfStock.length ? 'text-red-700' : 'text-neutral-700'}`} />
          </div>
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">Out of Stock</div>
            <div className="text-lg font-bold text-neutral-950 leading-none mt-1 tabular-nums">{stockLoading ? '—' : outOfStock.length}</div>
            <div className="text-[11px] text-neutral-500 mt-1">Active items with zero stock</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/clinic-admin/inventory-expiry')}
          className="px-4 py-3 flex items-start gap-3 text-left hover:bg-[#FAF8F4]/70 transition-colors"
        >
          <div className={`h-9 w-9 rounded-lg border flex items-center justify-center shrink-0 ${expiring.length ? 'bg-amber-50 border-amber-200/80' : 'bg-[#FAF8F4] border-neutral-200'}`}>
            <CalendarClock className={`h-4 w-4 ${expiring.length ? 'text-amber-700' : 'text-neutral-700'}`} />
          </div>
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">Expiring in {EXPIRY_WINDOW_DAYS} Days</div>
            <div className="text-lg font-bold text-neutral-950 leading-none mt-1 tabular-nums">{expiryLoading ? '—' : expiring.length}</div>
            <div className="text-[11px] text-neutral-500 mt-1">Batches still holding stock</div>
          </div>
        </button>
      </div>

      {/* Work Queues: Reorder Now + Batches Expiring Soon */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
          <CardHeader className="px-4 py-3 border-b border-neutral-100 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-semibold text-neutral-950">Reorder now</CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/clinic-admin/purchase-orders')}
              className="h-7 px-2.5 rounded-md border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 text-xs"
            >
              Raise PO
            </Button>
          </CardHeader>
          <CardContent className="p-4">
            {stockLoading ? (
              <div className="flex items-center justify-center py-6 text-xs text-neutral-500">
                <Loader2 className="h-4 w-4 animate-spin mr-2" /> Loading stock…
              </div>
            ) : lowStock.length === 0 ? (
              <div className="rounded-lg border border-dashed border-neutral-200 bg-[#FAF8F4]/60 px-4 py-5 text-center text-xs text-neutral-500">
                Every active item is above its reorder level.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead className="text-right">In stock</TableHead>
                    <TableHead className="text-right">Reorder at</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lowStock.slice(0, 8).map((i) => (
                    <TableRow key={i.id}>
                      <TableCell className="font-medium">{i.item_name}</TableCell>
                      <TableCell className="text-right">
                        <Badge variant={(i.current_stock ?? 0) <= 0 ? 'destructive' : 'outline'}>
                          {i.current_stock ?? 0} {i.unit_of_measure || ''}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {i.reorder_level ?? i.minimum_stock ?? '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
          <CardHeader className="px-4 py-3 border-b border-neutral-100 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-semibold text-neutral-950">Batches expiring soon</CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/clinic-admin/inventory-expiry')}
              className="h-7 px-2.5 rounded-md border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 text-xs"
            >
              Full report
            </Button>
          </CardHeader>
          <CardContent className="p-4">
            {expiryLoading ? (
              <div className="flex items-center justify-center py-6 text-xs text-neutral-500">
                <Loader2 className="h-4 w-4 animate-spin mr-2" /> Loading batches…
              </div>
            ) : expiring.length === 0 ? (
              <div className="rounded-lg border border-dashed border-neutral-200 bg-[#FAF8F4]/60 px-4 py-5 text-center text-xs text-neutral-500">
                No batches expiring in the next {EXPIRY_WINDOW_DAYS} days.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead>Batch</TableHead>
                    <TableHead className="text-right">Expiry</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {expiring.slice(0, 8).map((b) => {
                    const expired = b.expiry_date ? new Date(b.expiry_date) < new Date() : false;
                    return (
                      <TableRow key={b.id}>
                        <TableCell className="font-medium">
                          {b.inventory_item?.item_name || 'Unknown item'}
                          <span className="block text-xs text-muted-foreground">
                            {b.quantity_available ?? 0} in hand
                          </span>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{b.batch_number || '—'}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant={expired ? 'destructive' : 'outline'}>
                            {b.expiry_date ? format(new Date(b.expiry_date), 'd MMM yyyy') : '—'}
                          </Badge>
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

      {/* Grouped Pharmacy Workspace */}
      <Card className="rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
        <CardHeader className="px-4 py-3 border-b border-neutral-100 flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-sm font-semibold text-neutral-950">Pharmacy workspace</CardTitle>
          <Badge variant="outline" className="bg-[#FAF8F4] text-neutral-700 border-neutral-200 text-xs font-medium">
            {counts?.openPOs ?? 0} open purchase orders
          </Badge>
        </CardHeader>
        <CardContent className="p-4 grid gap-4 md:grid-cols-12">
          {shortcutGroups.map((group) => (
            <div
              key={group.title}
              className={group.title === 'Inventory' ? 'md:col-span-6 space-y-2' : 'md:col-span-3 space-y-2'}
            >
              <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                {group.title}
              </div>
              <div className={`grid gap-2 ${group.title === 'Inventory' ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
                {group.items.map(({ label, href, icon: Icon }) => (
                  <button
                    key={href}
                    type="button"
                    onClick={() => navigate(href)}
                    className="flex items-center gap-2.5 rounded-lg border border-neutral-200 bg-[#FAF8F4]/50 px-3 py-2.5 text-left text-xs font-medium text-neutral-800 transition-all duration-150 hover:bg-neutral-950 hover:text-white hover:border-neutral-950"
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
