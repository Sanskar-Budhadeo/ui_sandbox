import { fetchAllRows, fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';
import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tag, TrendingDown, TrendingUp, Receipt } from 'lucide-react';
import { format } from 'date-fns';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';

const inr = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);

const CouponROIDashboard: React.FC = () => {
  const { clinicId } = useClinicAdminAuth();

  const { data: coupons = [] } = useQuery({
    queryKey: ['coupons', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('coupons')
        .select('*')
        .eq('clinic_id', clinicId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const { data: promoCodes = [] } = useQuery({
    queryKey: ['promo-codes', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('promo_codes')
        .select('*')
        .eq('clinic_id', clinicId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const { data: couponInvoices = [] } = useQuery({
    queryKey: ['coupon-invoices', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await fetchAllRows(supabase
        .from('invoices')
        .select('id, coupon_id, promo_code_id, total_amount, coupon_discount_amount, discount_amount, status, created_at')
        .eq('clinic_id', clinicId!)
        .or('coupon_id.not.is.null,promo_code_id.not.is.null')
        );
      if (error) throw error;
      return data || [];
    },
  });

  const aggregates = useMemo(() => {
    const byCoupon: Record<string, { uses: number; discount: number; revenue: number }> = {};
    const byPromo: Record<string, { uses: number; discount: number; revenue: number }> = {};
    let totalDiscount = 0;
    let totalRevenue = 0;
    let totalUses = 0;

    couponInvoices.forEach((inv: any) => {
      const disc = Number(inv.coupon_discount_amount || inv.discount_amount || 0);
      const rev = Number(inv.total_amount || 0);
      totalDiscount += disc;
      totalRevenue += rev;
      totalUses += 1;
      if (inv.coupon_id) {
        byCoupon[inv.coupon_id] ||= { uses: 0, discount: 0, revenue: 0 };
        byCoupon[inv.coupon_id].uses += 1;
        byCoupon[inv.coupon_id].discount += disc;
        byCoupon[inv.coupon_id].revenue += rev;
      }
      if (inv.promo_code_id) {
        byPromo[inv.promo_code_id] ||= { uses: 0, discount: 0, revenue: 0 };
        byPromo[inv.promo_code_id].uses += 1;
        byPromo[inv.promo_code_id].discount += disc;
        byPromo[inv.promo_code_id].revenue += rev;
      }
    });
    const roi = totalDiscount > 0 ? Math.round((totalRevenue / totalDiscount) * 100) / 100 : 0;
    return { byCoupon, byPromo, totalDiscount, totalRevenue, totalUses, roi };
  }, [couponInvoices]);

  const couponRows = useMemo(
    () =>
      coupons.map((c: any) => ({
        ...c,
        ...(aggregates.byCoupon[c.id] || { uses: 0, discount: 0, revenue: 0 }),
      })),
    [coupons, aggregates],
  );

  const promoRows = useMemo(
    () =>
      promoCodes.map((p: any) => ({
        ...p,
        ...(aggregates.byPromo[p.id] || { uses: 0, discount: 0, revenue: 0 }),
      })),
    [promoCodes, aggregates],
  );

  const isExpired = (validUntil: string | null) => validUntil && new Date(validUntil) < new Date();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="sr-only">Coupon &amp; Promo ROI</h1>
        <p className="text-muted-foreground">Discount cost, attributable revenue, and per-code performance.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Redemptions</CardTitle>
            <Receipt className="h-4 w-4 text-category-cosmetic" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{aggregates.totalUses}</div>
            <p className="text-xs text-muted-foreground">Invoices using a code</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Discount Given</CardTitle>
            <TrendingDown className="h-4 w-4 text-scoring-poor" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{inr(aggregates.totalDiscount)}</div>
            <p className="text-xs text-muted-foreground">Marketing cost</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Attributable Revenue</CardTitle>
            <TrendingUp className="h-4 w-4 text-scoring-excellent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{inr(aggregates.totalRevenue)}</div>
            <p className="text-xs text-muted-foreground">Invoice value where code applied</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">ROI Multiple</CardTitle>
            <Tag className="h-4 w-4 text-category-medicine" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{aggregates.roi}x</div>
            <p className="text-xs text-muted-foreground">Revenue per ₹1 discount</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Coupons</CardTitle>
        </CardHeader>
        <CardContent>
          {couponRows.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">No coupons created yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Uses</TableHead>
                  <TableHead className="text-right">Limit</TableHead>
                  <TableHead className="text-right">Discount Cost</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead className="text-right">ROI</TableHead>
                  <TableHead>Valid Until</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {couponRows.map((c: any) => {
                  const roi = c.discount > 0 ? (c.revenue / c.discount).toFixed(2) : '—';
                  const expired = isExpired(c.valid_until);
                  return (
                    <TableRow key={c.id}>
                      <TableCell className="font-mono text-xs">{c.code}</TableCell>
                      <TableCell className="text-xs capitalize">
                        {c.discount_type} · {c.discount_type === 'percent' ? `${c.discount_value}%` : inr(Number(c.discount_value))}
                      </TableCell>
                      <TableCell className="text-right">{c.uses}</TableCell>
                      <TableCell className="text-right text-muted-foreground">{c.usage_limit ?? '∞'}</TableCell>
                      <TableCell className="text-right">{inr(c.discount)}</TableCell>
                      <TableCell className="text-right">{inr(c.revenue)}</TableCell>
                      <TableCell className="text-right font-medium">{roi === '—' ? '—' : `${roi}x`}</TableCell>
                      <TableCell className="text-xs">{c.valid_until ? format(new Date(c.valid_until), 'dd MMM yyyy') : '—'}</TableCell>
                      <TableCell>
                        <Badge variant={!c.is_active ? 'outline' : expired ? 'destructive' : 'default'}>
                          {!c.is_active ? 'inactive' : expired ? 'expired' : 'active'}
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

      <Card>
        <CardHeader>
          <CardTitle>Promo Codes</CardTitle>
        </CardHeader>
        <CardContent>
          {promoRows.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">No promo codes created yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Uses</TableHead>
                  <TableHead className="text-right">Limit</TableHead>
                  <TableHead className="text-right">Discount Cost</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead className="text-right">ROI</TableHead>
                  <TableHead>Valid Until</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {promoRows.map((p: any) => {
                  const roi = p.discount > 0 ? (p.revenue / p.discount).toFixed(2) : '—';
                  const expired = isExpired(p.valid_until);
                  return (
                    <TableRow key={p.id}>
                      <TableCell className="font-mono text-xs">{p.code}</TableCell>
                      <TableCell className="text-xs capitalize">
                        {p.discount_type} · {p.discount_type === 'percent' ? `${p.discount_value}%` : inr(Number(p.discount_value))}
                      </TableCell>
                      <TableCell className="text-right">{p.uses}</TableCell>
                      <TableCell className="text-right text-muted-foreground">{p.usage_limit ?? '∞'}</TableCell>
                      <TableCell className="text-right">{inr(p.discount)}</TableCell>
                      <TableCell className="text-right">{inr(p.revenue)}</TableCell>
                      <TableCell className="text-right font-medium">{roi === '—' ? '—' : `${roi}x`}</TableCell>
                      <TableCell className="text-xs">{p.valid_until ? format(new Date(p.valid_until), 'dd MMM yyyy') : '—'}</TableCell>
                      <TableCell>
                        <Badge variant={!p.is_active ? 'outline' : expired ? 'destructive' : 'default'}>
                          {!p.is_active ? 'inactive' : expired ? 'expired' : 'active'}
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
  );
};

export default CouponROIDashboard;
