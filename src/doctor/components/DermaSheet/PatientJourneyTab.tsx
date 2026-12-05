import React, { useState } from 'react';
import { PackageSessionTracker } from '@/components/packages/PackageSessionTracker';
import { useClinicalPatientJourneyData } from '@/hooks/useClinicalPatientJourneyData';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { 
  IndianRupee, 
  Calendar, 
  Package, 
  TrendingUp, 
  Clock, 
  ChevronDown, 
  ChevronRight,
  Sparkles,
  Eye,
  EyeOff,
  Activity,
  CreditCard,
  Banknote,
  Smartphone,
  BarChart3,
  Target,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Scissors,
  RefreshCcw,
  Brain,
  Receipt,
  Wallet,
} from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

interface PatientJourneyTabProps {
  patientId: string;
  doctorId: string;
  defaultExpandAll?: boolean;
}

const formatCurrency = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

const safeText = (v: any): string => {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return String(v);
  try { return JSON.stringify(v); } catch { return ''; }
};

const getScoreColor = (score: number | null) => {
  if (score === null) return 'text-muted-foreground';
  if (score >= 85) return 'text-scoring-excellent';
  if (score >= 70) return 'text-scoring-good';
  if (score >= 50) return 'text-scoring-average';
  if (score >= 30) return 'text-scoring-poor';
  return 'text-scoring-critical';
};

const getScoreBg = (score: number | null) => {
  if (score === null) return 'bg-muted';
  if (score >= 85) return 'bg-scoring-excellent/10';
  if (score >= 70) return 'bg-scoring-good/10';
  if (score >= 50) return 'bg-scoring-average/10';
  if (score >= 30) return 'bg-scoring-poor/10';
  return 'bg-scoring-critical/10';
};

const getTypeBadgeColor = (type: string) => {
  switch (type) {
    case 'hair': return 'bg-category-hair-light text-category-hair';
    case 'skin_facial': return 'bg-category-skin-light text-category-skin';
    case 'skin_targeted': return 'bg-category-cosmetic-light text-category-cosmetic';
    default: return 'bg-muted text-muted-foreground';
  }
};

// Accent palette for glass panel headers (static classes for Tailwind JIT)
type AccentKey = 'primary' | 'cosmetic' | 'skin' | 'medicine' | 'hair' | 'neutral';
const ACCENT_MAP: Record<AccentKey, { bar: string; chip: string }> = {
  primary:  { bar: 'bg-primary',                  chip: 'bg-primary/10 text-primary' },
  cosmetic: { bar: 'bg-category-cosmetic',        chip: 'bg-category-cosmetic-light text-category-cosmetic' },
  skin:     { bar: 'bg-category-skin',            chip: 'bg-category-skin-light text-category-skin' },
  medicine: { bar: 'bg-category-medicine',        chip: 'bg-category-medicine-light text-category-medicine' },
  hair:     { bar: 'bg-category-hair',            chip: 'bg-category-hair-light text-category-hair' },
  neutral:  { bar: 'bg-muted-foreground/40',      chip: 'bg-muted text-muted-foreground' },
};

// Glass collapsible section with gradient header
const PanelSection: React.FC<{
  title: string;
  icon: React.ReactNode;
  subtitle?: string;
  defaultOpen?: boolean;
  accent?: AccentKey;
  children: React.ReactNode;
}> = ({ title, icon, subtitle, defaultOpen = false, accent = 'primary', children }) => {
  const [open, setOpen] = useState(defaultOpen);
  const a = ACCENT_MAP[accent];
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <div className="rounded-xl border border-border/60 bg-card/80 backdrop-blur-sm shadow-sm overflow-hidden transition-shadow hover:shadow-md">
        <CollapsibleTrigger className="w-full group">
          <div className="relative flex items-center justify-between pl-3 pr-3 py-2.5 bg-gradient-to-r from-muted/40 via-card to-muted/20 hover:from-muted/60 hover:via-card hover:to-muted/30 transition-colors cursor-pointer">
            <span className={cn('absolute left-0 top-0 bottom-0 w-1', a.bar)} />
            <div className="flex items-center gap-2.5 min-w-0">
              <span className={cn('shrink-0 h-7 w-7 rounded-lg flex items-center justify-center', a.chip)}>
                {icon}
              </span>
              <div className="text-left min-w-0">
                <p className="text-sm font-semibold text-foreground truncate leading-tight">{title}</p>
                {subtitle && <p className="text-xs text-muted-foreground truncate">{subtitle}</p>}
              </div>
            </div>
            <ChevronDown className={cn('h-4 w-4 text-muted-foreground shrink-0 transition-transform duration-200', open ? 'rotate-0' : '-rotate-90')} />
          </div>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="p-3 bg-card/60 border-t border-border/40">
            {children}
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
};

export const PatientJourneyTab: React.FC<PatientJourneyTabProps> = ({ patientId, doctorId, defaultExpandAll }) => {
  const { data, isLoading, error } = useClinicalPatientJourneyData(patientId);
  const [consumerScansOpen, setConsumerScansOpen] = useState(false);

  // Diagnostic: identify any field carrying a raw object so we can pin the {} render source
  React.useEffect(() => {
    if (data) console.log('[PatientJourneyTab] data', data);
  }, [data]);

  // Fetch scoring instruments from case sheets for trends
  const { data: scoringTrends } = useQuery({
    queryKey: ['scoring-trends', patientId],
    queryFn: async () => {
      const { data: sheets } = await supabase
        .from('derma_case_sheets')
        .select('id, visit_date, created_at, scoring_instruments')
        .eq('patient_id', patientId)
        .not('scoring_instruments', 'is', null)
        .order('created_at', { ascending: true });
      return (sheets || []).filter((s: any) => s.scoring_instruments && Object.keys(s.scoring_instruments).length > 0);
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-3 p-1">
        <div className="grid grid-cols-2 gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-lg" />
          ))}
        </div>
        <Skeleton className="h-40 rounded-lg" />
        <Skeleton className="h-28 rounded-lg" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="text-center py-8 text-muted-foreground text-sm">
        Unable to load journey data
      </div>
    );
  }

  const { revenue, visits, analyses, packages, treatmentPlans, procedures, payments, businessMetrics } = data;

  const activePlan = treatmentPlans.find(p => p.plan_status === 'active');
  const planRemainingSessionsCount = activePlan 
    ? activePlan.total_sessions - (activePlan.completed_sessions || 0)
    : null;
  const estimatedRemainingVisits = planRemainingSessionsCount && planRemainingSessionsCount > 0
    ? planRemainingSessionsCount
    : null;
  const estimatedLTV = estimatedRemainingVisits 
    ? revenue.total + (revenue.avgTicket * estimatedRemainingVisits)
    : revenue.total;

  const totalPayments = payments.methodBreakdown.cash + payments.methodBreakdown.card + payments.methodBreakdown.upi + payments.methodBreakdown.other;

  return (
    <div className="w-full min-w-0 space-y-3 p-1">
      {/* Summary Cards - 2 cols max */}
      <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2">
        <SummaryCard
          icon={IndianRupee}
          label="Total Revenue"
          value={formatCurrency(revenue.total)}
          sub={revenue.outstanding > 0 ? `₹${revenue.outstanding.toLocaleString('en-IN')} due` : 'Fully paid'}
          subColor={revenue.outstanding > 0 ? 'text-scoring-average' : 'text-scoring-excellent'}
        />
        <SummaryCard
          icon={Calendar}
          label="Total Visits"
          value={String(visits.total)}
          sub={visits.avgIntervalDays > 0 ? `Every ~${visits.avgIntervalDays}d` : 'First visit'}
        />
        <SummaryCard
          icon={Scissors}
          label="Procedures"
          value={`${procedures.completed}/${procedures.total}`}
          sub={procedures.total > 0 ? `${Math.round((procedures.completed / procedures.total) * 100)}% done` : 'None yet'}
        />
        <SummaryCard
          icon={TrendingUp}
          label="Est. LTV"
          value={formatCurrency(estimatedLTV)}
          sub={estimatedRemainingVisits ? `~${estimatedRemainingVisits} visits left` : 'Current total'}
        />
      </div>

      {/* A. Financial Overview */}
      <PanelSection
        title="Financial Overview"
        icon={<Wallet className="h-3.5 w-3.5" />}
        accent="primary"
        subtitle={`Rev: ${formatCurrency(revenue.total)} · Due: ${formatCurrency(revenue.outstanding)}`}
        defaultOpen
      >
        <div className="space-y-3">
          {/* Financial stats as 2-col table */}
          <Table className="table-fixed w-full">
            <TableBody>
              <TableRow className="border-0 hover:bg-transparent">
                <TableCell className="py-1.5 px-2 text-xs text-muted-foreground">Total</TableCell>
                <TableCell className="py-1.5 px-2 text-xs font-semibold text-right">{formatCurrency(revenue.total)}</TableCell>
              </TableRow>
              <TableRow className="border-0 hover:bg-transparent">
                <TableCell className="py-1.5 px-2 text-xs text-muted-foreground">Paid</TableCell>
                <TableCell className="py-1.5 px-2 text-xs font-semibold text-right text-scoring-excellent">{formatCurrency(revenue.paid)}</TableCell>
              </TableRow>
              <TableRow className="border-0 hover:bg-transparent">
                <TableCell className="py-1.5 px-2 text-xs text-muted-foreground">Outstanding</TableCell>
                <TableCell className={cn("py-1.5 px-2 text-xs font-semibold text-right", revenue.outstanding > 0 ? 'text-scoring-average' : '')}>{formatCurrency(revenue.outstanding)}</TableCell>
              </TableRow>
              <TableRow className="border-0 hover:bg-transparent">
                <TableCell className="py-1.5 px-2 text-xs text-muted-foreground">Avg Ticket</TableCell>
                <TableCell className="py-1.5 px-2 text-xs font-semibold text-right">{formatCurrency(revenue.avgTicket)}</TableCell>
              </TableRow>
              <TableRow className="border-0 hover:bg-transparent">
                <TableCell className="py-1.5 px-2 text-xs text-muted-foreground">Refunds</TableCell>
                <TableCell className={cn("py-1.5 px-2 text-xs font-semibold text-right", payments.totalRefunds > 0 ? 'text-scoring-poor' : '')}>{formatCurrency(payments.totalRefunds)}</TableCell>
              </TableRow>
            </TableBody>
          </Table>

          {/* Payment methods - 2 col grid */}
          {totalPayments > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground px-1">Payment Methods</p>
              <div className="grid grid-cols-1 gap-2">
                <PaymentMethodRow icon={Banknote} label="Cash" amount={payments.methodBreakdown.cash} total={totalPayments} />
                <PaymentMethodRow icon={CreditCard} label="Card" amount={payments.methodBreakdown.card} total={totalPayments} />
                <PaymentMethodRow icon={Smartphone} label="UPI" amount={payments.methodBreakdown.upi} total={totalPayments} />
                <PaymentMethodRow icon={Wallet} label="Other" amount={payments.methodBreakdown.other} total={totalPayments} />
              </div>
            </div>
          )}

          {/* Invoice table */}
          {revenue.invoices.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground flex items-center gap-1 px-1">
                <Receipt className="h-3 w-3" /> Recent Invoices
              </p>
              <div className="max-h-48 overflow-y-auto rounded-lg border border-border divide-y divide-border">
                {/* KAN-172: stacked rows fit the narrow side panel without clipping amounts. */}
                {revenue.invoices.slice(0, 8).map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between gap-2 px-2 py-2 min-w-0">
                    <div className="min-w-0">
                      <p className="text-xs font-mono truncate">{inv.invoice_number}</p>
                      <p className="text-xs text-muted-foreground">{format(new Date(inv.created_at), 'dd MMM yyyy')}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs font-medium">{formatCurrency(inv.total_amount)}</p>
                      <Badge variant={inv.status === 'paid' ? 'default' : inv.status === 'partial' ? 'secondary' : 'outline'} className="text-xs h-5">
                        {inv.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </PanelSection>

      {/* B. Session & Procedure Analytics */}
      <PanelSection
        title="Session & Procedures"
        icon={<Scissors className="h-3.5 w-3.5" />}
        accent="cosmetic"
        subtitle={`${procedures.completed} completed · ${packages.active.length} active pkgs`}
        defaultOpen={defaultExpandAll || procedures.total > 0 || packages.active.length > 0}
      >
        <div className="space-y-3">
          {/* Procedure breakdown */}
          {procedures.procedureBreakdown.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground px-1">Procedure Breakdown</p>
              {procedures.procedureBreakdown.map((proc) => {
                const pct = proc.count > 0 ? Math.round((proc.completed / proc.count) * 100) : 0;
                return (
                  <div key={proc.name} className="space-y-1 px-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium truncate max-w-[55%]">{safeText(proc.name)}</span>
                      <span className="text-muted-foreground">{proc.completed}/{proc.count} ({pct}%)</span>
                    </div>
                    <Progress value={pct} className="h-1.5" />
                  </div>
                );
              })}
            </div>
          )}

          {/* Active packages */}
          {packages.active.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground flex items-center gap-1 px-1">
                <Package className="h-3 w-3" /> Active Packages
              </p>
              {packages.active.map((pkg) => (
                <PackageSessionTracker
                  key={pkg.id}
                  packageId={pkg.id}
                  name={safeText((pkg as any).treatment_packages?.package_name) || 'Package'}
                  used={pkg.sessions_used || 0}
                  total={pkg.total_sessions || 0}
                  validUntil={(pkg as any).valid_until}
                />
              ))}
            </div>
          )}

          {procedures.total === 0 && packages.active.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-3">No procedures or packages yet</p>
          )}
        </div>
      </PanelSection>

      {/* C. Clinical Results */}
      <PanelSection
        title="Clinical Results"
        icon={<Activity className="h-3.5 w-3.5" />}
        accent="skin"
        subtitle={businessMetrics.scoreTrend.delta !== null 
          ? `Score trend: ${businessMetrics.scoreTrend.delta >= 0 ? '+' : ''}${businessMetrics.scoreTrend.delta} pts`
          : 'Analysis history'
        }
        defaultOpen={defaultExpandAll || analyses.doctorSupervised.length > 0}
      >
        <div className="space-y-3">
          {/* Score trend indicator */}
          {businessMetrics.scoreTrend.first !== null && businessMetrics.scoreTrend.latest !== null && (
            <div className="flex items-center gap-3 p-3 rounded-xl bg-gradient-to-br from-card to-muted/30 border border-border/60 shadow-sm">
              <div className="text-center">
                <p className="text-xs text-muted-foreground">First</p>
                <p className={cn('text-lg font-bold', getScoreColor(businessMetrics.scoreTrend.first))}>
                  {businessMetrics.scoreTrend.first}
                </p>
              </div>
              <div className="flex-1 flex items-center justify-center">
                {businessMetrics.scoreTrend.delta !== null && (
                  <div className={cn(
                    'flex items-center gap-1 text-sm font-semibold px-2 py-1 rounded-full',
                    businessMetrics.scoreTrend.delta > 0 ? 'bg-scoring-excellent/10 text-scoring-excellent' :
                    businessMetrics.scoreTrend.delta < 0 ? 'bg-scoring-poor/10 text-scoring-poor' :
                    'bg-muted text-muted-foreground'
                  )}>
                    {businessMetrics.scoreTrend.delta > 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> :
                     businessMetrics.scoreTrend.delta < 0 ? <ArrowDownRight className="h-3.5 w-3.5" /> :
                     <Minus className="h-3.5 w-3.5" />}
                    {businessMetrics.scoreTrend.delta > 0 ? '+' : ''}{businessMetrics.scoreTrend.delta}
                  </div>
                )}
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground">Latest</p>
                <p className={cn('text-lg font-bold', getScoreColor(businessMetrics.scoreTrend.latest))}>
                  {businessMetrics.scoreTrend.latest}
                </p>
              </div>
            </div>
          )}

          {/* Analysis history table */}
          {analyses.doctorSupervised.length > 0 && (
            <div className="max-h-48 overflow-y-auto rounded-lg border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="h-8 px-2 text-xs">Type</TableHead>
                    <TableHead className="h-8 px-2 text-xs">Date</TableHead>
                    <TableHead className="h-8 px-2 text-xs text-right">Score</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {analyses.doctorSupervised.map((analysis) => (
                    <TableRow key={analysis.id}>
                      <TableCell className="py-2 px-2">
                        <Badge className={cn('text-xs border-0', getTypeBadgeColor(analysis.analysis_type))}>
                          {safeText(analysis.analysis_type).replace(/_/g, ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-2 px-2 text-xs text-muted-foreground">
                        {format(new Date(analysis.created_at), 'dd MMM yy')}
                      </TableCell>
                      <TableCell className={cn('py-2 px-2 text-sm font-semibold text-right', getScoreColor(analysis.overall_health_score))}>
                        {analysis.overall_health_score ?? '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Treatment plan progress */}
          {activePlan && (
            <div className="p-3 rounded-xl border border-border/60 bg-gradient-to-br from-primary/5 to-card shadow-sm space-y-2">
              <p className="text-xs font-medium flex items-center gap-1">
                <Target className="h-3 w-3 text-primary" /> Active Plan: {activePlan.plan_name}
              </p>
              <Progress 
                value={activePlan.total_sessions > 0 
                  ? Math.round(((activePlan.completed_sessions || 0) / activePlan.total_sessions) * 100) 
                  : 0} 
                className="h-1.5" 
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{activePlan.completed_sessions || 0}/{activePlan.total_sessions} sessions</span>
                {activePlan.frequency_days && <span>Every {activePlan.frequency_days}d</span>}
              </div>
            </div>
          )}

          {analyses.doctorSupervised.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-3">No clinical analyses yet</p>
          )}
        </div>
      </PanelSection>

      {/* C2. Clinical Scoring Instrument Trends */}
      {scoringTrends && scoringTrends.length > 0 && (
        <PanelSection
          title="Scoring Trends"
          icon={<Activity className="h-3.5 w-3.5" />}
          accent="hair"
          subtitle={`${scoringTrends.length} assessments recorded`}
          defaultOpen
        >
          <div className="space-y-2">
            {/* Extract unique instrument types across all sheets */}
            {(() => {
              const instrumentTypes = new Set<string>();
              scoringTrends.forEach((sheet: any) => {
                Object.keys(sheet.scoring_instruments || {}).forEach(k => instrumentTypes.add(k));
              });
              return Array.from(instrumentTypes).map(type => {
                const points = scoringTrends
                  .filter((s: any) => s.scoring_instruments?.[type])
                  .map((s: any) => ({
                    date: format(new Date(s.visit_date || s.created_at), 'dd MMM'),
                    score: s.scoring_instruments[type].score,
                    maxScore: s.scoring_instruments[type].maxScore,
                    interpretation: s.scoring_instruments[type].interpretation,
                  }));
                if (points.length === 0) return null;
                const first = points[0];
                const last = points[points.length - 1];
                const delta = last.score - first.score;
                return (
                  <div key={type} className="p-2 rounded-lg border border-border/50 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">{safeText(type)}</span>
                      {points.length > 1 && (
                        <div className={cn(
                          'flex items-center gap-0.5 text-xs font-medium px-1.5 py-0.5 rounded-full',
                          delta < 0 ? 'bg-scoring-excellent/10 text-scoring-excellent' :
                          delta > 0 ? 'bg-scoring-poor/10 text-scoring-poor' :
                          'bg-muted text-muted-foreground'
                        )}>
                          {delta < 0 ? <ArrowDownRight className="h-3 w-3" /> : delta > 0 ? <ArrowUpRight className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                          {delta > 0 ? '+' : ''}{delta}
                        </div>
                      )}
                    </div>
                    <div className="flex items-end gap-1">
                      {points.map((p: any, i: number) => {
                        const pct = p.maxScore > 0 ? Math.min((p.score / p.maxScore) * 100, 100) : 0;
                        return (
                          <div key={i} className="flex-1 flex flex-col items-center gap-0.5">
                            <div className="w-full bg-muted rounded-sm overflow-hidden" style={{ height: 32 }}>
                              <div
                                className={cn(
                                  'w-full rounded-sm transition-all',
                                  pct >= 70 ? 'bg-scoring-poor' : pct >= 40 ? 'bg-scoring-average' : 'bg-scoring-good'
                                )}
                                style={{ height: `${pct}%`, marginTop: `${100 - pct}%` }}
                              />
                            </div>
                            <span className="text-[8px] text-muted-foreground leading-none">{p.date}</span>
                            <span className="text-[9px] font-medium leading-none">{p.score}</span>
                          </div>
                        );
                      })}
                    </div>
                    <p className="text-[10px] text-muted-foreground">
                      Latest: {safeText(last.score)}/{safeText(last.maxScore)} — {safeText(last.interpretation)}
                    </p>
                  </div>
                );
              });
            })()}
          </div>
        </PanelSection>
      )}

      <PanelSection
        title="Business Intelligence"
        icon={<Brain className="h-3.5 w-3.5" />}
        accent="medicine"
        subtitle="Conversion, retention & revenue"
        defaultOpen={!!defaultExpandAll}
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <MetricCard
              label="Visit → Procedure"
              value={`${businessMetrics.conversionRate}%`}
              icon={<BarChart3 className="h-3.5 w-3.5" />}
              quality={businessMetrics.conversionRate >= 60 ? 'good' : businessMetrics.conversionRate >= 30 ? 'average' : 'poor'}
            />
            <MetricCard
              label="Avg Rev/Visit"
              value={formatCurrency(businessMetrics.avgRevenuePerVisit)}
              icon={<IndianRupee className="h-3.5 w-3.5" />}
              quality="neutral"
            />
            <MetricCard
              label="Retention"
              value={`${businessMetrics.retentionScore}/100`}
              icon={<RefreshCcw className="h-3.5 w-3.5" />}
              quality={businessMetrics.retentionScore >= 70 ? 'good' : businessMetrics.retentionScore >= 40 ? 'average' : 'poor'}
            />
            <MetricCard
              label="Est. LTV"
              value={formatCurrency(estimatedLTV)}
              icon={<TrendingUp className="h-3.5 w-3.5" />}
              quality="neutral"
            />
          </div>

          {/* Journey prediction */}
          <div className="p-3 rounded-xl bg-gradient-to-br from-card to-muted/30 border border-border/60 shadow-sm space-y-2">
            <p className="text-xs font-medium flex items-center gap-1">
              <Clock className="h-3 w-3 text-muted-foreground" /> Journey Prediction
            </p>
            {activePlan ? (
              <Table>
                <TableBody>
                  {estimatedRemainingVisits && (
                    <TableRow className="border-0 hover:bg-transparent">
                      <TableCell className="py-1 px-1 text-xs text-muted-foreground">Est. Remaining Visits</TableCell>
                      <TableCell className="py-1 px-1 text-xs font-medium text-foreground text-right">{estimatedRemainingVisits}</TableCell>
                    </TableRow>
                  )}
                  {activePlan.frequency_days && (
                    <TableRow className="border-0 hover:bg-transparent">
                      <TableCell className="py-1 px-1 text-xs text-muted-foreground">Visit Frequency</TableCell>
                      <TableCell className="py-1 px-1 text-xs font-medium text-foreground text-right">Every {activePlan.frequency_days}d</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            ) : (
              <p className="text-xs text-muted-foreground">
                {visits.avgIntervalDays > 0 
                  ? `Visits approx. every ${visits.avgIntervalDays} days` 
                  : 'No active treatment plan'}
              </p>
            )}
          </div>
        </div>
      </PanelSection>

      {/* E. Consumer App Scans */}
      {analyses.consumerSelf.length > 0 && (
        <PanelSection
          title="Consumer App Scans"
          icon={<Sparkles className="h-3.5 w-3.5" />}
          accent="neutral"
          subtitle={`${analyses.consumerSelf.length} self-scans`}
          defaultOpen={false}
        >
          <div className="max-h-48 overflow-y-auto rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="h-8 px-2 text-xs">Type</TableHead>
                  <TableHead className="h-8 px-2 text-xs">Date</TableHead>
                  <TableHead className="h-8 px-2 text-xs text-right">Score</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {analyses.consumerSelf.map((scan) => (
                  <TableRow key={scan.id}>
                    <TableCell className="py-2 px-2">
                      <Badge className={cn('text-xs border-0', getTypeBadgeColor(scan.analysis_type))}>
                        {safeText(scan.analysis_type).replace(/_/g, ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-2 px-2 text-xs text-muted-foreground">
                      {format(new Date(scan.created_at), 'dd MMM yy')}
                    </TableCell>
                    <TableCell className={cn('py-2 px-2 text-sm font-semibold text-right', getScoreColor(scan.overall_health_score))}>
                      {scan.overall_health_score ?? '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </PanelSection>
      )}
    </div>
  );
};

// Sub-components

const SummaryCard: React.FC<{
  icon: React.ElementType;
  label: string;
  value: string;
  sub?: string;
  subColor?: string;
}> = ({ icon: Icon, label, value, sub, subColor = 'text-muted-foreground' }) => (
  <div className="group min-w-0 rounded-xl border border-border/60 bg-gradient-to-br from-card to-muted/30 shadow-sm p-3 transition-all hover:shadow-md hover:-translate-y-0.5">
    <div className="flex items-center gap-2 mb-1.5">
      <span className="h-6 w-6 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
        <Icon className="h-3.5 w-3.5" />
      </span>
      <span className="text-xs text-muted-foreground truncate">{label}</span>
    </div>
    <div className="text-base font-bold text-foreground leading-tight break-words">{value}</div>
    {sub && (
      <div className={cn('inline-block max-w-full break-words text-[10px] mt-1 px-1.5 py-0.5 rounded-full bg-muted/60', subColor)}>
        {sub}
      </div>
    )}
  </div>
);

const PaymentMethodRow: React.FC<{
  icon: React.ElementType;
  label: string;
  amount: number;
  total: number;
}> = ({ icon: Icon, label, amount, total }) => {
  const pct = total > 0 ? Math.round((amount / total) * 100) : 0;
  if (amount === 0) return null;
  return (
    <div className="relative flex items-center gap-2 p-2 rounded-lg bg-card/80 border border-border/50 overflow-hidden shadow-sm">
      <Icon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-xs text-muted-foreground leading-tight">{label}</p>
        <p className="text-xs font-semibold">
          {formatCurrency(amount)} <span className="text-muted-foreground font-normal">({pct}%)</span>
        </p>
      </div>
      <span
        className="absolute left-0 bottom-0 h-0.5 bg-primary/60 transition-all"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
};

const MetricCard: React.FC<{
  label: string;
  value: string;
  icon: React.ReactNode;
  quality: 'good' | 'average' | 'poor' | 'neutral';
}> = ({ label, value, icon, quality }) => {
  const containerMap = {
    good:    'border-scoring-excellent/30 bg-gradient-to-br from-scoring-excellent/10 to-card',
    average: 'border-scoring-average/30 bg-gradient-to-br from-scoring-average/10 to-card',
    poor:    'border-scoring-poor/30 bg-gradient-to-br from-scoring-poor/10 to-card',
    neutral: 'border-border/60 bg-gradient-to-br from-card to-muted/30',
  };
  const dotMap = {
    good: 'bg-scoring-excellent',
    average: 'bg-scoring-average',
    poor: 'bg-scoring-poor',
    neutral: 'bg-muted-foreground/40',
  };
  const textColorMap = {
    good: 'text-scoring-excellent',
    average: 'text-scoring-average',
    poor: 'text-scoring-poor',
    neutral: 'text-foreground',
  };
  return (
    <div className={cn('p-2.5 rounded-xl border shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5', containerMap[quality])}>
      <div className="flex items-center gap-1.5 mb-1 text-muted-foreground">
        <span className={cn('h-1.5 w-1.5 rounded-full', dotMap[quality])} />
        {icon}
        <span className="text-xs truncate">{label}</span>
      </div>
      <p className={cn('text-base font-bold leading-tight', textColorMap[quality])}>{value}</p>
    </div>
  );
};
