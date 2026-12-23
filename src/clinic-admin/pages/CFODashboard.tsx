import React, { useState, useMemo } from 'react';
import { AnomalyBanner } from '@/clinic-admin/components/AnomalyBanner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Wallet, AlertTriangle, ShieldCheck } from 'lucide-react';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { useBranchFilter } from '@/clinic-admin/hooks/useBranchFilter';
import { BranchSelect } from '@/clinic-admin/components/BranchSelect';
import { useExecutiveData, ExecRange } from '@/clinic-admin/hooks/useExecutiveData';
import { KpiTile } from '@/clinic-admin/components/charts/KpiTile';
import { WaterfallChart } from '@/clinic-admin/components/charts/WaterfallChart';
import { ParetoChart } from '@/clinic-admin/components/charts/ParetoChart';
import { CompareToggle, useCompareSafe } from '@/clinic-admin/components/CompareToggle';
import { BudgetsSheet } from '@/clinic-admin/components/BudgetsSheet';
import { useExecutiveBudgets, indexBudgets } from '@/clinic-admin/hooks/useExecutiveBudgets';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  readReportsSamplePreview,
  REPORTS_SAMPLE_PREVIEW_EVENT,
} from '@/clinic-admin/components/reports/ModernReportsHubView';

const fmtINR = (n: number) => `₹${(n / 100000).toFixed(2)} L`;
const fmtPct = (n: number) => `${n.toFixed(1)}%`;

export default function CFODashboard() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId, setSelectedBranchId } = useBranchFilter();
  const [range, setRange] = useState<ExecRange>('mtd');
  const { data } = useExecutiveData(clinicId || undefined, selectedBranchId || undefined, range);
  const { compareBranchId } = useCompareSafe();
  const { data: branchCompareData } = useExecutiveData(
    clinicId || undefined,
    compareBranchId || undefined,
    range,
  );
  const { data: budgetRows } = useExecutiveBudgets(clinicId || undefined, selectedBranchId, new Date());
  const budgets = indexBudgets(budgetRows);

  const [samplePreview, setSamplePreview] = useState(readReportsSamplePreview);
  React.useEffect(() => {
    const onSync = () => setSamplePreview(readReportsSamplePreview());
    window.addEventListener(REPORTS_SAMPLE_PREVIEW_EVENT, onSync);
    return () => window.removeEventListener(REPORTS_SAMPLE_PREVIEW_EVENT, onSync);
  }, []);

  // AR aging buckets from open invoices
  const { data: aging } = useQuery({
    queryKey: ['cfo-aging', clinicId, selectedBranchId, samplePreview],
    enabled: !!clinicId || samplePreview,
    queryFn: async () => {
      if (samplePreview) {
        return [
          { name: '0-30', value: 128000 },
          { name: '31-60', value: 64000 },
          { name: '61-90', value: 27000 },
          { name: '90+', value: 13000 },
        ];
      }
      let q = supabase
        .from('invoices')
        .select('balance_amount, invoice_date, payment_status')
        .eq('clinic_id', clinicId!)
        .gt('balance_amount', 0)
        .not('payment_status', 'in', '(cancelled,refunded,void)');
      if (selectedBranchId) q = q.eq('branch_id', selectedBranchId);
      const { data } = await q;
      const today = new Date();
      const buckets = { '0-30': 0, '31-60': 0, '61-90': 0, '90+': 0 };
      (data || []).forEach((r: any) => {
        const d = new Date(r.invoice_date);
        const days = Math.floor((+today - +d) / 86400000);
        const amt = Number(r.balance_amount || 0);
        if (days <= 30) buckets['0-30'] += amt;
        else if (days <= 60) buckets['31-60'] += amt;
        else if (days <= 90) buckets['61-90'] += amt;
        else buckets['90+'] += amt;
      });
      return Object.entries(buckets).map(([name, value]) => ({ name, value }));
    },
  });

  // P&L proxy: Revenue → Discounts → Tax → Outstanding → Net Realized
  const plData = useMemo(() => {
    if (!data) return [];
    const gross = data.revenue;
    const netSales = gross - data.tax;
    return [
      { name: 'Gross Billed', value: gross },
      { name: 'Discounts', value: -data.discounts },
      { name: 'Tax (GST)', value: -data.tax },
      { name: 'Outstanding', value: -data.outstanding },
      { name: 'Cash Realized', value: data.collected, isTotal: true },
    ];
  }, [data]);

  const totalAR = (aging || []).reduce((s, r) => s + r.value, 0);
  const dso = data && data.revenue ? Math.round((totalAR / data.revenue) * 30) : 0;
  const collectionRate = data?.revenue ? Math.round(((data.collected || 0) / data.revenue) * 100) : 0;
  const discountLeak = data?.revenue ? ((data.discounts || 0) / data.revenue) * 100 : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="sr-only">
            <Wallet className="w-6 h-6 text-primary" />
            CFO Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">Cash, margins, receivables and compliance at a glance.</p>
        </div>
        <div className="flex gap-2 flex-wrap items-center">
          <CompareToggle />
          <BudgetsSheet clinicId={clinicId || undefined} branchId={selectedBranchId} />
          <BranchSelect value={selectedBranchId} onChange={setSelectedBranchId} />
          <Select value={range} onValueChange={(v) => setRange(v as ExecRange)}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="mtd">Month to date</SelectItem>
              <SelectItem value="30d">Last 30 days</SelectItem>
              <SelectItem value="90d">Last 90 days</SelectItem>
              <SelectItem value="qtd">Quarter to date</SelectItem>
              <SelectItem value="ytd">Year to date</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <AnomalyBanner metrics={['daily_revenue', 'ar_outstanding']} />

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiTile label="Gross Revenue" value={fmtINR(data?.revenue || 0)} delta={data?.revenueDelta}
          rawValue={data?.revenue} budget={budgets.get('revenue')} branchValue={branchCompareData?.revenue} format={fmtINR} />
        <KpiTile label="Cash Collected" value={fmtINR(data?.collected || 0)} hint={`${collectionRate}% collection`} tone={collectionRate < 70 ? 'warn' : 'good'}
          rawValue={data?.collected} budget={budgets.get('collected')} branchValue={branchCompareData?.collected} format={fmtINR} />
        <KpiTile label="Outstanding AR" value={fmtINR(data?.outstanding || 0)} tone={(data?.outstanding || 0) > (data?.revenue || 0) * 0.25 ? 'bad' : 'default'}
          rawValue={data?.outstanding} branchValue={branchCompareData?.outstanding} format={fmtINR} />
        <KpiTile label="DSO (proxy)" value={`${dso} d`} hint="Days Sales Outstanding" tone={dso > 45 ? 'warn' : 'good'} />
        <KpiTile label="Tax (GST)" value={fmtINR(data?.tax || 0)} hint="liability"
          rawValue={data?.tax} budget={budgets.get('tax')} branchValue={branchCompareData?.tax} format={fmtINR} />
        <KpiTile label="Discount leakage" value={`${discountLeak.toFixed(1)}%`} tone={discountLeak > 10 ? 'warn' : 'default'} hint="of gross" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-base">Cash Realization (P&L Waterfall)</CardTitle>
            <Badge variant="secondary">Gross → Cash</Badge>
          </CardHeader>
          <CardContent>
            {plData.length ? <WaterfallChart data={plData} valueFormatter={fmtINR} /> : <div className="h-[280px]" />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">AR Aging</CardTitle></CardHeader>
          <CardContent>
            {aging?.length ? (
              <div className="space-y-2">
                {aging.map((b) => {
                  const pct = totalAR ? (b.value / totalAR) * 100 : 0;
                  const tone = b.name === '90+' ? 'bg-scoring-poor' : b.name === '61-90' ? 'bg-scoring-average' : 'bg-primary';
                  return (
                    <div key={b.name}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium">{b.name} days</span>
                        <span className="text-muted-foreground">{fmtINR(b.value)} · {pct.toFixed(0)}%</span>
                      </div>
                      <div className="h-2 bg-muted rounded overflow-hidden">
                        <div className={`h-full ${tone}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
                <div className="pt-2 border-t text-xs text-muted-foreground">Total AR: <span className="font-medium text-foreground">{fmtINR(totalAR)}</span></div>
              </div>
            ) : (
              <div className="h-[200px] flex items-center justify-center text-sm text-muted-foreground">No outstanding invoices</div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Revenue concentration (Pareto by Branch)</CardTitle></CardHeader>
          <CardContent>
            {data?.revByBranch?.length ? <ParetoChart data={data.revByBranch} valueFormatter={fmtINR} /> : <div className="h-[280px]" />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><ShieldCheck className="w-4 h-4" /> Compliance strip</CardTitle></CardHeader>
          <CardContent className="text-sm space-y-3">
            <Row label="GST liability for period" value={fmtINR(data?.tax || 0)} />
            <Row label="Net sales (ex-tax)" value={fmtINR((data?.revenue || 0) - (data?.tax || 0))} />
            <Row label="Refunds & voids" value="See Billing Hub" muted />
            <Row label="Period lock status" value="Open" badge="info" />
            <div className="pt-2 border-t text-xs text-muted-foreground flex items-start gap-2">
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 text-scoring-average flex-shrink-0" />
              <span>Discount leakage above 10% should trigger an approver-mix review. Current: <span className="text-foreground font-medium">{discountLeak.toFixed(1)}%</span>.</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

const Row: React.FC<{ label: string; value: string; muted?: boolean; badge?: 'info' | 'warn' }> = ({ label, value, muted, badge }) => (
  <div className="flex items-center justify-between">
    <span className="text-muted-foreground">{label}</span>
    <span className={`${muted ? 'text-muted-foreground' : 'font-medium'} inline-flex items-center gap-2`}>
      {value}
      {badge === 'info' && <Badge variant="secondary" className="text-[10px]">live</Badge>}
    </span>
  </div>
);
