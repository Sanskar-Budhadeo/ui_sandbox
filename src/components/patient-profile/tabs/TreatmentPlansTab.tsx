import { useClinic } from '@/hooks/useClinic';
import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { format } from 'date-fns';
import { Plus, Search, Sparkles, CheckCircle2, Circle, CalendarClock, Printer, ClipboardCheck, Eye, Home } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { TreatmentSuggestionModal } from '@/components/doctor/TreatmentSuggestionModal';
import { TreatmentPlanBuilder } from '@/doctor/components/treatment-plans/TreatmentPlanBuilder';
import { TabPager } from '../components/TabListControls';
import { useTablePagination } from '@/hooks/useTablePagination';

interface Props { patientId: string; appointmentId?: string | null; }

type Filter = 'all' | 'active' | 'ai' | 'completed';

const statusColor: Record<string, string> = {
  active: 'bg-scoring-good/10 text-scoring-good',
  completed: 'bg-scoring-excellent/10 text-scoring-excellent',
  paused: 'bg-scoring-average/10 text-scoring-average',
  cancelled: 'bg-muted text-muted-foreground',
  draft: 'bg-muted text-muted-foreground',
  pending: 'bg-scoring-average/10 text-scoring-average',
  approved: 'bg-scoring-excellent/10 text-scoring-excellent',
  rejected: 'bg-scoring-poor/10 text-scoring-poor',
};

const fmt = (d?: string | null) => (d ? format(new Date(d), 'dd MMM yyyy') : '—');
const isDone = (s: any) => s.session_status === 'completed' || !!s.completed_at;

const TreatmentPlansTab: React.FC<Props> = ({ patientId, appointmentId }) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const qc = useQueryClient();
  const { toast } = useToast();
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [planDetail, setPlanDetail] = useState<any | null>(null);
  const [suggestion, setSuggestion] = useState<any | null>(null);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [logging, setLogging] = useState<string | null>(null);

  const queryKey = ['patient-treatment-plans-v3', patientId, clinicId];
  const { data, isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      if (!clinicId) return { plans: [], sessions: [], suggestions: [], patientName: '' };
      const [plansRes, suggestionsRes, nameRes] = await Promise.all([
        supabase
          .from('patient_treatment_plans')
          .select('id, plan_name, plan_type, plan_status, total_sessions, completed_sessions, total_price, paid_amount, start_date, end_date, notes, appointment_id, frequency_days, source_report_type, created_at')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .order('created_at', { ascending: false }),
        supabase
          .from('treatment_suggestions')
          .select('id, patient_id, doctor_id, session_id, plan_name, treatment_type, treatment_context, plan_status, approval_status, start_date, end_date, duration_weeks, created_at, suggested_treatments')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .order('created_at', { ascending: false }),
        supabase.from('profiles').select('full_name').eq('id', patientId).maybeSingle(),
      ]);
      const plans = plansRes.data || [];
      let sessions: any[] = [];
      if (plans.length) {
        const { data: s } = await supabase
          .from('plan_sessions')
          .select('id, plan_id, session_number, session_status, scheduled_date, completed_at, session_notes')
          .in('plan_id', plans.map((p) => p.id))
          .order('session_number');
        sessions = s || [];
      }
      return { plans, sessions, suggestions: suggestionsRes.data || [], patientName: nameRes.data?.full_name || '' };
    },
  });

  const plans = data?.plans || [];
  const suggestions = data?.suggestions || [];
  const sessionsByPlan = useMemo(() => {
    const m: Record<string, any[]> = {};
    (data?.sessions || []).forEach((s) => { (m[s.plan_id] ||= []).push(s); });
    return m;
  }, [data?.sessions]);

  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    const planItems = plans.map((p) => ({ ...p, __kind: 'plan' as const }));
    const aiItems = suggestions.map((s) => ({ ...s, __kind: 'suggestion' as const }));
    let list: any[] =
      filter === 'active' ? planItems.filter((p) => !['completed', 'cancelled'].includes(p.plan_status || '')) :
      filter === 'completed' ? planItems.filter((p) => p.plan_status === 'completed') :
      filter === 'ai' ? aiItems : [...planItems, ...aiItems];
    if (q) list = list.filter((i) => `${i.plan_name || ''} ${i.plan_type || ''} ${i.treatment_type || ''}`.toLowerCase().includes(q));
    return list;
  }, [plans, suggestions, filter, search]);

  const pg = useTablePagination(items, 8);

  const counts = {
    all: plans.length + suggestions.length,
    active: plans.filter((p) => !['completed', 'cancelled'].includes(p.plan_status || '')).length,
    ai: suggestions.length,
    completed: plans.filter((p) => p.plan_status === 'completed').length,
  };

  const progressOf = (p: any) => {
    const ses = sessionsByPlan[p.id] || [];
    const total = p.total_sessions || ses.length || 0;
    const done = ses.length ? ses.filter(isDone).length : p.completed_sessions || 0;
    const next = ses.find((s) => !isDone(s));
    return { total, done, pct: total ? Math.round((done / total) * 100) : 0, next };
  };

  const logSession = async (p: any) => {
    if (!clinicId) return;
    const { data: owner, error: ownerError } = await supabase.from('patient_treatment_plans').select('id').eq('id', p.id).eq('patient_id', patientId).eq('clinic_id', clinicId).maybeSingle();
    if (ownerError || !owner) { toast({ title: 'Plan is not available in this clinic', variant: 'destructive' }); return; }
    const { next, done, total } = progressOf(p);
    setLogging(p.id);
    try {
      if (next) {
        const { error } = await supabase.from('plan_sessions').update({ session_status: 'completed', completed_at: new Date().toISOString() }).eq('id', next.id).eq('plan_id', p.id);
        if (error) throw error;
      }
      const newDone = Math.min(done + 1, total || done + 1);
      const { error: e2 } = await supabase.from('patient_treatment_plans').update({
        completed_sessions: newDone,
        ...(total && newDone >= total ? { plan_status: 'completed' } : {}),
      }).eq('id', p.id).eq('clinic_id', clinicId).eq('patient_id', patientId);
      if (e2) throw e2;
      toast({ title: 'Session logged', description: `${newDone} of ${total || newDone} sessions completed.` });
      qc.invalidateQueries({ queryKey });
    } catch (e: any) {
      toast({ title: 'Could not log session', description: e.message, variant: 'destructive' });
    } finally {
      setLogging(null);
    }
  };

  const printPlan = (p: any) => {
    const ses = sessionsByPlan[p.id] || [];
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(`<html><head><title>${p.plan_name}</title><style>body{font-family:Inter,sans-serif;padding:32px;color:#171717}h1{font-size:20px}table{width:100%;border-collapse:collapse;margin-top:16px}td,th{border:1px solid #e5e5e5;padding:8px;font-size:13px;text-align:left}</style></head><body>
      <h1>${p.plan_name || 'Treatment Plan'}</h1>
      <p>Patient: ${data?.patientName || ''}<br/>Start: ${fmt(p.start_date)} · End: ${fmt(p.end_date)}<br/>Sessions: ${p.total_sessions || ses.length}</p>
      ${p.notes ? `<p><b>Home care / notes:</b> ${p.notes}</p>` : ''}
      <table><tr><th>#</th><th>Scheduled</th><th>Status</th><th>Notes</th></tr>
      ${ses.map((s) => `<tr><td>${s.session_number}</td><td>${fmt(s.scheduled_date)}</td><td>${isDone(s) ? 'Done' : 'Pending'}</td><td>${s.session_notes || ''}</td></tr>`).join('')}
      </table></body></html>`);
    w.document.close();
    w.print();
  };

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading treatment plans...</div>;

  const FILTERS: { key: Filter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'active', label: 'Active Plans' },
    { key: 'ai', label: 'AI Recommendations' },
    { key: 'completed', label: 'Completed' },
  ];

  const detailProg = planDetail ? progressOf(planDetail) : null;
  const detailSessions = planDetail ? sessionsByPlan[planDetail.id] || [] : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold text-foreground">Treatment Plans</h3>
        <Button size="sm" onClick={() => setBuilderOpen(true)}><Plus className="h-4 w-4 mr-1" />Prescribe New Plan</Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => { setFilter(f.key); pg.setCurrentPage(1); }}
            className={`px-3 py-1 rounded-full text-xs border transition-colors ${filter === f.key ? 'bg-primary text-primary-foreground border-primary' : 'bg-background text-muted-foreground border-border hover:bg-muted'}`}
          >
            {f.label} <span className="opacity-70">({counts[f.key]})</span>
          </button>
        ))}
        <div className="relative ml-auto w-full sm:w-56">
          <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => { setSearch(e.target.value); pg.setCurrentPage(1); }} placeholder="Search plans" className="h-8 pl-8 text-xs" />
        </div>
      </div>

      {items.length === 0 && (
        <Card className="border-dashed"><CardContent className="py-10 text-center text-sm text-muted-foreground">
          No treatment plans here yet.
        </CardContent></Card>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {pg.paginatedData.map((it: any) => {
          if (it.__kind === 'suggestion') {
            return (
              <Card key={it.id} className="rounded-2xl border-primary/20 bg-accent/30 cursor-pointer hover:shadow-md transition-shadow" onClick={() => setSuggestion(it)}>
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Sparkles className="h-4 w-4 text-primary shrink-0" />
                      <p className="font-medium text-sm capitalize truncate">{it.plan_name || it.treatment_type?.replace(/_/g, ' ') || 'AI Recommendation'}</p>
                    </div>
                    <Badge variant="outline" className={`text-xs capitalize ${statusColor[it.approval_status] || ''}`}>{it.approval_status || 'pending'}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    AI recommendation · {fmt(it.created_at)}{it.duration_weeks ? ` · ${it.duration_weeks} weeks` : ''}
                  </p>
                  <Button size="sm" variant="outline" className="h-7 text-xs" onClick={(e) => { e.stopPropagation(); setSuggestion(it); }}>
                    <Eye className="h-3.5 w-3.5 mr-1" />{it.approval_status === 'pending' ? 'Review' : 'View'}
                  </Button>
                </CardContent>
              </Card>
            );
          }
          const pr = progressOf(it);
          const linked = appointmentId && it.appointment_id === appointmentId;
          const closed = ['completed', 'cancelled'].includes(it.plan_status || '');
          return (
            <Card key={it.id} className={`rounded-2xl hover:shadow-md transition-shadow ${linked ? 'ring-1 ring-primary/40' : ''}`}>
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{it.plan_name || 'Treatment Plan'}</p>
                    {it.plan_type && <p className="text-xs text-muted-foreground capitalize">{it.plan_type.replace(/_/g, ' ')}</p>}
                  </div>
                  <Badge variant="outline" className={`text-xs capitalize ${statusColor[it.plan_status] || ''}`}>{it.plan_status || 'active'}</Badge>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-foreground">{pr.done} of {pr.total} sessions completed</span>
                    <span className="text-muted-foreground">{pr.pct}%</span>
                  </div>
                  <Progress value={pr.pct} className="h-2" />
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><CalendarClock className="h-3.5 w-3.5" />
                    {pr.next?.scheduled_date ? `Next: ${fmt(pr.next.scheduled_date)}` : closed ? `Ended ${fmt(it.end_date)}` : 'Next visit not scheduled'}
                  </span>
                  {it.notes && <Badge variant="secondary" className="text-[10px] gap-1"><Home className="h-3 w-3" />Home care</Badge>}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setPlanDetail(it)}><Eye className="h-3.5 w-3.5 mr-1" />View Regimen</Button>
                  {!closed && (
                    <Button size="sm" className="h-7 text-xs" disabled={logging === it.id} onClick={() => logSession(it)}>
                      <ClipboardCheck className="h-3.5 w-3.5 mr-1" />{logging === it.id ? 'Saving…' : 'Log Session'}
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => printPlan(it)}><Printer className="h-3.5 w-3.5 mr-1" />Print</Button>
                  {!closed && (
                    <Button size="sm" variant="ghost" className="h-7 text-xs text-destructive" onClick={async () => {
                      if (!window.confirm(`Stop "${it.plan_name || 'this plan'}"? Remaining sessions will not be scheduled.`)) return;
                      const { error } = await supabase.from('patient_treatment_plans').update({ plan_status: 'cancelled', end_date: new Date().toISOString().slice(0, 10) } as any).eq('id', it.id);
                      if (error) { toast({ title: 'Could not stop plan', description: error.message, variant: 'destructive' }); return; }
                      toast({ title: 'Treatment plan stopped' });
                      qc.invalidateQueries({ queryKey });
                    }}>Stop plan</Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
      <TabPager currentPage={pg.currentPage} pageSize={pg.pageSize} totalItems={pg.totalItems} onPageChange={pg.setCurrentPage} />

      <Sheet open={!!planDetail} onOpenChange={(o) => !o && setPlanDetail(null)}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          {planDetail && detailProg && (
            <>
              <SheetHeader>
                <SheetTitle>{planDetail.plan_name || 'Treatment Plan'}</SheetTitle>
                <SheetDescription>{fmt(planDetail.start_date)} → {fmt(planDetail.end_date)}</SheetDescription>
              </SheetHeader>
              <div className="mt-4 space-y-5">
                <div className="space-y-1">
                  <div className="flex justify-between text-sm"><span>{detailProg.done} of {detailProg.total} sessions</span><span className="text-muted-foreground">{detailProg.pct}%</span></div>
                  <Progress value={detailProg.pct} className="h-2" />
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground mb-2">Sessions</p>
                  {detailSessions.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No sessions scheduled yet.</p>
                  ) : (
                    <ul className="space-y-2">
                      {detailSessions.map((s) => (
                        <li key={s.id} className="flex items-start gap-2 text-sm">
                          {isDone(s) ? <CheckCircle2 className="h-4 w-4 text-primary mt-0.5" /> : <Circle className="h-4 w-4 text-muted-foreground mt-0.5" />}
                          <div>
                            <p>Session {s.session_number} <span className="text-xs text-muted-foreground">· {isDone(s) ? `Done ${fmt(s.completed_at)}` : s.scheduled_date ? `Scheduled ${fmt(s.scheduled_date)}` : 'Pending'}</span></p>
                            {s.session_notes && <p className="text-xs text-muted-foreground">{s.session_notes}</p>}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground mb-2">Home care & notes</p>
                  <p className="text-sm whitespace-pre-wrap">{planDetail.notes || 'None recorded.'}</p>
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-xl bg-muted p-3"><p className="text-xs text-muted-foreground">Total</p><p className="font-medium">₹{Number(planDetail.total_price || 0).toLocaleString()}</p></div>
                  <div className="rounded-xl bg-muted p-3"><p className="text-xs text-muted-foreground">Paid</p><p className="font-medium">₹{Number(planDetail.paid_amount || 0).toLocaleString()}</p></div>
                </div>
                {planDetail.source_report_type && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1"><Sparkles className="h-3.5 w-3.5 text-primary" />Based on {planDetail.source_report_type.replace(/_/g, ' ')} AI report</p>
                )}
                <div className="flex gap-2">
                  {!['completed', 'cancelled'].includes(planDetail.plan_status || '') && (
                    <Button size="sm" onClick={() => logSession(planDetail)} disabled={logging === planDetail.id}><ClipboardCheck className="h-4 w-4 mr-1" />Log Session</Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => printPlan(planDetail)}><Printer className="h-4 w-4 mr-1" />Print Plan</Button>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <TreatmentSuggestionModal
        open={!!suggestion}
        onOpenChange={(o) => !o && setSuggestion(null)}
        suggestion={suggestion}
        readOnly={suggestion?.approval_status !== 'pending'}
        onApprove={() => { setSuggestion(null); qc.invalidateQueries({ queryKey }); }}
        onReject={() => { setSuggestion(null); qc.invalidateQueries({ queryKey }); }}
        onModify={() => setSuggestion(null)}
      />

      <TreatmentPlanBuilder
        open={builderOpen}
        onOpenChange={setBuilderOpen}
        patientId={patientId}
        patientName={data?.patientName || ''}
        onPlanCreated={() => qc.invalidateQueries({ queryKey })}
      />
    </div>
  );
};

export default TreatmentPlansTab;
