import React, { useState } from 'react';
import { AnomalyBanner } from '@/clinic-admin/components/AnomalyBanner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Users, Heart, Repeat, Crown, AlertTriangle, UserPlus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { useBranchFilter } from '@/clinic-admin/hooks/useBranchFilter';
import { BranchSelect } from '@/clinic-admin/components/BranchSelect';
import { usePatientEconomics, EconRange } from '@/clinic-admin/hooks/usePatientEconomics';
import { KpiTile } from '@/clinic-admin/components/charts/KpiTile';
import { CohortHeatmap } from '@/clinic-admin/components/charts/CohortHeatmap';
import { CompareToggle, useCompareSafe } from '@/clinic-admin/components/CompareToggle';
import { BudgetsSheet } from '@/clinic-admin/components/BudgetsSheet';
import { useExecutiveBudgets, indexBudgets } from '@/clinic-admin/hooks/useExecutiveBudgets';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from 'recharts';

const fmtINR = (n: number) => `₹${(n / 1000).toFixed(1)}k`;
const fmtINRLarge = (n: number) => `₹${(n / 100000).toFixed(2)} L`;
const fmtNum = (n: number) => new Intl.NumberFormat('en-IN').format(n);

export default function PatientEconomicsDashboard() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId, setSelectedBranchId } = useBranchFilter();
  const [range, setRange] = useState<EconRange>('12m');
  const { data, isLoading } = usePatientEconomics(clinicId || undefined, selectedBranchId || undefined, range);
  const { compareBranchId } = useCompareSafe();
  const { data: branchCompareData } = usePatientEconomics(
    clinicId || undefined,
    compareBranchId || undefined,
    range,
  );
  const { data: budgetRows } = useExecutiveBudgets(clinicId || undefined, selectedBranchId, new Date());
  const budgets = indexBudgets(budgetRows);
  const navigate = useNavigate();
  const [openSeg, setOpenSeg] = useState<null | 'champions' | 'loyal' | 'newOnce' | 'atRisk' | 'lost'>(null);

  const segs = data?.segments;
  const segLabels: Record<string, string> = {
    champions: 'Champions', loyal: 'Loyal', newOnce: 'New', atRisk: 'At Risk', lost: 'Lost',
  };
  const segMembers = openSeg ? (data?.segmentMembers?.[openSeg] ?? []) : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="sr-only">
            <Heart className="w-6 h-6 text-primary" /> Patient Economics
          </h1>
          <p className="text-sm text-muted-foreground">LTV, retention, cohort behaviour and RFM segments.</p>
        </div>
        <div className="flex gap-2 flex-wrap items-center">
          <CompareToggle />
          <BudgetsSheet clinicId={clinicId || undefined} branchId={selectedBranchId} />
          <BranchSelect value={selectedBranchId} onChange={setSelectedBranchId} />
          <Select value={range} onValueChange={(v) => setRange(v as EconRange)}>
            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="3m">Last 3 months</SelectItem>
              <SelectItem value="6m">Last 6 months</SelectItem>
              <SelectItem value="12m">Last 12 months</SelectItem>
              <SelectItem value="24m">Last 24 months</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <AnomalyBanner metrics={['new_patients']} />

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiTile label="Patients" value={fmtNum(data?.totalPatients || 0)} hint="billed in period"
          rawValue={data?.totalPatients} budget={budgets.get('patients')} branchValue={branchCompareData?.totalPatients} format={fmtNum} />
        <KpiTile label="LTV (period)" value={fmtINRLarge(data?.ltv || 0)} tone="good" hint="revenue / patient"
          rawValue={data?.ltv} budget={budgets.get('ltv')} branchValue={branchCompareData?.ltv} format={fmtINRLarge} />
        <KpiTile label="Avg Visits" value={(data?.avgVisits || 0).toFixed(1)} hint="per patient"
          rawValue={data?.avgVisits} branchValue={branchCompareData?.avgVisits} format={(n) => n.toFixed(1)} />
        <KpiTile label="Repeat Rate" value={`${(data?.repeatRate || 0).toFixed(1)}%`} tone={(data?.repeatRate || 0) >= 40 ? 'good' : 'warn'} hint={`${fmtNum(data?.repeatPatients || 0)} repeats`}
          rawValue={data?.repeatRate} budget={budgets.get('repeat_rate')} branchValue={branchCompareData?.repeatRate} format={(n) => `${n.toFixed(1)}%`} />
        <KpiTile label="Total Revenue" value={fmtINRLarge(data?.totalRevenue || 0)}
          rawValue={data?.totalRevenue} budget={budgets.get('revenue')} branchValue={branchCompareData?.totalRevenue} format={fmtINRLarge} />
        <KpiTile label="Active Cohorts" value={fmtNum(data?.cohortRows.length || 0)} hint="monthly groups" />
      </div>

      {/* RFM segments */}
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-base">RFM Segments</CardTitle>
          <Badge variant="secondary">Recency × Frequency × Monetary</Badge>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <SegmentCard icon={<Crown className="w-4 h-4" />} label="Champions" count={segs?.champions || 0} tone="good" hint="recent, frequent, high-value" onClick={() => setOpenSeg('champions')} />
            <SegmentCard icon={<Heart className="w-4 h-4" />} label="Loyal" count={segs?.loyal || 0} tone="good" hint="recent + frequent" onClick={() => setOpenSeg('loyal')} />
            <SegmentCard icon={<UserPlus className="w-4 h-4" />} label="New" count={segs?.newOnce || 0} tone="default" hint="first visit ≤60d" onClick={() => setOpenSeg('newOnce')} />
            <SegmentCard icon={<AlertTriangle className="w-4 h-4" />} label="At Risk" count={segs?.atRisk || 0} tone="warn" hint="last visit 90-180d" onClick={() => setOpenSeg('atRisk')} />
            <SegmentCard icon={<Users className="w-4 h-4" />} label="Lost" count={segs?.lost || 0} tone="bad" hint="last visit >180d" onClick={() => setOpenSeg('lost')} />
          </div>
        </CardContent>
      </Card>

      {/* New vs Returning trend */}
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-base">New vs Returning Patients</CardTitle>
          <Badge variant="secondary">Monthly</Badge>
        </CardHeader>
        <CardContent>
          {data?.trend?.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={data.trend}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="new" stackId="a" fill="hsl(var(--primary))" name="New" radius={[0, 0, 0, 0]} />
                <Bar dataKey="returning" stackId="a" fill="hsl(var(--scoring-good, 142 71% 45%))" name="Returning" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm">
              {isLoading ? 'Loading…' : 'No patient data in this period.'}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Cohort retention */}
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-base">Cohort Retention</CardTitle>
          <Badge variant="secondary">% returning by month</Badge>
        </CardHeader>
        <CardContent>
          {data?.cohortRows?.length ? (
            <CohortHeatmap rows={data.cohortRows} periodLabels={data.cohortPeriods} />
          ) : (
            <div className="h-[160px] flex items-center justify-center text-muted-foreground text-sm">No cohort data.</div>
          )}
        </CardContent>
      </Card>

      {/* Top patients */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Top Patients by Spend</CardTitle></CardHeader>
        <CardContent>
          {data?.top?.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted-foreground border-b">
                    <th className="py-2 px-2">#</th>
                    <th className="py-2 px-2">Patient ID</th>
                    <th className="py-2 px-2 text-right">Visits</th>
                    <th className="py-2 px-2 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {data.top.map((p, i) => (
                    <tr key={p.id} className="border-b last:border-0">
                      <td className="py-2 px-2 text-muted-foreground">{i + 1}</td>
                      <td className="py-2 px-2 font-medium">{p.name || 'Patient'}</td>
                      <td className="py-2 px-2 text-right">{p.visits}</td>
                      <td className="py-2 px-2 text-right font-medium">{fmtINR(p.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">No data.</div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!openSeg} onOpenChange={(o) => !o && setOpenSeg(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{openSeg ? segLabels[openSeg] : ''} — {segMembers.length} patients</DialogTitle>
          </DialogHeader>
          <div className="max-h-[60vh] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10 bg-background">
                <tr className="text-left text-muted-foreground border-b">
                  <th className="py-2 px-2">Patient</th>
                  <th className="py-2 px-2 text-right">Visits</th>
                  <th className="py-2 px-2 text-right">LTV</th>
                  <th className="py-2 px-2 text-right">Last visit</th>
                </tr>
              </thead>
              <tbody>
                {segMembers.slice(0, 200).map((m) => (
                  <tr
                    key={m.id}
                    className="border-b last:border-0 hover:bg-muted/40 cursor-pointer"
                    onClick={() => { setOpenSeg(null); navigate(`/clinic-admin/patient-profile/${m.id}`); }}
                  >
                    <td className="py-2 px-2 font-medium">{(m as any).name || 'Patient'}</td>
                    <td className="py-2 px-2 text-right">{m.frequency}</td>
                    <td className="py-2 px-2 text-right font-medium">{fmtINR(m.monetary)}</td>
                    <td className="py-2 px-2 text-right text-muted-foreground">{m.lastVisit} ({m.recencyDays}d ago)</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {segMembers.length > 200 && (
              <div className="text-xs text-muted-foreground p-2">Showing first 200 of {segMembers.length}.</div>
            )}
            {segMembers.length === 0 && (
              <div className="text-sm text-muted-foreground p-4 text-center">No patients in this segment.</div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const SegmentCard: React.FC<{
  icon: React.ReactNode; label: string; count: number; hint?: string;
  tone?: 'default' | 'good' | 'warn' | 'bad';
  onClick?: () => void;
}> = ({ icon, label, count, hint, tone = 'default', onClick }) => {
  const toneCls =
    tone === 'good' ? 'border-scoring-good/30 bg-scoring-good/5'
    : tone === 'warn' ? 'border-scoring-average/30 bg-scoring-average/5'
    : tone === 'bad' ? 'border-scoring-poor/30 bg-scoring-poor/5'
    : 'border-border bg-card';
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left rounded-lg border p-3 transition hover:shadow-md hover:-translate-y-0.5 ${toneCls}`}
    >
      <div className="flex items-center gap-2 text-xs text-muted-foreground">{icon}{label}</div>
      <div className="text-2xl font-semibold mt-1">{count}</div>
      {hint && <div className="text-[11px] text-muted-foreground mt-1">{hint}</div>}
    </button>
  );
};
