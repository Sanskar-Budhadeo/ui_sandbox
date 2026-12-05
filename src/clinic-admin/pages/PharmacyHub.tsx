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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="sr-only">
            <Pill className="h-6 w-6 text-primary" /> Pharmacy
          </h1>
          <p className="text-sm text-muted-foreground">
            Dispensing, stock health, purchasing and batch expiry in one place.
          </p>
        </div>
        <Button onClick={() => navigate('/clinic-admin/dispensing')}>
          Open dispensing queue <ArrowRight className="h-4 w-4 ml-2" />
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Dispensed today"
          value={counts?.dispensedToday ?? '—'}
          hint={`${counts?.pendingRx ?? 0} prescriptions written today`}
          icon={Pill}
          onClick={() => navigate('/clinic-admin/dispensing')}
        />
        <StatCard
          label="Low stock items"
          value={stockLoading ? '—' : lowStock.length}
          hint="At or below reorder level"
          icon={AlertTriangle}
          tone={lowStock.length ? 'warn' : 'default'}
          onClick={() => navigate('/clinic-admin/stockout-alerts')}
        />
        <StatCard
          label="Out of stock"
          value={stockLoading ? '—' : outOfStock.length}
          hint="Active items with zero stock"
          icon={Package}
          tone={outOfStock.length ? 'danger' : 'default'}
          onClick={() => navigate('/clinic-admin/inventory-hub')}
        />
        <StatCard
          label={`Expiring in ${EXPIRY_WINDOW_DAYS} days`}
          value={expiryLoading ? '—' : expiring.length}
          hint="Batches still holding stock"
          icon={CalendarClock}
          tone={expiring.length ? 'warn' : 'default'}
          onClick={() => navigate('/clinic-admin/inventory-expiry')}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Reorder now</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('/clinic-admin/purchase-orders')}>
              Raise PO
            </Button>
          </CardHeader>
          <CardContent>
            {stockLoading ? (
              <div className="flex items-center justify-center py-10 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin mr-2" /> Loading stock…
              </div>
            ) : lowStock.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                Every active item is above its reorder level.
              </p>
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

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Batches expiring soon</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('/clinic-admin/inventory-expiry')}>
              Full report
            </Button>
          </CardHeader>
          <CardContent>
            {expiryLoading ? (
              <div className="flex items-center justify-center py-10 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin mr-2" /> Loading batches…
              </div>
            ) : expiring.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                No batches expiring in the next {EXPIRY_WINDOW_DAYS} days.
              </p>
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

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Pharmacy workspace</CardTitle>
          <Badge variant="outline">{counts?.openPOs ?? 0} open purchase orders</Badge>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {shortcuts.map(({ label, href, icon: Icon }) => (
            <button
              key={href}
              onClick={() => navigate(href)}
              className="flex items-center gap-2 rounded-lg border border-border p-3 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <Icon className="h-4 w-4 text-primary shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
