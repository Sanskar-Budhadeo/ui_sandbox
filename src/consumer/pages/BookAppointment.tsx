import { useState, useEffect, useMemo, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  MapPin, CheckCircle, Building2, ChevronRight, ChevronLeft, Stethoscope, Video,
  RotateCw, Calendar as CalIcon, Clock, Sparkles, Send, Loader2, ArrowRight,
  RefreshCw, Sun, Sunrise, Sunset, SkipForward,
} from 'lucide-react';
import { format, addDays, isSameDay, startOfDay } from 'date-fns';
import { MobilePageTemplate } from '@/components/mobile/MobilePageTemplate';
import { MobileCard, MobileEmptyState } from '@/components/ui/mobile-card';
import { cn } from '@/lib/utils';
import {
  useDoctorAvailability,
  useDoctorDayOffMap,
} from '@/consumer/hooks/useDoctorAvailability';
import type { SlotInfo } from '@/consumer/utils/availability';
import { useFamily } from '@/consumer/context/FamilyContext';

interface Clinic {
  id: string;
  clinic_name: string;
  address: string | null;
  clinic_logo_url?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}
interface Branch {
  id: string;
  branch_name: string;
  address: string | null;
  is_active: boolean;
}
interface Doctor {
  id: string;
  full_name: string;
  specialization: string | null;
  avatar_url?: string | null;
}
interface QA { question: string; answer: string; skipped?: boolean; answered_at?: string }

type VisitType = 'in_clinic' | 'tele_consultation' | 'follow_up';

const VISIT_TYPES: { id: VisitType; label: string; description: string; icon: any }[] = [
  { id: 'in_clinic', label: 'In-clinic', description: 'See your doctor at the clinic', icon: Stethoscope },
  { id: 'tele_consultation', label: 'Tele consultation', description: 'Video call from home', icon: Video },
  { id: 'follow_up', label: 'Follow-up', description: 'Quick check after a previous visit', icon: RotateCw },
];

const REASON_CHIPS = ['Acne', 'Hair loss', 'Skin check', 'Pigmentation', 'Itching/Rash', 'Follow-up'];

const groupSlots = (slots: SlotInfo[]) => {
  const groups: { label: string; Icon: typeof Sun; items: SlotInfo[] }[] = [
    { label: 'Morning', Icon: Sunrise, items: [] },
    { label: 'Afternoon', Icon: Sun, items: [] },
    { label: 'Evening', Icon: Sunset, items: [] },
  ];
  slots.forEach((s) => {
    const h = s.start.getHours();
    if (h < 12) groups[0].items.push(s);
    else if (h < 17) groups[1].items.push(s);
    else groups[2].items.push(s);
  });
  return groups.filter((g) => g.items.length > 0);
};

export const BookAppointment = () => {
  const { user } = useAuth();
  const { activePatientId } = useFamily();

  const [loading, setLoading] = useState(true);
  const [success, setSuccess] = useState(false);

  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [selectedClinicId, setSelectedClinicId] = useState<string>('');
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');

  const [visitType, setVisitType] = useState<VisitType>('in_clinic');
  const [reason, setReason] = useState<string>('');
  const [reasonText, setReasonText] = useState<string>('');

  const [pickedDate, setPickedDate] = useState<Date | null>(null);
  const [pickedTime, setPickedTime] = useState<string>('');
  const [conflictedSlots, setConflictedSlots] = useState<Set<number>>(new Set());

  const [clinicSheetOpen, setClinicSheetOpen] = useState(false);
  const [slotSheetOpen, setSlotSheetOpen] = useState(false);
  const [intakeSheetOpen, setIntakeSheetOpen] = useState(false);

  // AI intake state
  const [intakeHistory, setIntakeHistory] = useState<QA[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState<string>('');
  const [intakeAnswer, setIntakeAnswer] = useState<string>('');
  const [intakeLoading, setIntakeLoading] = useState(false);
  const [intakeDone, setIntakeDone] = useState(false);
  const [intakeSummary, setIntakeSummary] = useState<any>(null);

  const [submitting, setSubmitting] = useState(false);

  // Wizard step (1..5)
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const userTouchedStep2 = useRef(false);

  const selectedClinic = useMemo(
    () => clinics.find(c => c.id === selectedClinicId),
    [clinics, selectedClinicId],
  );
  const selectedDoctor = useMemo(
    () => doctors.find(d => d.id === selectedDoctorId),
    [doctors, selectedDoctorId],
  );

  // Fetch clinics
  useEffect(() => {
    const run = async () => {
      if (!user?.id) return;
      setLoading(true);
      try {
        const { data: rels } = await supabase
          .from('clinic_patient_relationships')
          .select('clinic_id, clinics(id, clinic_name, address, clinic_logo_url)')
          .eq('patient_id', activePatientId)
          .eq('relationship_status', 'active');
        const list = (rels?.map((r: any) => r.clinics).filter(Boolean) ?? []) as Clinic[];
        // dedupe
        const seen = new Set();
        const dedup = list.filter(c => (seen.has(c.id) ? false : (seen.add(c.id), true)));
        setClinics(dedup);
        if (dedup[0]) setSelectedClinicId(dedup[0].id);
      } finally {
        setLoading(false);
      }
    };
    run();
  }, [activePatientId]);

  // Fetch branches + doctors when clinic changes
  useEffect(() => {
    const run = async () => {
      if (!selectedClinicId) return;
      const [{ data: br }, { data: docs }] = await Promise.all([
        supabase
          .from('clinic_branches')
          .select('id, branch_name, address, is_active')
          .eq('clinic_id', selectedClinicId)
          .eq('is_active', true)
          .order('branch_name'),
        supabase
          .from('doctor_profiles')
          .select('id, user_id, specialization')
          .eq('clinic_id', selectedClinicId)
          .eq('is_verified', true),
      ]);
      const branchList = (br ?? []) as Branch[];
      setBranches(branchList);
      setSelectedBranchId(branchList[0]?.id ?? '');
      const userIds = (docs ?? []).map((d: any) => d.user_id).filter(Boolean);
      const { data: profs } = userIds.length
        ? await supabase.from('profiles').select('id, full_name').in('id', userIds)
        : { data: [] as any[] };
      const nameMap = new Map((profs ?? []).map((p: any) => [p.id, p.full_name]));
      const docList: Doctor[] = (docs ?? [])
        .filter((d: any) => d.user_id)
        .map((d: any) => ({
          id: d.user_id, // appointments.doctor_id references the user id
          specialization: d.specialization,
          full_name: nameMap.get(d.user_id) ?? 'Doctor',
          avatar_url: null,
        }));
      setDoctors(docList);
      if (docList[0]) setSelectedDoctorId(docList[0].id);
    };
    run();
  }, [selectedClinicId]);

  const dates = useMemo(
    () => Array.from({ length: 14 }, (_, i) => addDays(startOfDay(new Date()), i)),
    [],
  );

  const availability = useDoctorAvailability({
    doctorId: selectedDoctorId || null,
    branchId: selectedBranchId || null,
    date: slotSheetOpen ? pickedDate : null,
  });
  const { offDates, reasonByDate } = useDoctorDayOffMap(
    selectedDoctorId || null,
    selectedBranchId || null,
    14,
  );
  const groupedSlots = useMemo(() => groupSlots(availability.slots), [availability.slots]);

  const finalReason = reason || reasonText || '';
  const canConfirm = selectedClinicId && selectedDoctorId && pickedDate && pickedTime;

  // ---- AI intake helpers ----
  const startIntake = async () => {
    if (!finalReason) {
      toast.error('Please add a reason for your visit first');
      return;
    }
    setIntakeSheetOpen(true);
    setIntakeHistory([]);
    setIntakeDone(false);
    setIntakeSummary(null);
    setCurrentQuestion('');
    await fetchNextQuestion([]);
  };

  const fetchNextQuestion = async (history: QA[]) => {
    setIntakeLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('previsit-intake', {
        body: { action: 'next_question', reason: finalReason, visit_type: visitType, history },
      });
      if (error) throw error;
      if (data?.done) {
        setIntakeDone(true);
        await summarize(history);
      } else if (data?.question) {
        setCurrentQuestion(data.question);
      }
    } catch (e: any) {
      toast.error('Could not load next question');
      console.error(e);
    } finally {
      setIntakeLoading(false);
    }
  };

  const submitAnswer = async (skip = false) => {
    if (!currentQuestion) return;
    const next: QA[] = [
      ...intakeHistory,
      {
        question: currentQuestion,
        answer: skip ? '' : intakeAnswer.trim(),
        skipped: !!skip,
        answered_at: new Date().toISOString(),
      },
    ];
    setIntakeHistory(next);
    setIntakeAnswer('');
    setCurrentQuestion('');
    if (next.length >= 5) {
      setIntakeDone(true);
      await summarize(next);
    } else {
      await fetchNextQuestion(next);
    }
  };

  const summarize = async (history: QA[]) => {
    setIntakeLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('previsit-intake', {
        body: { action: 'summarize', reason: finalReason, visit_type: visitType, history },
      });
      if (error) throw error;
      setIntakeSummary(data);
    } catch (e) {
      console.error(e);
    } finally {
      setIntakeLoading(false);
    }
  };

  // ---- Confirm booking ----
  const handleConfirm = async () => {
    if (!canConfirm || !user?.id) return;
    setSubmitting(true);
    try {
      const [hh, mm] = pickedTime.split(':').map(Number);
      const dt = new Date(pickedDate!);
      dt.setHours(hh, mm, 0, 0);

      const { data, error } = await supabase.functions.invoke('book-appointment-slot', {
        body: {
          mode: 'create',
          patientId: activePatientId,
          clinicId: selectedClinicId,
          branchId: selectedBranchId,
          doctorId: selectedDoctorId,
          visitType,
          reason: finalReason,
          slotStart: dt.toISOString(),
          durationMinutes: 30,
          previsitPayload: intakeHistory.length
            ? {
                qa: intakeHistory,
                summary: intakeSummary?.summary_md ?? null,
                structured: intakeSummary ?? {},
              }
            : null,
        },
      });

      if (error) {
        const ctx: any = (error as any).context;
        let payload: any = null;
        try { payload = await ctx?.json?.(); } catch {}
        if (payload?.error === 'slot_unavailable') {
          setConflictedSlots(prev => new Set(prev).add(dt.getTime()));
          setPickedTime('');
          availability.refetch();
          setSlotSheetOpen(true);
          toast.error(payload.reason || 'This slot was just taken — please pick another.');
          return;
        }
        throw new Error(payload?.error || error.message || 'Could not book');
      }
      if (data?.error) throw new Error(data.error);

      setSuccess(true);
      toast.success('Appointment booked!');
    } catch (e: any) {
      toast.error(e?.message ?? 'Could not book');
    } finally {
      setSubmitting(false);
    }
  };

  // ---- Render ----
  const resetBooking = () => {
    setSuccess(false);
    setStep(1);
    setPickedDate(null);
    setPickedTime('');
    setReason('');
    setReasonText('');
    setIntakeHistory([]);
    setIntakeSummary(null);
    setIntakeDone(false);
    setCurrentQuestion('');
  };

  // Per-step validity (computed before any early returns so hook order stays stable)
  const step1Valid = !!visitType;
  // Branch is required only when the clinic has more than one branch
  const branchSatisfied = branches.length <= 1 || !!selectedBranchId;
  const step2Valid = !!selectedClinicId && branchSatisfied;
  const step3Valid = !!selectedDoctorId;
  const step4Valid = !!finalReason && !!pickedDate && !!pickedTime;

  // Auto-advance to Step 3 only when the user actively changes selection on Step 2
  // (not when landing on it via Back from Step 3).
  // IMPORTANT: this hook must run on every render — keep it above the early
  // returns below, otherwise React throws "Rendered fewer hooks than expected"
  // (minified error #300) the moment `success` flips to true.
  useEffect(() => {
    if (step !== 2 || !step2Valid) return;
    if (!userTouchedStep2.current) return;
    const t = setTimeout(() => {
      userTouchedStep2.current = false;
      setStep(3);
    }, 250);
    return () => clearTimeout(t);
  }, [step, step2Valid, selectedClinicId, selectedBranchId]);

  if (success) {
    return (
      <MobilePageTemplate>
        <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4 px-4">
          <div className="p-4 rounded-full bg-scoring-excellent/15">
            <CheckCircle className="h-16 w-16 text-scoring-excellent" />
          </div>
          <h2 className="text-2xl font-bold text-foreground">You're all set!</h2>
          <p className="text-muted-foreground text-center text-sm">
            {format(pickedDate!, 'EEE, MMM d')} at {pickedTime}<br />
            with {selectedDoctor?.full_name}
          </p>
          {intakeHistory.length > 0 && (
            <Badge variant="secondary" className="gap-1">
              <Sparkles className="h-3 w-3" /> Pre-visit notes shared with doctor
            </Badge>
          )}
          <Button onClick={resetBooking}>Book another</Button>
        </div>
      </MobilePageTemplate>
    );
  }

  if (clinics.length === 0 && !loading) {
    return (
      <MobilePageTemplate>
        <MobileEmptyState
          icon={<MapPin />}
          title="No clinics linked"
          description="Visit a clinic to get registered, then book here."
        />
      </MobilePageTemplate>
    );
  }

  const STEP_LABELS = ['Visit type', 'Clinic', 'Doctor', 'When', 'Review'];
  const goNext = () => setStep((s) => (s < 5 ? ((s + 1) as 1 | 2 | 3 | 4 | 5) : s));
  const goBack = () => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4 | 5) : s));

  const canContinue =
    (step === 1 && step1Valid) ||
    (step === 2 && step2Valid) ||
    (step === 3 && step3Valid) ||
    (step === 4 && step4Valid);

  return (
    <MobilePageTemplate loading={loading}>
      {/* Wizard progress */}
      <div className="-mx-4 px-4 pt-1 pb-3 sticky top-0 z-30 bg-background">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-muted-foreground">
            Step {step} of 5 · <span className="text-foreground">{STEP_LABELS[step - 1]}</span>
          </span>
          <span className="text-[10px] text-muted-foreground">
            {step === 5 ? 'Optional pre-visit' : 'Required'}
          </span>
        </div>
        <div className="h-1 w-full rounded-full bg-muted overflow-hidden">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{ width: `${(step / 5) * 100}%` }}
          />
        </div>
      </div>

      <div className="space-y-3 pb-28">
        {/* ========== STEP 1: Type of visit (hero cards) ========== */}
        {step === 1 && (
          <div className="space-y-3">
            <div className="px-1">
              <h3 className="text-base font-semibold text-foreground">How would you like to consult?</h3>
              <p className="text-xs text-muted-foreground mt-0.5">Pick the format that suits you best.</p>
            </div>
            <div className="space-y-2">
              {VISIT_TYPES.map(({ id, label, description, icon: Icon }) => {
                const active = visitType === id;
                return (
                  <button
                    key={id}
                    onClick={() => setVisitType(id)}
                    className={cn(
                      'w-full text-left rounded-2xl border p-4 transition-all flex items-start gap-3 min-h-[88px]',
                      active
                        ? 'bg-primary/5 border-primary ring-1 ring-primary/30 shadow-sm'
                        : 'bg-card border-border',
                    )}
                  >
                    <div
                      className={cn(
                        'w-12 h-12 rounded-xl flex items-center justify-center shrink-0',
                        active ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground',
                      )}
                    >
                      <Icon className="h-6 w-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-base font-semibold text-foreground">{label}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">{description}</div>
                    </div>
                    {active && (
                      <CheckCircle className="h-5 w-5 text-primary shrink-0 mt-1" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ========== STEP 2: Clinic & Branch ========== */}
        {step === 2 && (
          <>
            <div>
              <h3 className="text-sm font-semibold text-foreground mb-2 px-1">Clinic</h3>
              <Select value={selectedClinicId} onValueChange={(v) => { userTouchedStep2.current = true; setSelectedClinicId(v); }}>
                <SelectTrigger className="h-14 rounded-xl bg-card">
                  <div className="flex items-center gap-3 flex-1 min-w-0 text-left">
                    <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center overflow-hidden shrink-0">
                      {selectedClinic?.clinic_logo_url ? (
                        <img src={selectedClinic.clinic_logo_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <Building2 className="h-5 w-5 text-primary" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <SelectValue placeholder="Select a clinic" />
                      {selectedClinic?.address && (
                        <p className="text-xs text-muted-foreground truncate mt-0.5">
                          <MapPin className="h-3 w-3 inline mr-0.5" />
                          {selectedClinic.address}
                        </p>
                      )}
                    </div>
                  </div>
                </SelectTrigger>
                <SelectContent>
                  {clinics.map(c => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.clinic_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {branches.length > 0 ? (
              <div>
                <h3 className="text-sm font-semibold text-foreground mb-2 px-1">Branch</h3>
                <Select
                  value={selectedBranchId ?? ''}
                  onValueChange={(v) => { userTouchedStep2.current = true; setSelectedBranchId(v); }}
                >
                  <SelectTrigger className="h-12 rounded-xl bg-card">
                    <SelectValue placeholder="Select a branch" />
                  </SelectTrigger>
                  <SelectContent>
                    {branches.map(b => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.branch_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {branches.length === 1 && (
                  <p className="text-[11px] text-muted-foreground mt-1 px-1">Only one branch available — pre-selected.</p>
                )}
              </div>
            ) : selectedClinicId ? (
              <div className="px-1">
                <p className="text-xs text-muted-foreground">No branches configured for this clinic.</p>
              </div>
            ) : null}

            {step2Valid && (
              <p className="text-xs text-muted-foreground text-center px-1">
                Tap <span className="font-semibold text-foreground">Continue</span> below to choose a doctor.
              </p>
            )}
          </>
        )}


        {/* ========== STEP 3: Doctor ========== */}
        {step === 3 && (
          <div>
            <div className="flex items-center justify-between mb-2 px-1">
              <h3 className="text-sm font-semibold text-foreground">Choose doctor</h3>
              <span className="text-xs text-muted-foreground">{doctors.length} available</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {doctors.length === 0 && (
                <div className="col-span-2 text-xs text-muted-foreground py-6 text-center">
                  No doctors at this clinic yet.
                </div>
              )}
              {doctors.map(d => (
                <button
                  key={d.id}
                  onClick={() => setSelectedDoctorId(d.id)}
                  className={cn(
                    'rounded-2xl p-3 border text-left transition-all min-h-[112px]',
                    selectedDoctorId === d.id
                      ? 'bg-primary/5 border-primary shadow-sm ring-1 ring-primary/30'
                      : 'bg-card border-border',
                  )}
                >
                  <div className="w-12 h-12 rounded-full bg-category-medicine-light flex items-center justify-center text-category-medicine font-semibold mb-2">
                    {d.full_name?.charAt(0) ?? 'D'}
                  </div>
                  <div className="text-sm font-semibold text-foreground truncate">
                    Dr. {d.full_name}
                  </div>
                  <div className="text-xs text-muted-foreground truncate">
                    {d.specialization ?? 'Dermatology'}
                  </div>
                  <div className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-medium text-scoring-excellent">
                    <span className="w-1.5 h-1.5 rounded-full bg-scoring-excellent" />
                    Available today
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ========== STEP 4: Reason + Slot ========== */}
        {step === 4 && (
          <>
            <MobileCard>
              <h3 className="text-sm font-semibold text-foreground mb-2">
                Reason for visit <span className="text-scoring-poor">*</span>
              </h3>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {REASON_CHIPS.map(c => (
                  <button
                    key={c}
                    onClick={() => { setReason(c); setReasonText(''); }}
                    className={cn(
                      'px-3 py-2 rounded-full text-xs font-medium border min-h-[36px]',
                      reason === c
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-card text-foreground border-border',
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <Textarea
                value={reasonText}
                onChange={(e) => { setReasonText(e.target.value); if (e.target.value) setReason(''); }}
                placeholder="Or describe what's going on…"
                className="text-sm min-h-[60px]"
              />
            </MobileCard>

            <button onClick={() => setSlotSheetOpen(true)} className="w-full text-left">
              <MobileCard variant="interactive">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-category-cosmetic-light flex items-center justify-center">
                    <CalIcon className="h-5 w-5 text-category-cosmetic" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-muted-foreground">
                      Date & time <span className="text-scoring-poor">*</span>
                    </div>
                    <div className="font-semibold text-foreground text-sm">
                      {pickedDate
                        ? `${format(pickedDate, 'EEE, MMM d')}${pickedTime ? ` · ${pickedTime}` : ''}`
                        : 'Pick a slot'}
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </MobileCard>
            </button>
          </>
        )}

        {/* ========== STEP 5: Review + optional Pre-visit ========== */}
        {step === 5 && (
          <>
            <MobileCard>
              <h3 className="text-sm font-semibold text-foreground mb-2">Review</h3>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Clinic</span>
                  <span className="text-foreground font-medium text-right truncate">{selectedClinic?.clinic_name}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Doctor</span>
                  <span className="text-foreground font-medium text-right truncate">Dr. {selectedDoctor?.full_name}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">When</span>
                  <span className="text-foreground font-medium text-right">
                    {pickedDate && format(pickedDate, 'EEE, MMM d')} · {pickedTime}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Reason</span>
                  <span className="text-foreground font-medium text-right truncate max-w-[60%]">{finalReason}</span>
                </div>
              </div>
            </MobileCard>

            <MobileCard variant={intakeSummary ? 'highlight' : 'gradient'}>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-category-skin-light flex items-center justify-center shrink-0">
                  <Sparkles className="h-5 w-5 text-category-skin" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-semibold text-foreground">Pre-visit questions</h3>
                    <Badge variant="secondary" className="text-[9px] h-4 px-1.5">Optional</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 mb-2">
                    {intakeSummary
                      ? 'Summary attached for the doctor.'
                      : 'Helps your doctor prepare. Takes about a minute — you can skip it.'}
                  </p>
                  <div className="flex gap-2 flex-wrap">
                    <Button
                      size="sm"
                      variant={intakeSummary ? 'outline' : 'default'}
                      onClick={startIntake}
                      className="h-9 text-xs"
                    >
                      <Sparkles className="h-3 w-3 mr-1" />
                      {intakeSummary ? 'Review answers' : 'Start (1 min)'}
                    </Button>
                  </div>
                </div>
              </div>
            </MobileCard>
          </>
        )}
      </div>

      {/* Sticky stepper footer */}
      <div className="fixed bottom-0 left-0 right-0 p-3 bg-background/95 backdrop-blur-md border-t border-border z-40 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="flex gap-2 max-w-md mx-auto">
          <Button
            variant="outline"
            className="h-12 px-4"
            onClick={goBack}
            disabled={step === 1 || submitting}
          >
            <ChevronLeft className="h-4 w-4" />
            Back
          </Button>
          {step < 5 ? (
            <Button
              className="flex-1 h-12 text-base font-semibold"
              disabled={!canContinue}
              onClick={goNext}
            >
              Continue
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          ) : (
            <Button
              className="flex-1 h-12 text-base font-semibold"
              disabled={!canConfirm || submitting}
              onClick={handleConfirm}
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirm Appointment'}
            </Button>
          )}
        </div>
      </div>

      {/* Clinic switch sheet */}
      <Sheet open={clinicSheetOpen} onOpenChange={setClinicSheetOpen}>
        <SheetContent side="bottom" className="rounded-t-3xl max-h-[70vh]">
          <SheetHeader><SheetTitle>Choose a clinic</SheetTitle></SheetHeader>
          <div className="mt-4 space-y-2">
            {clinics.map(c => (
              <button
                key={c.id}
                onClick={() => { setSelectedClinicId(c.id); setClinicSheetOpen(false); }}
                className={cn(
                  'w-full text-left p-3 rounded-xl border flex items-center gap-3',
                  selectedClinicId === c.id ? 'border-primary bg-primary/5' : 'border-border',
                )}
              >
                <Building2 className="h-5 w-5 text-primary" />
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm truncate">{c.clinic_name}</div>
                  {c.address && <div className="text-xs text-muted-foreground truncate">{c.address}</div>}
                </div>
              </button>
            ))}
          </div>
        </SheetContent>
      </Sheet>

      {/* Slot picker sheet */}
      <Sheet open={slotSheetOpen} onOpenChange={setSlotSheetOpen}>
        <SheetContent side="bottom" className="rounded-t-3xl max-h-[85vh]">
          <SheetHeader>
            <SheetTitle className="flex items-center justify-between">
              <span>Pick a slot</span>
              <button
                onClick={() => availability.refetch()}
                className="text-[11px] font-normal text-muted-foreground inline-flex items-center gap-1 hover:text-foreground"
              >
                <RefreshCw className={cn('h-3 w-3', availability.isFetching && 'animate-spin')} />
                {availability.isFetching ? 'Updating…' : 'Live'}
              </button>
            </SheetTitle>
          </SheetHeader>

          <div className="mt-4">
            <div className="text-xs font-medium text-muted-foreground mb-2">Date</div>
            <div className="flex gap-2 overflow-x-auto -mx-6 px-6 pb-2 no-scrollbar">
              {dates.map(d => {
                const key = format(d, 'yyyy-MM-dd');
                const off = offDates.has(key);
                const sel = pickedDate && isSameDay(pickedDate, d);
                return (
                  <button
                    key={d.toISOString()}
                    disabled={off}
                    title={off ? reasonByDate[key] || 'Doctor off' : undefined}
                    onClick={() => { setPickedDate(d); setPickedTime(''); setConflictedSlots(new Set()); }}
                    className={cn(
                      'shrink-0 w-14 py-2 rounded-xl border flex flex-col items-center transition-all',
                      sel && !off ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border text-foreground',
                      off && 'opacity-40 cursor-not-allowed line-through',
                    )}
                  >
                    <span className="text-[10px] uppercase tracking-wide opacity-80">{format(d, 'EEE')}</span>
                    <span className="text-lg font-bold leading-tight">{format(d, 'd')}</span>
                    <span className="text-[10px] opacity-80">{format(d, 'MMM')}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <ScrollArea className="mt-4 max-h-[45vh]">
            {!selectedDoctorId ? (
              <div className="text-center py-10 text-sm text-muted-foreground">Select a doctor first.</div>
            ) : !pickedDate ? (
              <div className="text-center py-10 text-sm text-muted-foreground">Pick a date to see slots.</div>
            ) : availability.isLoading ? (
              <div className="flex items-center justify-center py-10 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" />
              </div>
            ) : availability.dayOff ? (
              <div className="text-center py-10 text-sm text-muted-foreground">
                {availability.reason || "Doctor isn't available on this date."}
              </div>
            ) : groupedSlots.length === 0 ? (
              <div className="text-center py-10 text-sm text-muted-foreground">No open slots on this day.</div>
            ) : (
              groupedSlots.map(({ label, Icon, items }) => (
                <div key={label} className="mb-4">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground mb-2">
                    <Icon className="h-3 w-3" /> {label}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {items.map(s => {
                      const t = format(s.start, 'HH:mm');
                      const conflict = conflictedSlots.has(s.start.getTime());
                      const disabled = s.status !== 'available' || conflict;
                      const active = pickedTime === t;
                      return (
                        <button
                          key={s.start.toISOString()}
                          disabled={disabled}
                          onClick={() => setPickedTime(t)}
                          className={cn(
                            'py-2 rounded-lg border text-sm font-medium transition-all',
                            active && 'bg-primary text-primary-foreground border-primary',
                            !active && !disabled && 'bg-card text-foreground border-border hover:border-primary/40',
                            disabled && !conflict && 'bg-muted/40 border-transparent text-muted-foreground/60 line-through cursor-not-allowed',
                            conflict && 'bg-scoring-poor/10 border-scoring-poor/30 text-scoring-poor line-through cursor-not-allowed',
                          )}
                        >
                          {format(s.start, 'h:mm a')}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </ScrollArea>

          <Button
            className="w-full mt-2 h-11"
            disabled={!pickedDate || !pickedTime}
            onClick={() => setSlotSheetOpen(false)}
          >
            Use this slot
          </Button>
        </SheetContent>
      </Sheet>

      {/* Pre-visit intake sheet */}
      <Sheet open={intakeSheetOpen} onOpenChange={setIntakeSheetOpen}>
        <SheetContent side="bottom" className="rounded-t-3xl max-h-[90vh] flex flex-col">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-category-skin" />
              Pre-visit questions
            </SheetTitle>
          </SheetHeader>

          <ScrollArea className="flex-1 mt-3 -mx-6 px-6">
            <div className="space-y-3">
              {intakeHistory.map((qa, i) => (
                <div key={i} className="space-y-1.5">
                  <div className="bg-muted rounded-2xl rounded-tl-sm p-3 text-sm max-w-[85%]">
                    {qa.question}
                  </div>
                  {qa.skipped ? (
                    <div className="text-[10px] text-muted-foreground ml-auto text-right">Skipped</div>
                  ) : qa.answer ? (
                    <div className="bg-primary text-primary-foreground rounded-2xl rounded-tr-sm p-3 text-sm max-w-[85%] ml-auto">
                      {qa.answer}
                    </div>
                  ) : (
                    <div className="text-[10px] text-muted-foreground ml-auto text-right">No answer</div>
                  )}
                </div>
              ))}

              {intakeLoading && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin" /> Thinking…
                </div>
              )}

              {!intakeLoading && currentQuestion && (
                <div className="bg-muted rounded-2xl rounded-tl-sm p-3 text-sm max-w-[85%]">
                  {currentQuestion}
                </div>
              )}

              {intakeDone && intakeSummary && (
                <MobileCard variant="highlight" className="mt-4">
                  <div className="text-xs font-semibold text-foreground mb-1.5 flex items-center gap-1">
                    <Sparkles className="h-3 w-3 text-category-skin" /> Summary for doctor
                  </div>
                  <div className="text-xs text-muted-foreground whitespace-pre-wrap">
                    {intakeSummary.summary_md}
                  </div>
                  {intakeSummary.red_flags?.length > 0 && (
                    <div className="mt-2 text-xs text-scoring-poor">
                      ⚠ {intakeSummary.red_flags.join(', ')}
                    </div>
                  )}
                </MobileCard>
              )}
            </div>
          </ScrollArea>

          {!intakeDone && currentQuestion && (
            <div className="pt-3 border-t border-border mt-3 flex gap-2">
              <Input
                value={intakeAnswer}
                onChange={(e) => setIntakeAnswer(e.target.value)}
                placeholder="Type your answer…"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && intakeAnswer.trim()) submitAnswer(false);
                }}
                disabled={intakeLoading}
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => submitAnswer(true)}
                disabled={intakeLoading}
              >
                Skip
              </Button>
              <Button
                size="sm"
                onClick={() => submitAnswer(false)}
                disabled={intakeLoading || !intakeAnswer.trim()}
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          )}

          {intakeDone && (
            <Button className="mt-3 w-full h-11" onClick={() => setIntakeSheetOpen(false)}>
              Done
            </Button>
          )}
        </SheetContent>
      </Sheet>
    </MobilePageTemplate>
  );
};
