import { loadClinicAnalysis } from '@/lib/patients/clinicAnalysis';
import { useClinicAdminAuth } from '@/shared/hooks/useClinicAdminAuth';
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Activity, ScanLine, Receipt, Pill, AlertTriangle, Sparkles,
  IndianRupee, Bell, Stethoscope, ListChecks, ChevronRight,
} from 'lucide-react';
import { format } from 'date-fns';

interface Props { patientId: string; appointmentId?: string | null; }

const MetricChip: React.FC<{ label: string; value: React.ReactNode; tone?: string }> = ({ label, value, tone }) => (
  <div className="flex items-center gap-1.5 text-xs whitespace-nowrap">
    <span className="text-muted-foreground">{label}:</span>
    <span className={`font-semibold ${tone || 'text-foreground'}`}>{value}</span>
  </div>
);

const Ring: React.FC<{ pct: number; label: string; sub: string }> = ({ pct, label, sub }) => {
  const r = 30, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, pct));
  return (
    <div className="flex items-center gap-3">
      <svg width="76" height="76" viewBox="0 0 76 76" className="shrink-0">
        <circle cx="38" cy="38" r={r} fill="none" strokeWidth="7" className="stroke-muted" />
        <circle cx="38" cy="38" r={r} fill="none" strokeWidth="7" strokeLinecap="round" className="stroke-primary"
          strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} transform="rotate(-90 38 38)" />
        <text x="38" y="43" textAnchor="middle" className="fill-foreground text-sm font-bold">{v}%</text>
      </svg>
      <div><p className="text-sm font-medium">{label}</p><p className="text-xs text-muted-foreground">{sub}</p></div>
    </div>
  );
};

const TrendAndAdherence: React.FC<{ clinicId: string | null; patientId: string; completionRate: number; procedures: any[] }> = ({ clinicId, patientId, completionRate, procedures }) => {
  const { data: scores = [] } = useQuery({
    queryKey: ['patient-severity-trend', patientId, clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) throw new Error("Clinic context missing");
      const data = await loadClinicAnalysis(patientId, clinicId);
      return data.filter(d => d.overall_health_score != null).reverse().map(d => ({ v: Number(d.overall_health_score), d: d.created_at }));
    },
  });
  const done = procedures.reduce((a, p) => a + (p.completed_sessions || 0), 0);
  const total = procedures.reduce((a, p) => a + (p.total_sessions || 0), 0);
  const first = scores[0]?.v, last = scores[scores.length - 1]?.v;
  const delta = scores.length > 1 ? Math.round(last - first) : 0;
  const W = 260, H = 70;
  const max = Math.max(100, ...scores.map(s => s.v)), min = Math.min(0, ...scores.map(s => s.v));
  const pts = scores.map((s, i) => `${scores.length === 1 ? W / 2 : (i / (scores.length - 1)) * W},${H - ((s.v - min) / Math.max(1, max - min)) * H}`).join(' ');
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
      <Card className="rounded-2xl lg:col-span-2">
        <CardHeader className="pb-1"><CardTitle className="text-sm flex items-center justify-between">
          <span>Skin health trend</span>
          {scores.length > 1 && <Badge variant={delta >= 0 ? 'default' : 'destructive'}>{delta >= 0 ? 'Improving' : 'Worsening'} {delta >= 0 ? '+' : ''}{delta}</Badge>}
        </CardTitle></CardHeader>
        <CardContent>
          {scores.length ? (
            <>
              <svg viewBox={`-4 -4 ${W + 8} ${H + 8}`} className="w-full h-20">
                <polyline points={pts} fill="none" strokeWidth="2.5" className="stroke-primary" />
                {scores.map((s, i) => { const [x, y] = pts.split(' ')[i].split(','); return <circle key={i} cx={x} cy={y} r="3" className="fill-primary" />; })}
              </svg>
              <p className="text-xs text-muted-foreground">{scores.length} scans · first {Math.round(first)} → latest {Math.round(last)} (score out of 100, higher is better)</p>
            </>
          ) : <p className="text-sm text-muted-foreground">No scored scans yet</p>}
        </CardContent>
      </Card>
      <Card className="rounded-2xl">
        <CardHeader className="pb-1"><CardTitle className="text-sm">Treatment adherence</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <Ring pct={total ? Math.round((done / total) * 100) : 0} label="Sessions done" sub={`${done} of ${total}`} />
          <Ring pct={completionRate} label="Visits attended" sub="Of all booked visits" />
        </CardContent>
      </Card>
    </div>
  );
};

const PatientDashboardTab: React.FC<Props> = ({ patientId }) => {
  const { clinicId } = useClinicAdminAuth();
  const [, setParams] = useSearchParams();
  const goTab = (t: string) => setParams(p => { const n = new URLSearchParams(p); n.set('tab', t); return n; });
  const { data } = useQuery({
    queryKey: ['patient-dashboard-360', patientId, clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) throw new Error("Clinic context missing");
      const [
        totalAppts, noShows, completedAppts,
        lastScan, invoicesRes, proceduresRes, rxRes,
        plansRes, labsRes, consentsRes,
      ] = await Promise.all([
        supabase.from('appointments').select('id', { count: 'exact', head: true }).eq('patient_id', patientId).eq('clinic_id', clinicId),
        supabase.from('appointments').select('id', { count: 'exact', head: true }).eq('patient_id', patientId).eq('clinic_id', clinicId).eq('status', 'no_show'),
        supabase.from('appointments').select('id', { count: 'exact', head: true }).eq('patient_id', patientId).eq('clinic_id', clinicId).eq('status', 'completed'),
        supabase.from('patient_scan_sessions').select('id, created_at, session_type').eq('patient_id', patientId).eq('clinic_id', clinicId).order('created_at', { ascending: false }).limit(1).maybeSingle(),
        supabase.from('invoices').select('id, invoice_number, total_amount, paid_amount, payment_status, invoice_date, payments(amount, is_refund)').eq('patient_id', patientId).eq('clinic_id', clinicId).order('invoice_date', { ascending: false }).limit(1000),
        supabase.from('procedure_bookings').select('id, completed_sessions, total_sessions, booking_status, clinic_procedures!inner(procedure_name, clinic_id)').eq('patient_id', patientId).eq('clinic_procedures.clinic_id', clinicId).order('created_at', { ascending: false }).limit(20),
        supabase.from('prescriptions').select('id, created_at, prescription_number').eq('patient_id', patientId).eq('clinic_id', clinicId).order('created_at', { ascending: false }).limit(1).maybeSingle(),
        supabase.from('patient_treatment_plans').select('id, plan_status, source_report_type').eq('patient_id', patientId).eq('clinic_id', clinicId),
        supabase.from('lab_test_orders').select('id, status').eq('patient_id', patientId).eq('clinic_id', clinicId).neq('status', 'completed'),
        supabase.from('patient_consents').select('id, consent_status, appointments!inner(clinic_id)').eq('patient_id', patientId).eq('appointments.clinic_id', clinicId).neq('consent_status', 'signed'),
      ]);

      const total = totalAppts.count || 0;
      const invoices = (invoicesRes.data || []) as any[];
      const totalRevenue = invoices.reduce((s, i) => s + (i.paid_amount || 0), 0);
      // Same rule as the Invoices tab and header "Previous Due"
      const paidOf = (i: any) => Number(i.paid_amount || 0) || (i.payments || []).reduce((a: number, p: any) => a + (p.is_refund ? -1 : 1) * Number(p.amount || 0), 0);
      const totalOutstanding = invoices.reduce((s, i) => s + (i.payment_status === 'refunded' ? 0 : Math.max(0, Number(i.total_amount || 0) - paidOf(i))), 0);
      const lastInvoice = invoices[0];
      const procs = (proceduresRes.data || []) as any[];
      const plans = (plansRes.data || []) as any[];

      return {
        totalVisits: total,
        noShowRate: total > 0 ? Math.round(((noShows.count || 0) / total) * 100) : 0,
        completionRate: total > 0 ? Math.round(((completedAppts.count || 0) / total) * 100) : 0,
        lastScan: lastScan.data as any,
        lastRx: rxRes.data as any,
        totalRevenue,
        totalOutstanding,
        ltv: totalRevenue,
        lastInvoice,
        procedures: procs,
        sessionsLeft: procs.filter(p => !['cancelled', 'completed'].includes(p.booking_status)).reduce((a, p) => a + Math.max(0, (p.total_sessions || 0) - (p.completed_sessions || 0)), 0),
        activePlans: plans.filter(p => ['active', 'in_progress', 'approved'].includes(p.plan_status)).length,
        aiSuggestions: plans.filter(p => ['pending', 'suggested', 'draft', 'pending_review'].includes(p.plan_status)).length,
        pendingLabs: (labsRes.data || []).filter((l: any) => l.status !== 'cancelled').length,
        pendingConsents: (consentsRes.data || []).length,
      };
    },
  });

  const formatDate = (d?: string | null) => d ? format(new Date(d), 'dd MMM') : '—';
  const inr = (n: number) => `₹${(n || 0).toLocaleString('en-IN')}`;

  const riskTone = (data?.noShowRate || 0) > 20 ? 'text-scoring-poor' : (data?.noShowRate || 0) > 10 ? 'text-scoring-average' : 'text-scoring-excellent';
  const riskLabel = (data?.noShowRate || 0) > 20 ? 'High' : (data?.noShowRate || 0) > 10 ? 'Med' : 'Low';

  return (
    <div className="space-y-4">
      {/* Row 1 — KPI tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'No-show risk', value: `${riskLabel} · ${data?.noShowRate ?? 0}%`, tone: riskTone },
          { label: 'Open actions', value: (data?.pendingLabs || 0) + (data?.pendingConsents || 0) + (data?.aiSuggestions || 0), tone: 'text-foreground' },
          { label: 'Visits', value: `${data?.totalVisits ?? 0} · ${data?.completionRate ?? 0}% done`, tone: 'text-foreground' },
          { label: 'Last scan / Rx', value: `${formatDate(data?.lastScan?.created_at)} / ${formatDate(data?.lastRx?.created_at)}`, tone: 'text-foreground' },
          { label: 'Lifetime paid', value: inr(data?.totalRevenue || 0), tone: 'text-scoring-excellent' },
          { label: 'Due', value: inr(data?.totalOutstanding || 0), tone: (data?.totalOutstanding || 0) > 0 ? 'text-scoring-average' : 'text-foreground' },
        ].map(k => (
          <div key={k.label} className="rounded-2xl border border-border bg-card p-3">
            <div className="text-xs text-muted-foreground">{k.label}</div>
            <div className={`text-base font-semibold tabular-nums ${k.tone}`}>{k.value}</div>
          </div>
        ))}
      </div>

      <TrendAndAdherence clinicId={clinicId} patientId={patientId} completionRate={data?.completionRate || 0} procedures={data?.procedures || []} />

      {/* Row 2 — Main 3-column dashboard grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Column 1 — Clinical Timeline */}
        <div className="lg:col-span-5">
          <Card className="h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" /> Clinical Timeline
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {data?.lastScan && (
                <div className="flex items-center justify-between gap-2 py-1.5 border-b border-border/40">
                  <span className="flex items-center gap-2"><ScanLine className="h-3.5 w-3.5 text-scoring-excellent" /> {data.lastScan.session_type?.replace(/_/g, ' ') || 'AI Scan'}</span>
                  <span className="text-xs text-muted-foreground">{formatDate(data.lastScan.created_at)}</span>
                </div>
              )}
              {data?.lastRx && (
                <div className="flex items-center justify-between gap-2 py-1.5 border-b border-border/40">
                  <span className="flex items-center gap-2"><Pill className="h-3.5 w-3.5 text-teal-600" /> {data.lastRx.prescription_number || 'Prescription'}</span>
                  <span className="text-xs text-muted-foreground">{formatDate(data.lastRx.created_at)}</span>
                </div>
              )}
              {data?.lastInvoice && (
                <div className="flex items-center justify-between gap-2 py-1.5 border-b border-border/40">
                  <span className="flex items-center gap-2"><Receipt className="h-3.5 w-3.5 text-scoring-average" /> {data.lastInvoice.invoice_number}</span>
                  <span className="text-xs text-muted-foreground">{formatDate(data.lastInvoice.invoice_date)}</span>
                </div>
              )}
              {!data?.lastScan && !data?.lastRx && !data?.lastInvoice && (
                <p className="text-xs text-muted-foreground py-4 text-center">No clinical activity yet.</p>
              )}
              <div className="pt-2 text-xs text-muted-foreground">
                Visit count: <span className="font-semibold text-foreground">{data?.totalVisits ?? 0}</span> · Completion: <span className="font-semibold text-foreground">{data?.completionRate ?? 0}%</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Column 2 — Next best actions (real data, one-tap) */}
        <div className="lg:col-span-4 space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" /> Next Best Actions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1.5 text-sm">
              {(() => {
                const acts: { label: string; tab: string; tone: string }[] = [];
                if ((data?.totalOutstanding || 0) > 0) acts.push({ label: `Collect ${inr(data!.totalOutstanding)} due`, tab: 'invoices', tone: 'text-scoring-average' });
                if ((data?.pendingLabs || 0) > 0) acts.push({ label: `${data!.pendingLabs} lab order(s) awaiting results`, tab: 'labs', tone: 'text-scoring-average' });
                if ((data?.pendingConsents || 0) > 0) acts.push({ label: `${data!.pendingConsents} consent(s) unsigned`, tab: 'consents', tone: 'text-scoring-poor' });
                if ((data?.sessionsLeft || 0) > 0) acts.push({ label: `${data!.sessionsLeft} procedure session(s) left`, tab: 'procedures', tone: 'text-foreground' });
                if ((data?.aiSuggestions || 0) > 0) acts.push({ label: `${data!.aiSuggestions} AI plan(s) to review`, tab: 'treatmentplans', tone: 'text-primary' });
                if (data?.lastScan && Date.now() - new Date(data.lastScan.created_at).getTime() > 90 * 864e5) acts.push({ label: 'Last scan over 90 days ago — rescan', tab: 'scans', tone: 'text-foreground' });
                if (!acts.length) return <p className="text-xs text-muted-foreground py-3 text-center">All caught up.</p>;
                return acts.map(a => (
                  <button key={a.label} onClick={() => goTab(a.tab)} className="w-full flex items-center justify-between gap-2 rounded-md px-2 py-1.5 hover:bg-muted text-left">
                    <span className={a.tone}>{a.label}</span>
                    <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                  </button>
                ));
              })()}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Bell className="h-4 w-4 text-muted-foreground" /> Care Status
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-xs text-muted-foreground">
              <div className="flex items-center gap-2"><ListChecks className="h-3.5 w-3.5" /> Care plans: <span className="text-foreground">{data?.activePlans ? `${data.activePlans} active` : 'None active'}</span></div>
              <div className="flex items-center gap-2"><Stethoscope className="h-3.5 w-3.5" /> Lab orders: <span className="text-foreground">{data?.pendingLabs ? `${data.pendingLabs} pending` : 'No pending orders'}</span></div>
              {(data?.noShowRate || 0) > 20 && (
                <div className="flex items-center gap-2 text-scoring-poor"><AlertTriangle className="h-3.5 w-3.5" /> High no-show rate ({data!.noShowRate}%)</div>
              )}
            </CardContent>
          </Card>
        </div>


        {/* Column 3 — Financial Summary */}
        <div className="lg:col-span-3 space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <IndianRupee className="h-4 w-4 text-scoring-excellent" /> Financial Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Total Revenue</span>
                <span className="font-semibold tabular-nums">{inr(data?.totalRevenue || 0)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Outstanding</span>
                <span className="font-semibold tabular-nums text-scoring-average">{inr(data?.totalOutstanding || 0)}</span>
              </div>
              {data?.lastInvoice && (
                <div className="pt-2 border-t border-border/40 text-xs">
                  <p className="text-muted-foreground">Latest invoice</p>
                  <p className="font-mono font-medium truncate">{data.lastInvoice.invoice_number}</p>
                  <Badge variant="outline" className="text-[10px] capitalize mt-1">{data.lastInvoice.payment_status?.replace(/_/g, ' ')}</Badge>
                </div>
              )}
            </CardContent>
          </Card>

          {data && data.procedures.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Procedures Done</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-xs">
                {data.procedures.slice(0, 4).map((p: any) => (
                  <div key={p.id} className="flex items-center justify-between">
                    <span className="truncate">{(p.clinic_procedures as any)?.procedure_name || 'Procedure'}</span>
                    <span className="text-muted-foreground tabular-nums">{p.completed_sessions || 0}/{p.total_sessions || 0}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default PatientDashboardTab;
