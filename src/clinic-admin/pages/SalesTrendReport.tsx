import { FinanceKpiGrid, inr, pct } from "@/clinic-admin/components/reports/FinanceKpiGrid";
import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { format, subDays } from 'date-fns';
import { MetricCard } from '@/shared/components/metrics';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import { Activity } from 'lucide-react';
import { useDrillDown } from '../components/reports/DrillDownProvider';

export default function SalesTrendReport() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const drill = useDrillDown();
  const [period, setPeriod] = useState<'7' | '30' | '90'>('30');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (clinicId) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clinicId, selectedBranchId, period]);

  const load = async () => {
    setLoading(true);
    const days = parseInt(period, 10);
    const now = new Date();
    const fromCur = format(subDays(now, days - 1), 'yyyy-MM-dd');
    const fromPrev = format(subDays(now, 2 * days - 1), 'yyyy-MM-dd');
    const toPrev = format(subDays(now, days), 'yyyy-MM-dd');

    const buildQ = (from: string, to: string) => {
      let q = supabase.from('invoices')
        .select('invoice_date,total_amount')
        .eq('clinic_id', clinicId!)
        .gte('invoice_date', from)
        .lte('invoice_date', to)
        .neq('status', 'cancelled');
      if (selectedBranchId) q = q.eq('branch_id', selectedBranchId);
      return q;
    };

    const [cur, prev] = await Promise.all([
      buildQ(fromCur, format(now, 'yyyy-MM-dd')),
      buildQ(fromPrev, toPrev),
    ]);

    const bucket = (rows: any[]) => {
      const map = new Map<string, number>();
      (rows || []).forEach((r) => {
        const d = r.invoice_date as string;
        map.set(d, (map.get(d) || 0) + Number(r.total_amount || 0));
      });
      return map;
    };
    const c = bucket(cur.data || []);
    const p = bucket(prev.data || []);

    const out: any[] = [];
    for (let i = 0; i < days; i++) {
      const dateCur = format(subDays(now, days - 1 - i), 'yyyy-MM-dd');
      const datePrev = format(subDays(now, 2 * days - 1 - i), 'yyyy-MM-dd');
      out.push({
        label: format(subDays(now, days - 1 - i), 'dd MMM'),
        dateCur,
        current: c.get(dateCur) || 0,
        previous: p.get(datePrev) || 0,
      });
    }
    setData(out);
    setLoading(false);
  };

  const totals = useMemo(() => {
    const cur = data.reduce((s, r) => s + r.current, 0);
    const prev = data.reduce((s, r) => s + r.previous, 0);
    const change = prev > 0 ? ((cur - prev) / prev) * 100 : 0;
    return { cur, prev, change };
  }, [data]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="w-40">
            <Label>Period</Label>
            <Select value={period} onValueChange={(v) => setPeriod(v as any)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="7">Last 7 days</SelectItem>
                <SelectItem value="30">Last 30 days</SelectItem>
                <SelectItem value="90">Last 90 days</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
      </Card>
      <FinanceKpiGrid title="Period comparison" cols={3} items={[
        { label: 'Current period', value: inr(totals.cur) },
        { label: 'Previous period', value: inr(totals.prev) },
        { label: 'Change', value: `${totals.change >= 0 ? '+' : ''}${pct(totals.change)}`, hint: `${inr(totals.cur - totals.prev)} difference`, tone: totals.change >= 0 ? 'positive' : 'negative' },
      ]} />
      <Card>
        <CardHeader><CardTitle>Sales Trend</CardTitle></CardHeader>
        <CardContent>
          <div className="h-[360px]">
            {loading ? <div className="text-sm text-muted-foreground">Loading…</div> : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={data}
                  onClick={(e: any) => {
                    const pt = e?.activePayload?.[0]?.payload;
                    if (!pt?.dateCur || !clinicId) return;
                    drill.open({
                      kind: 'invoices',
                      title: `Invoices • ${pt.label}`,
                      subtitle: `₹${Number(pt.current).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`,
                      filters: { clinicId, branchId: selectedBranchId ?? null, date: pt.dateCur },
                    });
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="current" stroke="hsl(var(--primary))" name="Current" />
                  <Line type="monotone" dataKey="previous" stroke="hsl(var(--muted-foreground))" name="Previous" strokeDasharray="4 4" />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
