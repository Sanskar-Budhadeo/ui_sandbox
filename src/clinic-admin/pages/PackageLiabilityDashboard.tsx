import React, { useMemo } from 'react';
import { AnomalyBanner } from '@/clinic-admin/components/AnomalyBanner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Package as PackageIcon, AlertTriangle, TrendingDown, Wallet, LineChart as LineIcon } from 'lucide-react';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { usePackageLiability } from '@/clinic-admin/hooks/usePackageLiability';
import { KpiTile } from '@/clinic-admin/components/charts/KpiTile';
import { ParetoChart } from '@/clinic-admin/components/charts/ParetoChart';
import { TreemapChart } from '@/clinic-admin/components/charts/TreemapChart';
import { CompareToggle, useCompareSafe } from '@/clinic-admin/components/CompareToggle';
import { BudgetsSheet } from '@/clinic-admin/components/BudgetsSheet';
import { useExecutiveBudgets, indexBudgets } from '@/clinic-admin/hooks/useExecutiveBudgets';
import { useBranchFilter } from '@/clinic-admin/hooks/useBranchFilter';
import { format, parseISO, addDays } from 'date-fns';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend, ReferenceLine } from 'recharts';

const fmtINR = (n: number) => `₹${(n / 1000).toFixed(1)}k`;
const fmtINRLarge = (n: number) => `₹${(n / 100000).toFixed(2)} L`;

export default function PackageLiabilityDashboard() {
  const { clinicId } = useClinicAdminAuth();
  const { compareBranchId } = useCompareSafe();
  const { selectedBranchId } = useBranchFilter();
  const { data, isLoading } = usePackageLiability(clinicId || undefined);
  const { data: branchData } = usePackageLiability(clinicId || undefined, compareBranchId);
  const { data: budgetRows } = useExecutiveBudgets(clinicId || undefined, selectedBranchId);
  const budgets = indexBudgets(budgetRows);

  const recognitionPct = data?.totalSold ? ((data.totalRecognized / data.totalSold) * 100) : 0;

  // F2 — 90-day burn-down forecast
  const forecast = useMemo(() => {
    if (!data?.all?.length) return [] as { day: string; actual: number; expected: number }[];
    const today = new Date();
    const active = data.all.filter((p: any) => p.status === 'active' && p.remaining > 0);
    // current totals
    let actual = data.totalLiability;
    let expected = data.totalLiability;
    const dailyActualBurn = active.reduce((s: number, p: any) => s + (p.burnRate || 0) * (p.unit || 0), 0);
    const dailyExpectedBurn = active.reduce((s: number, p: any) => s + (p.expectedBurn || 0) * (p.unit || 0), 0);
    const out: { day: string; actual: number; expected: number }[] = [];
    for (let i = 0; i <= 90; i += 5) {
      const d = addDays(today, i);
      // Cap at 0 — liability cannot go negative
      out.push({
        day: format(d, 'dd MMM'),
        actual: Math.max(actual - dailyActualBurn * i, 0),
        expected: Math.max(expected - dailyExpectedBurn * i, 0),
      });
    }
    return out;
  }, [data]);

  const projectedBreakageD90 = forecast.length ? forecast[forecast.length - 1].actual - (forecast[forecast.length - 1].expected || 0) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="sr-only">
            <PackageIcon className="w-6 h-6 text-primary" /> Package Liability & Burn-down
          </h1>
          <p className="text-sm text-muted-foreground">Deferred revenue, breakage risk and category mix for prepaid packages.</p>
        </div>
        <div className="flex items-center gap-2">
          <CompareToggle />
          <BudgetsSheet clinicId={clinicId || undefined} branchId={selectedBranchId} />
        </div>
      </div>

      <AnomalyBanner />

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiTile label="Unearned Liability" value={fmtINRLarge(data?.totalLiability || 0)} tone="warn" hint="sessions still owed"
          rawValue={data?.totalLiability} branchValue={branchData?.totalLiability} budget={budgets.get('liability')} format={fmtINRLarge} />
        <KpiTile label="Recognized Revenue" value={fmtINRLarge(data?.totalRecognized || 0)} tone="good" hint={`${recognitionPct.toFixed(1)}% of sold`}
          rawValue={data?.totalRecognized} branchValue={branchData?.totalRecognized} budget={budgets.get('recognized')} format={fmtINRLarge} />
        <KpiTile label="Total Sold" value={fmtINRLarge(data?.totalSold || 0)} hint="lifetime package sales"
          rawValue={data?.totalSold} branchValue={branchData?.totalSold} format={fmtINRLarge} />
        <KpiTile label="Active Packages" value={String(data?.activeCount || 0)} hint="with sessions remaining"
          rawValue={data?.activeCount} branchValue={branchData?.activeCount} />
        <KpiTile label="Expiring ≤30d" value={String(data?.expiring30Count || 0)} tone={(data?.expiring30Count || 0) > 0 ? 'warn' : 'default'} hint={fmtINR(data?.expiring30Liability || 0)}
          rawValue={data?.expiring30Count} branchValue={branchData?.expiring30Count} />
        <KpiTile label="Breakage Risk" value={fmtINRLarge(data?.breakageRisk || 0)} tone="bad" hint="expired + ≤30d"
          rawValue={data?.breakageRisk} branchValue={branchData?.breakageRisk} budget={budgets.get('breakage')} format={fmtINRLarge} />
      </div>

      {/* F2 — Burn-down forecast */}
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <LineIcon className="w-4 h-4" /> 90-day Burn-down Forecast
          </CardTitle>
          <div className="flex items-center gap-2">
            {Math.abs(projectedBreakageD90) > 0 && (
              <Badge
                variant="outline"
                className={projectedBreakageD90 > 0 ? 'border-scoring-poor/50 text-scoring-poor' : 'border-scoring-good/50 text-scoring-good'}
              >
                Projected D+90 breakage gap: {fmtINRLarge(Math.abs(projectedBreakageD90))}
              </Badge>
            )}
            <Badge variant="secondary">Actual vs Expected</Badge>
          </div>
        </CardHeader>
        <CardContent>
          {forecast.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={forecast} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={fmtINR} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: number) => fmtINR(v)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <ReferenceLine y={0} stroke="hsl(var(--border))" />
                <Line
                  type="monotone"
                  dataKey="actual"
                  stroke="hsl(var(--scoring-poor, 0 84% 60%))"
                  strokeWidth={2}
                  name="Actual burn (current pace)"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="expected"
                  stroke="hsl(var(--scoring-good, 142 71% 45%))"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  name="Expected burn (validity schedule)"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm">
              {isLoading ? 'Loading…' : 'Not enough active packages to forecast.'}
            </div>
          )}
          <p className="text-[11px] text-muted-foreground mt-2">
            "Actual" projects liability decline using the current per-package burn rate. "Expected" uses the schedule implied by validity windows. A positive gap at D+90 signals likely breakage; a negative gap means burn is faster than expected (capacity pressure).
          </p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-base">Liability Concentration</CardTitle>
            <Badge variant="secondary">Pareto by category</Badge>
          </CardHeader>
          <CardContent>
            {data?.categoryRows?.length ? (
              <ParetoChart
                data={data.categoryRows.map((c) => ({ name: c.name, value: c.liability }))}
                valueFormatter={fmtINR}
              />
            ) : (
              <div className="h-[280px] flex items-center justify-center text-muted-foreground text-sm">
                {isLoading ? 'Loading…' : 'No packages found.'}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-base">Category Mix</CardTitle>
            <Badge variant="secondary">By liability</Badge>
          </CardHeader>
          <CardContent>
            {data?.categoryRows?.length ? (
              <TreemapChart
                data={data.categoryRows.map((c) => ({ name: c.name, size: c.liability }))}
                valueFormatter={fmtINR}
              />
            ) : (
              <div className="h-[280px] flex items-center justify-center text-muted-foreground text-sm">No data</div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><TrendingDown className="w-4 h-4" /> Expiry Waterfall</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row label="Expired (still has sessions)" value={fmtINR(data?.atRisk.filter((r: any) => (r.daysToExpiry ?? 0) < 0).reduce((s: number, r: any) => s + r.liability, 0) || 0)} tone="bad" />
            <Row label="Next 30 days" value={fmtINR(data?.expiring30Liability || 0)} tone="bad" />
            <Row label="31-60 days" value={fmtINR(data?.expiring60Liability || 0)} tone="warn" />
            <Row label="61-90 days" value={fmtINR(data?.expiring90Liability || 0)} tone="default" />
            <div className="pt-2 border-t flex justify-between font-medium">
              <span>Total at risk (≤30d + expired)</span>
              <span className="text-scoring-poor">{fmtINR(data?.breakageRisk || 0)}</span>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-scoring-poor" /> Top At-Risk Packages</CardTitle>
            <Badge variant="secondary">Expiring ≤60d, by liability</Badge>
          </CardHeader>
          <CardContent>
            {data?.atRisk?.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-muted-foreground border-b">
                      <th className="py-2 px-2">Package</th>
                      <th className="py-2 px-2 text-right">Used / Total</th>
                      <th className="py-2 px-2 text-right">Days left</th>
                      <th className="py-2 px-2 text-right">Liability</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.atRisk.map((p: any) => (
                      <tr key={p.id} className="border-b last:border-0">
                        <td className="py-2 px-2">
                          <div className="font-medium">{p.treatment_packages?.package_name || '—'}</div>
                          <div className="text-xs text-muted-foreground">expires {p.valid_until ? format(parseISO(p.valid_until), 'dd MMM yyyy') : '—'}</div>
                        </td>
                        <td className="py-2 px-2 text-right">{p.used} / {p.total_sessions}</td>
                        <td className={`py-2 px-2 text-right ${(p.daysToExpiry ?? 0) < 0 ? 'text-scoring-poor font-medium' : (p.daysToExpiry ?? 0) <= 30 ? 'text-scoring-average' : ''}`}>
                          {p.daysToExpiry === null ? '—' : p.daysToExpiry < 0 ? `${Math.abs(p.daysToExpiry)}d ago` : `${p.daysToExpiry}d`}
                        </td>
                        <td className="py-2 px-2 text-right font-medium">{fmtINR(p.liability)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-sm text-muted-foreground">No packages at risk.</div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Wallet className="w-4 h-4" /> Notes for Finance</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-1">
          <p>Recognised revenue = Σ (per-session price × sessions used). Unearned liability = Σ (per-session price × sessions remaining).</p>
          <p>"Breakage risk" surfaces unearned liability for expired or imminently expiring packages — typically recognised once the validity period closes per your accounting policy.</p>
        </CardContent>
      </Card>
    </div>
  );
}

const Row: React.FC<{ label: string; value: string; tone?: 'default' | 'good' | 'warn' | 'bad' }> = ({ label, value, tone = 'default' }) => {
  const t = tone === 'bad' ? 'text-scoring-poor' : tone === 'warn' ? 'text-scoring-average' : tone === 'good' ? 'text-scoring-good' : 'text-foreground';
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-medium ${t}`}>{value}</span>
    </div>
  );
};
