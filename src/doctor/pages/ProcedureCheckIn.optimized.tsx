import { useState, useEffect, useRef } from "react";
import { formatPhoneDisplay } from '@/lib/phone';
import { CallPatientButton } from '@/doctor/components/calling/CallPatientButton';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Calendar, Search, User, Clock, CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useDoctorAuth } from "@/doctor/hooks/useDoctorAuth";
import { useClinic } from "@/hooks/useClinic";
import { useToast } from "@/hooks/use-toast";
import { ProcedureCheckInDialog } from "@/doctor/components/procedures/ProcedureCheckInDialog";
import { useNavigate } from "react-router-dom";
import { ensureSessionForAppointment } from "@/lib/procedureSession";
import { format, isToday, isFuture, isPast, parseISO } from "date-fns";

export default function ProcedureCheckIn() {
  const { user } = useDoctorAuth();
  const { clinic } = useClinic();
  const currentClinicId = clinic?.id || null;
  const { toast } = useToast();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<any[]>([]);
  const [filteredSessions, setFilteredSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSession, setSelectedSession] = useState<any>(null);
  const [checkInDialogOpen, setCheckInDialogOpen] = useState(false);
  const [showCheckedIn, setShowCheckedIn] = useState(true);
  const checkedInSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    if (!currentClinicId) { setSessions([]); setLoading(false); return; }
    loadScheduledSessions();
    // Keep each patient's current step fresh while the screen is open.
    const t = setInterval(() => { if (document.visibilityState === 'visible') loadScheduledSessions(); }, 30000);
    return () => clearInterval(t);
  }, [user, currentClinicId]);

  useEffect(() => {
    filterSessions();
  }, [sessions, searchQuery]);

  const loadScheduledSessions = async () => {
    try {
      setLoading(true);
      const start = new Date(); start.setHours(0, 0, 0, 0);
      const end = new Date(start); end.setDate(end.getDate() + 2);

      const { data, error } = await supabase
        .from('procedure_sessions')
        .select(`
          *,
          booking:procedure_bookings!inner(
            id,
            patient_id,
            procedure_id,
            total_sessions,
            appointment_id,
            patient:profiles!procedure_bookings_patient_id_fkey(
              id,
              full_name,
              email,
              phone
            ),
            procedure:clinic_procedures!inner(
              procedure_name,
              procedure_category,
              doctor_id,
              procedure_type:procedure_types(
                analysis_category
              )
            )
          )
        `)
        .eq('booking.procedure.clinic_id', currentClinicId!)
        .in('status', ['scheduled', 'checked_in'])
        .order('scheduled_date', { ascending: true });

      if (error) throw error;
      const sess = (data || []) as any[];

      // Calendar bookings (procedures + package sessions) for today & tomorrow
      const { data: appts } = await supabase
        .from('appointments')
        .select('id, patient_id, appointment_date, appointment_type, status, payment_status')
        .eq('clinic_id', currentClinicId!)
        .gte('appointment_date', start.toISOString())
        .lt('appointment_date', end.toISOString())
        .not('status', 'in', '(cancelled,no_show,rescheduled)')
        .order('appointment_date', { ascending: true });

      const apptList = (appts || []) as any[];
      const apptById = new Map(apptList.map(a => [a.id, a]));
      const linked = new Set<string>();
      sess.forEach(s => {
        const a = s.booking?.appointment_id ? apptById.get(s.booking.appointment_id) : null;
        if (a) { linked.add(a.id); s.raw_status = a.status; }
        s.is_package = a?.payment_status === 'package_covered' || (s.booking?.total_sessions ?? 1) > 1;
      });

      const extra = apptList.filter(a =>
        !linked.has(a.id) &&
        (a.payment_status === 'package_covered' || (a.appointment_type && a.appointment_type !== 'consultation'))
      );
      let profiles: Record<string, any> = {};
      const ids = [...new Set(extra.map(a => a.patient_id).filter(Boolean))];
      if (ids.length) {
        const { data: profs } = await supabase.from('profiles').select('id, full_name, phone').in('id', ids);
        (profs || []).forEach((p: any) => { profiles[p.id] = p; });
      }
      const doneStatuses = ['checked_in', 'consultation_started', 'in_progress', 'completed'];
      const apptRows = extra.map(a => ({
        id: `appt-${a.id}`,
        kind: 'appointment',
        appointment_id: a.id,
        scheduled_date: a.appointment_date,
        status: doneStatuses.includes(a.status) ? 'checked_in' : 'scheduled',
        raw_status: a.status,
        session_number: null,
        is_package: a.payment_status === 'package_covered',
        booking: {
          patient_id: a.patient_id,
          total_sessions: null,
          patient: profiles[a.patient_id] || { full_name: 'Patient', phone: null },
          procedure: { procedure_name: a.appointment_type === 'procedure' || a.appointment_type === 'consultation' ? (a.payment_status === 'package_covered' ? 'Package session' : 'Procedure') : a.appointment_type },
        },
      }));

      setSessions([...sess, ...apptRows].sort((x, y) => x.scheduled_date.localeCompare(y.scheduled_date)));
    } catch (error) {
      console.error('Error loading sessions:', error);
      toast({
        title: "Error",
        description: "Failed to load scheduled sessions",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const filterSessions = () => {
    let filtered = sessions;
    const q = searchQuery.toLowerCase();
    if (q) {
      filtered = filtered.filter(session =>
        (session.booking.patient?.full_name || '').toLowerCase().includes(q) ||
        (session.booking.procedure?.procedure_name || '').toLowerCase().includes(q) ||
        session.booking.patient?.phone?.includes(searchQuery)
      );
    }
    setFilteredSessions(filtered);
  };

  const handleCheckIn = async (session: any) => {
    if (session.kind === 'appointment') {
      try {
        const full = await ensureSessionForAppointment(session.appointment_id);
        if (!full) {
          toast({ title: "No procedure on this booking", description: "Add the procedure to the booking in the calendar, then check in here." });
          return;
        }
        setSelectedSession(full);
        setCheckInDialogOpen(true);
      } catch (e: any) {
        toast({ title: "Could not start check-in", description: e.message, variant: "destructive" });
      }
      return;
    }
    setSelectedSession(session);
    setCheckInDialogOpen(true);
  };

  const handleCheckInSuccess = () => {
    loadScheduledSessions();
  };

  const scrollToCheckedIn = () => {
    setShowCheckedIn(true);
    setTimeout(() => {
      checkedInSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  // Live step of the patient in the clinic, from the linked appointment (KAN-84).
  const STEP_LABELS: Record<string, { label: string; color: string }> = {
    arrived: { label: 'Arrived', color: 'bg-blue-500' },
    checked_in: { label: 'Checked in · Waiting', color: 'bg-green-500' },
    waiting: { label: 'Waiting', color: 'bg-amber-500' },
    vitals: { label: 'Vitals', color: 'bg-amber-500' },
    consultation_started: { label: 'With doctor', color: 'bg-primary' },
    in_consultation: { label: 'With doctor', color: 'bg-primary' },
    in_progress: { label: 'Procedure in progress', color: 'bg-primary' },
    procedure_started: { label: 'Procedure in progress', color: 'bg-primary' },
    billing: { label: 'At billing', color: 'bg-amber-500' },
    completed: { label: 'Completed', color: 'bg-muted-foreground' },
  };
  const getSessionStatus = (scheduledDate: string, status: string, rawStatus?: string | null) => {
    const date = parseISO(scheduledDate);

    if (rawStatus && STEP_LABELS[rawStatus] && (status === 'checked_in' || rawStatus !== 'scheduled')) {
      return STEP_LABELS[rawStatus];
    }
    if (status === 'checked_in') {
      return { label: 'Checked In', color: 'bg-green-500' };
    }
    
    if (isToday(date)) {
      return { label: 'Today', color: 'bg-blue-500' };
    }
    
    if (isPast(date)) {
      return { label: 'Overdue', color: 'bg-red-500' };
    }
    
    if (isFuture(date)) {
      return { label: 'Upcoming', color: 'bg-gray-500' };
    }
    
    return { label: 'Scheduled', color: 'bg-gray-500' };
  };

  const todaySessions = filteredSessions.filter(s => 
    isToday(parseISO(s.scheduled_date)) && s.status !== 'checked_in'
  );
  
  const checkedInSessions = filteredSessions.filter(s => s.status === 'checked_in' && isToday(parseISO(s.scheduled_date)));
  const todayAll = filteredSessions.filter(s => isToday(parseISO(s.scheduled_date)));
  const todayPackages = todayAll.filter(s => s.is_package).length;
  
  // Get tomorrow's date
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);
  
  const tomorrowEnd = new Date(tomorrow);
  tomorrowEnd.setHours(23, 59, 59, 999);
  
  const tomorrowSessions = filteredSessions.filter(s => {
    const sessionDate = parseISO(s.scheduled_date);
    return sessionDate >= tomorrow && sessionDate <= tomorrowEnd;
  });

  const SessionCard = ({ session }: { session: any }) => {
    const statusInfo = getSessionStatus(session.scheduled_date, session.status, (session as any).raw_status);
    
    return (
      <Card className="hover:shadow-md transition-shadow">
        <CardContent className="p-4">
          <div className="flex items-start justify-between">
            <div className="flex-1 space-y-2">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-muted-foreground" />
                <span className="font-medium">{session.booking?.patient?.full_name || 'Patient'}</span>
                {session.session_number != null && (
                  <Badge variant="outline" className="text-xs">
                    Session {session.session_number}/{session.booking?.total_sessions ?? 1}
                  </Badge>
                )}
                <Badge variant={session.is_package ? "default" : "secondary"} className="text-xs">
                  {session.is_package ? "Package" : "Procedure"}
                </Badge>
              </div>
              
              <p className="text-sm text-muted-foreground">
                {session.booking?.procedure?.procedure_name || 'Procedure'}
              </p>
              
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {format(parseISO(session.scheduled_date), 'MMM d, yyyy')}
                </div>
                <div className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {format(parseISO(session.scheduled_date), 'h:mm a')}
                </div>
              </div>

              {session.booking?.patient?.phone && (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  📞 {formatPhoneDisplay(session.booking.patient.phone)}
                  <CallPatientButton
                    phone={session.booking.patient.phone}
                    patientName={session.booking?.patient?.full_name || 'Patient'}
                    patientId={session.booking?.patient_id}
                    variant="inline"
                  />
                </p>
              )}
            </div>

            <div className="flex flex-col items-end gap-2">
              <Badge className={`${statusInfo.color} text-white`}>
                {statusInfo.label}
              </Badge>
              
              {session.status !== 'checked_in' && (
                <Button
                  size="sm"
                  onClick={() => handleCheckIn(session)}
                  className="w-24 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 hover:shadow-sm transition-all duration-150"
                >
                  Check-In
                </Button>
              )}
              
              {session.status === 'checked_in' && (
                <div className="flex items-center gap-1 text-green-600 text-sm">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Done</span>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="min-h-full bg-white px-4 py-5 sm:px-6 space-y-5">
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-950">Procedure Check-in</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Check in arriving patients for scheduled procedures and package sessions
          </p>
        </div>
        <div className="shrink-0">
          <Button
            size="sm"
            onClick={() => navigate('/doctor/schedule')}
            className="h-9 px-4 rounded-lg gap-1.5 bg-neutral-950 text-white hover:bg-neutral-800 hover:shadow-sm transition-all duration-150 text-xs sm:text-sm font-medium"
          >
            <Calendar className="h-4 w-4" />
            View Schedule
          </Button>
        </div>
      </div>

      {/* 2. Search + Compact Overview */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 pointer-events-none" />
          <Input
            placeholder="Search patient, procedure, or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-10 rounded-xl border-neutral-200 bg-[#FAF8F4]/60 focus:bg-white focus-visible:ring-neutral-950 text-sm"
          />
        </div>

        <div className="grid grid-cols-3 divide-x divide-neutral-200 rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden lg:w-[440px] shrink-0">
          <div className="px-3 py-2 text-center">
            <div className="text-base font-bold text-neutral-950 leading-none tabular-nums">{todayAll.length}</div>
            <div className="text-[11px] text-neutral-500 mt-1 truncate">
              Today · {todayPackages} pkg · {todayAll.length - todayPackages} proc
            </div>
          </div>
          <div className="px-3 py-2 text-center bg-emerald-50/40">
            <div className="text-base font-bold text-emerald-700 leading-none tabular-nums">{checkedInSessions.length}</div>
            <div className="text-[11px] text-neutral-600 mt-1">Checked In</div>
          </div>
          <div className="px-3 py-2 text-center">
            <div className="text-base font-bold text-neutral-950 leading-none tabular-nums">{tomorrowSessions.length}</div>
            <div className="text-[11px] text-neutral-500 mt-1 truncate">
              Tomorrow · {tomorrowSessions.filter(s => s.is_package).length} pkg
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-neutral-200 bg-white p-10 text-center">
          <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-neutral-950 mx-auto"></div>
          <p className="text-sm text-neutral-500 mt-3">Loading sessions...</p>
        </div>
      ) : (
        <>
          {/* 3. Asymmetric Two-Column Workspace: Wider Checked In Today + Narrower Today's Sessions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Wider: Checked In Today */}
            <Card className="lg:col-span-7 rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
              <div className="px-4 py-3 border-b border-neutral-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  <h2 className="text-sm font-semibold text-neutral-950">Checked In Today</h2>
                </div>
                <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs tabular-nums">
                  {checkedInSessions.length}
                </Badge>
              </div>
              <div className="p-4">
                {checkedInSessions.length > 0 ? (
                  <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
                    {checkedInSessions.map(session => (
                      <SessionCard key={session.id} session={session} />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-neutral-200 bg-[#FAF8F4]/60 px-4 py-6 text-center space-y-1.5">
                    <CheckCircle2 className="w-7 h-7 text-neutral-400 mx-auto" />
                    <p className="text-sm font-medium text-neutral-900">No check-ins yet today</p>
                    <p className="text-xs text-neutral-500">
                      Patients checked in for today's procedures or package sessions will appear here.
                    </p>
                  </div>
                )}
              </div>
            </Card>

            {/* Narrower: Today's Sessions */}
            <Card className="lg:col-span-5 rounded-xl border border-neutral-200 bg-[#FAF8F4]/50 shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
              <div className="px-4 py-3 border-b border-neutral-200/80 bg-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-neutral-700" />
                  <h2 className="text-sm font-semibold text-neutral-950">Today's Sessions</h2>
                </div>
                <Badge variant="outline" className="bg-[#FAF8F4] text-neutral-700 border-neutral-200 text-xs tabular-nums">
                  {todaySessions.length}
                </Badge>
              </div>
              <div className="p-4">
                {todaySessions.length > 0 ? (
                  <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
                    {todaySessions.map(session => (
                      <SessionCard key={session.id} session={session} />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-neutral-200 bg-white px-4 py-6 text-center space-y-2.5">
                    <Calendar className="w-7 h-7 text-neutral-400 mx-auto" />
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-neutral-900">No sessions scheduled for today</p>
                      <p className="text-xs text-neutral-500">
                        Scheduled procedure bookings for today will appear here ready for check-in.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* Tomorrow's Sessions */}
          {tomorrowSessions.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-neutral-950">Tomorrow's Sessions</h2>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {tomorrowSessions.map(session => (
                  <SessionCard key={session.id} session={session} />
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* Check-in Dialog */}
      {selectedSession && (
        <ProcedureCheckInDialog
          open={checkInDialogOpen}
          onOpenChange={setCheckInDialogOpen}
          session={selectedSession}
          onCheckInSuccess={handleCheckInSuccess}
        />
      )}
    </div>
  );
}
