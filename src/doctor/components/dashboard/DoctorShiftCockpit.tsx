import { useClinic } from '@/hooks/useClinic';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { format, differenceInMinutes, startOfDay, endOfDay } from 'date-fns';
import { Users, Hourglass, Stethoscope, Bot, AlertTriangle, FileSignature, Eye, ScanFace, UserPlus, PlayCircle, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type QueueFilter = 'all' | 'waiting' | 'consult' | 'done';

const WAITING = ['checked_in', 'arrived', 'waiting'];
const CONSULT = ['in_progress', 'in_consultation'];
const DONE = ['completed'];

const bucket = (s: string): QueueFilter =>
  WAITING.includes(s) ? 'waiting' : CONSULT.includes(s) ? 'consult' : DONE.includes(s) ? 'done' : 'all';

export function DoctorShiftCockpit({ selectedBranchId = 'all' }: { selectedBranchId?: string }) {
  const { user, doctorProfile } = useDoctorAuth();
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const navigate = useNavigate();
  const [filter, setFilter] = useState<QueueFilter>('all');
  const doctorIds = [user?.id, (doctorProfile as any)?.id].filter(Boolean) as string[];

  const { data, isLoading } = useQuery({
    queryKey: ['doctor-shift-cockpit', doctorIds.join(','), selectedBranchId, clinicId],
    enabled: doctorIds.length > 0 && !!clinicId && !!user,
    refetchInterval: 60_000,
    queryFn: async () => {
      if (!clinicId || !user) return { list: [], names: new Map<string, string>(), allergies: new Map<string, string[]>(), ai: [] };
      const now = new Date();
      let q = supabase
        .from('appointments')
        .select('id, patient_id, appointment_date, appointment_type, status, checked_in_at, consultation_started_at, visit_type, branch_id')
        .in('doctor_id', doctorIds).eq('clinic_id', clinicId)
        .is('deleted_at', null)
        .gte('appointment_date', startOfDay(now).toISOString())
        .lte('appointment_date', endOfDay(now).toISOString())
        .not('status', 'in', '(cancelled)')
        .order('appointment_date');
      if (selectedBranchId && selectedBranchId !== 'all') q = q.eq('branch_id', selectedBranchId);
      const { data: appts } = await q;
      const list = appts || [];
      const pids = [...new Set(list.map((a) => a.patient_id))];

      const [profilesRes, skinRes, aiRes] = await Promise.all([
        pids.length ? supabase.from('profiles').select('id, full_name').in('id', pids) : Promise.resolve({ data: [] as any[] }),
        pids.length ? (supabase as any).from('patient_skin_profiles').select('patient_id, known_allergies').in('patient_id', pids).eq('clinic_id', clinicId) : Promise.resolve({ data: [] as any[] }),
        supabase.from('treatment_suggestions').select('id, patient_id, created_at').eq('doctor_id', user.id).eq('clinic_id', clinicId).eq('approval_status', 'pending').order('created_at', { ascending: false }).limit(20),
      ]);
      const aiPids = [...new Set((aiRes.data || []).map((s: any) => s.patient_id).filter(Boolean))].filter((id) => !pids.includes(id));
      const extra = aiPids.length ? (await supabase.from('profiles').select('id, full_name').in('id', aiPids)).data || [] : [];
      const names = new Map<string, string>([...(profilesRes.data || []), ...extra].map((p: any) => [p.id, p.full_name || 'Patient']));
      const allergies = new Map<string, string[]>();
      (skinRes.data || []).forEach((s: any) => s.known_allergies?.length && allergies.set(s.patient_id, s.known_allergies));
      return { list, names, allergies, ai: aiRes.data || [] };
    },
  });

  const list = data?.list || [];
  const counts = useMemo(() => ({
    all: list.length,
    waiting: list.filter((a) => bucket(a.status) === 'waiting').length,
    consult: list.filter((a) => bucket(a.status) === 'consult').length,
    done: list.filter((a) => bucket(a.status) === 'done').length,
  }), [list]);
  const shown = filter === 'all' ? list : list.filter((a) => bucket(a.status) === filter);
  const allergyRows = list.filter((a) => data?.allergies.has(a.patient_id));
  const name = user?.user_metadata?.full_name || 'Doctor';
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const pills = [
    { label: 'Total today', value: counts.all, icon: Users },
    { label: 'Waiting in clinic', value: counts.waiting, icon: Hourglass },
    { label: 'In consultation', value: counts.consult, icon: Stethoscope },
    { label: 'AI reviews', value: data?.ai.length || 0, icon: Bot },
  ];

  return (
    <div className="space-y-5 pb-20 md:pb-4">
      {/* Noir hero */}
      <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
        className="relative overflow-hidden rounded-2xl bg-[#0a0a0a] p-5 md:p-6">
        <div className="pointer-events-none absolute -top-16 -right-10 h-56 w-56 rounded-full bg-emerald-500/20 blur-3xl animate-pulse" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-40 w-40 rounded-full bg-emerald-500/10 blur-2xl animate-pulse" style={{ animationDelay: '1s' }} />
        <div className="relative flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-body-xs uppercase tracking-[0.3em] text-emerald-400">{format(new Date(), 'EEEE, d MMM')}</p>
            <h1 className="mt-1 text-2xl md:text-3xl font-semibold text-primary-foreground">
              {greet}, <span className="text-emerald-400">{name}</span>
            </h1>
            <p className="mt-1 text-sm text-primary-foreground/60">
              {counts.all} appointments · {counts.waiting} waiting · {data?.ai.length || 0} scans awaiting approval
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => navigate('/doctor/dermasheet')}><PlayCircle className="mr-1.5 h-4 w-4" />Start consultation</Button>
            <Button size="sm" variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 hover:text-emerald-400" onClick={() => navigate('/doctor/calendar')}><UserPlus className="mr-1.5 h-4 w-4" />Log walk-in</Button>
            <Button size="sm" variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 hover:text-emerald-400" onClick={() => navigate('/doctor/approvals')}><ScanFace className="mr-1.5 h-4 w-4" />Review scans</Button>
          </div>
        </div>
        <div className="relative mt-5 grid grid-cols-2 gap-2 lg:grid-cols-4">
          {pills.map((p, i) => (
            <motion.div key={p.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.05 }}
              className="flex items-center gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2.5">
              <p.icon className="h-4 w-4 text-emerald-400" />
              <div>
                <div className="text-xl font-semibold leading-none text-primary-foreground">{isLoading ? '–' : p.value}</div>
                <div className="mt-1 text-body-xs text-primary-foreground/60">{p.label}</div>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.section>

      <div className="grid gap-4 lg:grid-cols-5">
        {/* Live queue */}
        <section className="lg:col-span-3 rounded-2xl border border-border/50 bg-card p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground">Today's live queue</h2>
            <div className="flex flex-wrap gap-1">
              {([['all', 'All'], ['waiting', 'Waiting'], ['consult', 'In consult'], ['done', 'Completed']] as const).map(([k, l]) => (
                <button key={k} onClick={() => setFilter(k)}
                  className={cn('rounded-full px-3 py-1 text-xs transition-colors', filter === k ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground')}>
                  {l} ({counts[k]})
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            {isLoading && [...Array(3)].map((_, i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />)}
            {!isLoading && shown.length === 0 && (
              <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No patients in this list right now.</div>
            )}
            {shown.map((a) => {
              const b = bucket(a.status);
              const wait = b === 'waiting' && a.checked_in_at ? differenceInMinutes(new Date(), new Date(a.checked_in_at)) : null;
              const hasAllergy = data?.allergies.has(a.patient_id);
              return (
                <div key={a.id} className="flex flex-col gap-2 rounded-xl border border-border/60 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-medium text-muted-foreground">{format(new Date(a.appointment_date), 'h:mm a')}</span>
                      <span className="truncate font-semibold text-foreground">{data?.names.get(a.patient_id) || 'Patient'}</span>
                      {hasAllergy && <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-destructive" />}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="truncate capitalize">{(a.visit_type || a.appointment_type || '').replace(/_/g, ' ')}</span>
                      <Badge variant={b === 'waiting' ? 'default' : 'secondary'} className="h-5 text-[10px] capitalize">
                        {b === 'waiting' ? `Waiting${wait !== null ? ` ${wait}m` : ''}` : a.status.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    {b !== 'done' && (
                      <Button size="sm" className="h-8" onClick={() => navigate(`/doctor/case-sheet/${a.patient_id}`)}>
                        <Stethoscope className="mr-1 h-3.5 w-3.5" />DermaSheet
                      </Button>
                    )}
                    <Button size="sm" variant="outline" className="h-8" onClick={() => navigate(`/doctor/patient/${a.patient_id}`)}>
                      <Eye className="mr-1 h-3.5 w-3.5" />Profile
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Alerts */}
        <section className="lg:col-span-2 space-y-4">
          <div className="rounded-2xl border border-border/50 bg-card p-4 shadow-sm">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground"><AlertTriangle className="h-4 w-4 text-destructive" />Allergies in today's list</h3>
            {allergyRows.length === 0 ? <p className="text-xs text-muted-foreground">No allergies flagged for today's patients.</p> : (
              <ul className="space-y-1.5">{allergyRows.slice(0, 6).map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2 rounded-lg bg-destructive/5 px-2.5 py-1.5 text-xs">
                  <span className="font-medium text-foreground">{data?.names.get(a.patient_id)}</span>
                  <span className="truncate text-destructive">{data?.allergies.get(a.patient_id)?.join(', ')}</span>
                </li>))}</ul>
            )}
          </div>
          <div className="rounded-2xl border border-border/50 bg-card p-4 shadow-sm">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground"><Bot className="h-4 w-4 text-primary" />AI treatment plans pending</h3>
            {(data?.ai.length || 0) === 0 ? <p className="text-xs text-muted-foreground">Nothing waiting for your sign-off.</p> : (
              <>
                <ul className="mb-3 space-y-1 text-xs">{data!.ai.slice(0, 4).map((s: any) => (
                  <li key={s.id} className="flex justify-between"><span className="text-foreground">{data!.names.get(s.patient_id) || 'Patient'}</span><span className="text-muted-foreground">{format(new Date(s.created_at), 'd MMM')}</span></li>))}</ul>
                <Button size="sm" className="w-full" onClick={() => navigate('/doctor/approvals')}>Review & approve ({data!.ai.length})</Button>
              </>
            )}
          </div>
          <div className="rounded-2xl border border-border/50 bg-card p-4 shadow-sm">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground"><FileSignature className="h-4 w-4 text-primary" />Consultations to wrap up</h3>
            {counts.consult === 0 ? <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><CheckCircle2 className="h-3.5 w-3.5 text-primary" />All consultations closed.</p> :
              <p className="text-xs text-muted-foreground">{counts.consult} patient{counts.consult > 1 ? 's are' : ' is'} still in consultation — complete the case sheet to close.</p>}
          </div>
        </section>
      </div>
    </div>
  );
}
