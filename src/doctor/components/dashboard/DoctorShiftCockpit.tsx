import { useClinic } from '@/hooks/useClinic';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { format, differenceInMinutes, startOfDay, endOfDay } from 'date-fns';
import {
  Users,
  Hourglass,
  Stethoscope,
  Bot,
  AlertTriangle,
  FileSignature,
  Eye,
  ScanFace,
  UserPlus,
  PlayCircle,
  CheckCircle2,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { Button } from '@/components/ui/button';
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
        .in('doctor_id', doctorIds)
        .eq('clinic_id', clinicId)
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
  const counts = useMemo(
    () => ({
      all: list.length,
      waiting: list.filter((a) => bucket(a.status) === 'waiting').length,
      consult: list.filter((a) => bucket(a.status) === 'consult').length,
      done: list.filter((a) => bucket(a.status) === 'done').length,
    }),
    [list]
  );
  const shown = filter === 'all' ? list : list.filter((a) => bucket(a.status) === filter);
  const allergyRows = list.filter((a) => data?.allergies.has(a.patient_id));
  const name = user?.user_metadata?.full_name || 'Doctor';
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const metrics = [
    { label: 'Total today', value: counts.all, icon: Users, accent: 'text-neutral-900 bg-[#FAF8F4] border border-neutral-200/80' },
    { label: 'Waiting in clinic', value: counts.waiting, icon: Hourglass, accent: 'text-amber-700 bg-amber-50 border border-amber-200/60' },
    { label: 'In consultation', value: counts.consult, icon: Stethoscope, accent: 'text-[#1B4332] bg-[#EAF2EE] border border-[#1B4332]/15' },
    { label: 'AI reviews', value: data?.ai.length || 0, icon: Bot, accent: 'text-neutral-900 bg-neutral-100 border border-neutral-200/80' },
  ];

  const getStatusStyle = (status: string, b: QueueFilter) => {
    if (b === 'waiting') return 'bg-amber-50 text-amber-800 border-amber-200/80';
    if (b === 'consult') return 'bg-[#EAF2EE] text-[#1B4332] border-[#1B4332]/20';
    if (b === 'done') return 'bg-emerald-50 text-emerald-800 border-emerald-200/70';
    if (status === 'confirmed') return 'bg-sky-50 text-sky-800 border-sky-200/70';
    return 'bg-neutral-100 text-neutral-700 border-neutral-200';
  };

  return (
    <div className="space-y-4 pb-20 md:pb-4">
      {/* Crisp White Header + Actions */}
      <section className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1B4332]">
            {format(new Date(), 'EEEE, d MMM')}
          </p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-neutral-950">
            {greet}, <span className="text-[#1B4332]">{name}</span>
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-neutral-500">
            {counts.all} appointments · {counts.waiting} waiting · {data?.ai.length || 0} scans awaiting approval
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            size="sm"
            variant="outline"
            className="h-9 rounded-lg border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 hover:shadow-sm transition-all duration-150 text-xs font-medium"
            onClick={() => navigate('/doctor/calendar')}
          >
            <UserPlus className="mr-1.5 h-3.5 w-3.5" />
            Log walk-in
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-9 rounded-lg border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 hover:shadow-sm transition-all duration-150 text-xs font-medium"
            onClick={() => navigate('/doctor/approvals')}
          >
            <ScanFace className="mr-1.5 h-3.5 w-3.5" />
            Review scans
          </Button>
          <Button
            size="sm"
            className="h-9 px-4 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 hover:shadow-md hover:-translate-y-[0.5px] active:translate-y-0 transition-all duration-150 text-xs font-semibold shadow-sm"
            onClick={() => navigate('/doctor/dermasheet')}
          >
            <PlayCircle className="mr-1.5 h-3.5 w-3.5" />
            Start consultation
          </Button>
        </div>
      </section>

      {/* Compact 4-Metric Strip */}
      <section className="rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-neutral-100">
          {metrics.map((m) => (
            <div key={m.label} className="flex items-center gap-3 px-4 py-3">
              <div className={cn('rounded-lg p-2 shrink-0', m.accent)}>
                <m.icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xl font-bold leading-none text-neutral-950 tabular-nums">
                  {isLoading ? '–' : m.value}
                </div>
                <div className="mt-1 text-xs font-medium text-neutral-500 truncate">{m.label}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Main Content: Live Queue (left) + Attention Panel (right) */}
      <div className="grid gap-4 lg:grid-cols-12 items-start">
        {/* Live queue */}
        <section className="lg:col-span-8 rounded-2xl border border-neutral-200 bg-white shadow-[0_1px_4px_rgba(0,0,0,0.03)] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-neutral-200">
            <div>
              <h2 className="text-sm font-semibold text-neutral-950">Today's live queue</h2>
              <p className="text-xs text-neutral-500">Quickly open a patient's DermaSheet or full profile</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {([
                ['all', 'All'],
                ['waiting', 'Waiting'],
                ['consult', 'In consult'],
                ['done', 'Completed'],
              ] as const).map(([k, l]) => {
                const active = filter === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setFilter(k)}
                    className={cn(
                      'rounded-lg px-2.5 py-1 text-xs font-medium transition-all duration-150 tabular-nums',
                      active
                        ? 'bg-neutral-950 text-white shadow-sm hover:bg-neutral-800'
                        : 'bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 hover:shadow-sm'
                    )}
                  >
                    {l} ({counts[k]})
                  </button>
                );
              })}
            </div>
          </div>

          <div className="divide-y divide-neutral-100">
            {isLoading && (
              <div className="p-4 space-y-2">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-14 animate-pulse rounded-xl bg-neutral-100" />
                ))}
              </div>
            )}
            {!isLoading && shown.length === 0 && (
              <div className="p-6">
                <div className="rounded-xl border border-dashed border-neutral-200 bg-[#FAF8F4]/50 p-6 text-center text-xs text-neutral-500">
                  No patients in this list right now.
                </div>
              </div>
            )}
            {shown.map((a) => {
              const b = bucket(a.status);
              const wait = b === 'waiting' && a.checked_in_at ? differenceInMinutes(new Date(), new Date(a.checked_in_at)) : null;
              const hasAllergy = data?.allergies.has(a.patient_id);
              const statusLabel = b === 'waiting' ? `Waiting${wait !== null ? ` ${wait}m` : ''}` : a.status.replace(/_/g, ' ');
              return (
                <div
                  key={a.id}
                  className="flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between hover:bg-neutral-50/80 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-[70px] shrink-0 text-xs font-semibold text-neutral-700 tabular-nums">
                      {format(new Date(a.appointment_date), 'h:mm a')}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="truncate font-semibold text-neutral-950">
                          {data?.names.get(a.patient_id) || 'Patient'}
                        </span>
                        {hasAllergy && (
                          <span title="Allergy flagged" className="inline-flex items-center shrink-0">
                            <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                        <span className="truncate capitalize">
                          {(a.visit_type || a.appointment_type || '').replace(/_/g, ' ')}
                        </span>
                        <span
                          className={cn(
                            'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize border',
                            getStatusStyle(a.status, b)
                          )}
                        >
                          {statusLabel}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 pl-[82px] sm:pl-0">
                    {b !== 'done' && (
                      <Button
                        size="sm"
                        className="h-8 px-3 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 hover:shadow-md hover:-translate-y-[0.5px] active:translate-y-0 transition-all duration-150 text-xs font-semibold"
                        onClick={() => navigate(`/doctor/case-sheet/${a.patient_id}`)}
                      >
                        <Stethoscope className="mr-1.5 h-3.5 w-3.5" />
                        DermaSheet
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 px-3 rounded-lg border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 hover:shadow-sm transition-all duration-150 text-xs font-medium"
                      onClick={() => navigate(`/doctor/patient/${a.patient_id}`)}
                    >
                      <Eye className="mr-1.5 h-3.5 w-3.5" />
                      Profile
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Attention Panel */}
        <section className="lg:col-span-4 space-y-3">
          <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-neutral-950">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              Allergies in today's list
            </h3>
            {allergyRows.length === 0 ? (
              <p className="text-xs text-neutral-500">No allergies flagged for today's patients.</p>
            ) : (
              <ul className="space-y-1.5">
                {allergyRows.slice(0, 6).map((a) => (
                  <li
                    key={a.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-destructive/5 px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-medium text-neutral-950">{data?.names.get(a.patient_id)}</span>
                    <span className="truncate text-destructive">{data?.allergies.get(a.patient_id)?.join(', ')}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-neutral-950">
              <Bot className="h-4 w-4 text-neutral-900" />
              AI treatment plans pending
            </h3>
            {(data?.ai.length || 0) === 0 ? (
              <p className="text-xs text-neutral-500">Nothing waiting for your sign-off.</p>
            ) : (
              <>
                <ul className="mb-3 space-y-1.5 text-xs">
                  {data!.ai.slice(0, 4).map((s: any) => (
                    <li key={s.id} className="flex justify-between">
                      <span className="font-medium text-neutral-900">{data!.names.get(s.patient_id) || 'Patient'}</span>
                      <span className="text-neutral-500">{format(new Date(s.created_at), 'd MMM')}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  size="sm"
                  className="w-full h-8 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 hover:shadow-md transition-all duration-150 text-xs font-semibold"
                  onClick={() => navigate('/doctor/approvals')}
                >
                  Review &amp; approve ({data!.ai.length})
                </Button>
              </>
            )}
          </div>

          <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-neutral-950">
              <FileSignature className="h-4 w-4 text-neutral-900" />
              Consultations to wrap up
            </h3>
            {counts.consult === 0 ? (
              <p className="flex items-center gap-1.5 text-xs text-neutral-500">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#1B4332]" />
                All consultations closed.
              </p>
            ) : (
              <p className="text-xs text-neutral-600">
                {counts.consult} patient{counts.consult > 1 ? 's are' : ' is'} still in consultation — complete the case sheet to close.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
