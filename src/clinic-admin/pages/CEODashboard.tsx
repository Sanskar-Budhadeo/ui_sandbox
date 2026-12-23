import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sparkles, TrendingUp, TrendingDown, ArrowRight } from 'lucide-react';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { useBranchFilter } from '@/clinic-admin/hooks/useBranchFilter';
import { BranchSelect } from '@/clinic-admin/components/BranchSelect';
import { useExecutiveData, ExecRange } from '@/clinic-admin/hooks/useExecutiveData';
import { KpiTile } from '@/clinic-admin/components/charts/KpiTile';
import { WaterfallChart } from '@/clinic-admin/components/charts/WaterfallChart';
import { TreemapChart } from '@/clinic-admin/components/charts/TreemapChart';
import { ReportEmptyState } from '@/clinic-admin/components/reports/ReportEmptyState';
import { CompareToggle, useCompareSafe } from '@/clinic-admin/components/CompareToggle';
import { BudgetsSheet } from '@/clinic-admin/components/BudgetsSheet';
import { useExecutiveBudgets, indexBudgets } from '@/clinic-admin/hooks/useExecutiveBudgets';
import { AnomalyBanner } from '@/clinic-admin/components/AnomalyBanner';
import { Link } from 'react-router-dom';

const fmtINR = (n: number) => `₹${(n / 100000).toFixed(2)} L`;
const fmtNum = (n: number) => new Intl.NumberFormat('en-IN').format(n);

export default function CEODashboard() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId, setSelectedBranchId } = useBranchFilter();
  const [range, setRange] = useState<ExecRange>('mtd');
  const { data, isLoading } = useExecutiveData(clinicId || undefined, selectedBranchId || undefined, range);
  const { compareBranchId } = useCompareSafe();
  const { data: branchCompareData } = useExecutiveData(
    clinicId || undefined,
    compareBranchId || undefined,
    range,
  );
  const { data: budgetRows } = useExecutiveBudgets(clinicId || undefined, selectedBranchId, new Date());
  const budgets = indexBudgets(budgetRows);

  const top = data?.revByBranch?.sort((a, b) => b.value - a.value) || [];
  const waterfall = top.length
    ? [...top.map((r) => ({ name: r.name, value: r.value })), { name: 'Total', value: data!.revenue, isTotal: true }]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="sr-only">
            <Sparkles className="w-6 h-6 text-primary" />
            CEO Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">One screen for the state of the business.</p>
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

      <AnomalyBanner />

      {/* Hero KPI row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5">
        <KpiTile label="Revenue" value={fmtINR(data?.revenue || 0)} delta={data?.revenueDelta} spark={data?.spark} tone="good"
          rawValue={data?.revenue} budget={budgets.get('revenue')} branchValue={branchCompareData?.revenue} format={fmtINR} />
        <KpiTile label="Collected" value={fmtINR(data?.collected || 0)} hint={`${data?.revenue ? Math.round(((data.collected || 0) / data.revenue) * 100) : 0}% of billed`}
          rawValue={data?.collected} budget={budgets.get('collected')} branchValue={branchCompareData?.collected} format={fmtINR} />
        <KpiTile label="Outstanding" value={fmtINR(data?.outstanding || 0)} tone={data && data.outstanding > data.revenue * 0.2 ? 'warn' : 'default'} hint="Receivable"
          rawValue={data?.outstanding} branchValue={branchCompareData?.outstanding} format={fmtINR} />
        <KpiTile label="Appointments" value={fmtNum(data?.appointments || 0)} delta={data?.appointmentsDelta}
          rawValue={data?.appointments} budget={budgets.get('appointments')} branchValue={branchCompareData?.appointments} format={fmtNum} />
        <KpiTile label="Unique Patients" value={fmtNum(data?.patients || 0)} delta={data?.patientsDelta}
          rawValue={data?.patients} budget={budgets.get('patients')} branchValue={branchCompareData?.patients} format={fmtNum} />
        <KpiTile label="Avg Ticket" value={fmtINR(data?.avgTicket || 0)} hint="per completed visit"
          rawValue={data?.avgTicket} budget={budgets.get('avg_ticket')} branchValue={branchCompareData?.avgTicket} format={fmtINR} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-base">Revenue by Branch</CardTitle>
            <Badge variant="secondary">Waterfall</Badge>
          </CardHeader>
          <CardContent>
            {waterfall.length ? (
              <WaterfallChart data={waterfall} valueFormatter={fmtINR} />
            ) : (
              <ReportEmptyState
                title={isLoading ? 'Loading revenue data…' : 'No revenue data for this period'}
                height={280}
                showSampleCta={!isLoading}
              />
            )}
            {top.length > 0 && (
              <div className="mt-3 pt-3 border-t">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-muted-foreground uppercase tracking-wide">Drill into branch</span>
                  <Button asChild size="sm" variant="ghost" className="h-6 text-xs">
                    <Link to="/clinic-admin/branch-pl">Full Branch P&L<ArrowRight className="w-3 h-3 ml-1" /></Link>
                  </Button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {top.slice(0, 6).map((b) => {
                    const pct = data?.revenue ? (b.value / data.revenue) * 100 : 0;
                    return (
                      <Link
                        key={b.name}
                        to={`/clinic-admin/branch-pl?focus=${encodeURIComponent(b.name)}`}
                        className="text-left flex items-center justify-between gap-2 px-2 py-1.5 rounded hover:bg-muted/60 transition group"
                      >
                        <span className="text-sm truncate">{b.name}</span>
                        <span className="flex items-center gap-2 shrink-0">
                          <span className="text-xs text-muted-foreground">{pct.toFixed(0)}%</span>
                          <span className="text-sm font-medium">{fmtINR(b.value)}</span>
                          <ArrowRight className="w-3 h-3 text-muted-foreground group-hover:text-foreground transition" />
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Branch Mix</CardTitle>
          </CardHeader>
          <CardContent>
            {top.length ? (
              <TreemapChart data={top.map((r) => ({ name: r.name, size: r.value }))} valueFormatter={fmtINR} />
            ) : (
              <ReportEmptyState title="No branch mix data yet" height={280} />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Operational health</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Completed visits</span><span className="font-medium">{fmtNum(data?.completed || 0)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">No-shows</span><span className={`font-medium ${(data?.noShowRate || 0) > 10 ? 'text-scoring-poor' : 'text-foreground'}`}>{fmtNum(data?.noShow || 0)} ({(data?.noShowRate || 0).toFixed(1)}%)</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Cancellations</span><span className="font-medium">{fmtNum(data?.cancelled || 0)}</span></div>
            <div className="pt-2 border-t flex justify-between"><span className="text-muted-foreground">Net Sales (excl. tax)</span><span className="font-medium">{fmtINR((data?.revenue || 0) - (data?.tax || 0))}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Discounts given</span><span className="font-medium text-scoring-average">- {fmtINR(data?.discounts || 0)}</span></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">This period's brief</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            {data ? (
              <>
                <p className="text-foreground/90 leading-relaxed">
                  Revenue is {data.revenueDelta >= 0 ? <span className="text-scoring-good inline-flex items-center"><TrendingUp className="w-3 h-3 mr-0.5" />up {data.revenueDelta.toFixed(1)}%</span> : <span className="text-scoring-poor inline-flex items-center"><TrendingDown className="w-3 h-3 mr-0.5" />down {Math.abs(data.revenueDelta).toFixed(1)}%</span>} vs prior {range.toUpperCase()}, with {fmtNum(data.patients)} unique patients across {fmtNum(data.appointments)} appointments.
                </p>
                <p className="text-muted-foreground">
                  Avg ticket is <span className="text-foreground font-medium">{fmtINR(data.avgTicket)}</span>. Outstanding receivables are <span className="text-foreground font-medium">{fmtINR(data.outstanding)}</span> ({data.revenue ? Math.round((data.outstanding / data.revenue) * 100) : 0}% of billed).
                </p>
                {data.noShowRate > 10 && (
                  <p className="text-scoring-poor">No-show rate is {data.noShowRate.toFixed(1)}% — above the 10% threshold. Consider reminder cadence review.</p>
                )}
              </>
            ) : (
              <p className="text-muted-foreground">Loading…</p>
            )}
            <div className="pt-2 border-t flex gap-2">
              <Button asChild size="sm" variant="outline"><Link to="/clinic-admin/ai-insights">Open AI Insights<ArrowRight className="w-3 h-3 ml-1" /></Link></Button>
              <Button asChild size="sm" variant="outline"><Link to="/clinic-admin/cfo-dashboard">CFO view<ArrowRight className="w-3 h-3 ml-1" /></Link></Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Quick drill-ins</CardTitle></CardHeader>
          <CardContent className="text-sm space-y-2">
            <Link to="/clinic-admin/reports-hub" className="block hover:bg-muted/50 rounded px-2 py-1.5 transition">→ Full Reports Hub</Link>
            <Link to="/clinic-admin/multi-branch" className="block hover:bg-muted/50 rounded px-2 py-1.5 transition">→ Multi-Branch comparison</Link>
            <Link to="/clinic-admin/clinical-quality" className="block hover:bg-muted/50 rounded px-2 py-1.5 transition">→ Clinical Quality dashboard</Link>
            <Link to="/clinic-admin/financial-forecast" className="block hover:bg-muted/50 rounded px-2 py-1.5 transition">→ AI Financial Forecast</Link>
            <Link to="/clinic-admin/marketing-roi" className="block hover:bg-muted/50 rounded px-2 py-1.5 transition">→ Marketing ROI</Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
