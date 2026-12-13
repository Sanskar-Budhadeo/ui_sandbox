import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { supabase } from '@/integrations/supabase/client';
import { useNavigate } from 'react-router-dom';
import { QuickInvoiceSheet } from '@/components/billing/QuickInvoiceSheet';
import { QuickCollectSheet } from '@/components/billing/QuickCollectSheet';
import { QuickRefundSheet } from '@/components/billing/QuickRefundSheet';
import { AddExpenseDialog } from '@/components/expenses/AddExpenseDialog';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useBranchContext } from '@/contexts/BranchContext';
import { useClinic } from '@/hooks/useClinic';
import { ensureConsentBeforeProcedure } from '@/hooks/useProcedureConsentGate';
import { toast } from 'sonner';
import { 
  Calendar as CalendarIcon, 
  Plus, 
  Clock, 
  User, 
  ArrowLeft,
  Play,
  Edit,
  Trash2,
  UserPlus,
  CheckCircle2,
  FileText
} from 'lucide-react';
import { AddPatientDialog } from '@/components/doctor/AddPatientDialog';
import { format, startOfMonth, endOfMonth, subMonths, addMonths } from 'date-fns';
import { cn } from '@/lib/utils';
import { useDoctorHeaderActions } from '@/doctor/components/layout/DoctorLayout';
import { MultiDateAppointmentSearch } from '@/components/calendar/MultiDateAppointmentSearch';
import { HEADER_SEARCH_EVENT } from '@/doctor/components/layout/HeaderPatientSearch';
import { CalendarHeaderActions } from '@/doctor/components/CalendarHeaderActions';
import { ResourceSchedulerGrid, BookingSheet } from '@/components/calendar';
import { DateRange } from 'react-day-picker';

import type { LayoutMode } from '@/components/calendar/views/types';
import { CalendarProcedureBooking } from '@/components/appointments/CalendarProcedureBooking';
import { SellPackageDialog } from '@/doctor/components/packages/SellPackageDialog';
import { AppointmentDayList } from '@/components/appointments/AppointmentDayList';
import { useClinicAppointmentsByDate, ClinicAppointmentActivity } from '@/hooks/useClinicAppointmentsByDate';
import { MyRemindersCard } from '@/components/team/MyRemindersCard';

interface CalendarEvent {
  id: string;
  title: string;
  date: Date;
  time: string;
  patient_id: string;
  patient_name: string;
  session_type: string;
  status: 'scheduled' | 'completed' | 'cancelled' | 'failed';
  notes?: string;
  session_id?: string;
  type?: 'clinical' | 'procedure';
  sessionNumber?: number;
  totalSessions?: number;
  branchName?: string;
}

interface Patient {
  id: string;
  full_name: string;
}

interface Branch {
  id: string;
  branch_name: string;
}

const SESSION_TYPES = [
  { value: 'baseline', label: 'Baseline Session' },
  { value: 'follow_up', label: 'Follow-up Session' }
];

export const DoctorCalendar: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useDoctorAuth();
  const { clinic, isClinicAdmin } = useClinic();
  const { setActions, clearActions } = useDoctorHeaderActions();
  const { selectedBranchId } = useBranchContext();
  const [currentMonth, setCurrentMonth] = useState<Date>(new Date());
  const [schedulerRefreshKey, setSchedulerRefreshKey] = useState(0);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [dateRange, setDateRange] = useState<DateRange | undefined>();
  // Resource view is now the only calendar view (Zenoti-style)
  // Cache key scoped to user + branch so different branches don't collide
  const cacheKey = React.useMemo(
    () => `doctor-calendar-cache::${user?.id ?? 'anon'}::${clinic?.id ?? 'none'}::${selectedBranchId ?? 'all'}`,
    [user?.id, selectedBranchId, clinic?.id]
  );

  // Read cached snapshot synchronously so first paint has data (no reload flash)
  const readCache = React.useCallback(() => {
    try {
      const raw = localStorage.getItem(cacheKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      // Expire after 24h
      if (!parsed?.ts || Date.now() - parsed.ts > 24 * 60 * 60 * 1000) return null;
      return parsed as { events: CalendarEvent[]; patients: Patient[]; branches: Branch[]; ts: number };
    } catch {
      return null;
    }
  }, [cacheKey]);

  const initialCache = React.useMemo(() => readCache(), [readCache]);

  const [events, setEvents] = useState<CalendarEvent[]>(() =>
    (initialCache?.events ?? []).map((e: any) => ({
      ...e,
      start_time: e.start_time ? new Date(e.start_time) : e.start_time,
      end_time: e.end_time ? new Date(e.end_time) : e.end_time,
    })) as CalendarEvent[]
  );
  const currentClinicId = useRef(clinic?.id);
  currentClinicId.current = clinic?.id;
  const [filteredEvents, setFilteredEvents] = useState<CalendarEvent[]>([]);
  const [patients, setPatients] = useState<Patient[]>(initialCache?.patients ?? []);
  const [branches, setBranches] = useState<Branch[]>(initialCache?.branches ?? []);
  // Only show the full-page loading state on the very first ever load
  const [loading, setLoading] = useState(!initialCache);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isNewEventOpen, setIsNewEventOpen] = useState(false);
  const [isEditEventOpen, setIsEditEventOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [schedulingDialogOpen, setSchedulingDialogOpen] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<{ date: Date; time?: string } | null>(null);
  const [newEvent, setNewEvent] = useState({
    patient_id: '',
    session_type: '',
    date: new Date(),
    time: '',
    notes: '',
    branch_id: ''
  });
  
  // Lifted state from ResourceSchedulerGrid for unified header
  const [viewMode, setViewMode] = useState<'by_provider' | 'by_room'>('by_provider');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('vertical_day');
  const [legendsOpen, setLegendsOpen] = useState(false);
  const [bookingDrawerOpen, setBookingDrawerOpen] = useState(false);
  const [invoiceSheetOpen, setInvoiceSheetOpen] = useState(false);
  const [collectSheetOpen, setCollectSheetOpen] = useState(false);
  const [billingPatientId, setBillingPatientId] = useState<string | undefined>(undefined);
  const [billingPatientName, setBillingPatientName] = useState<string | undefined>(undefined);
  const [billingAppointmentId, setBillingAppointmentId] = useState<string | undefined>(undefined);
  const [billingProcedureId, setBillingProcedureId] = useState<string | undefined>(undefined);
  const [billingSessionId, setBillingSessionId] = useState<string | undefined>(undefined);
  const [refundSheetOpen, setRefundSheetOpen] = useState(false);
  const [expenseSheetOpen, setExpenseSheetOpen] = useState(false);
  const [addPatientSheetOpen, setAddPatientSheetOpen] = useState(false);
  const [procedureBookingOpen, setProcedureBookingOpen] = useState(false);
  const [sellPackageOpen, setSellPackageOpen] = useState(false);
  const [pageView, setPageViewState] = useState<'calendar' | 'list'>(() => {
    try { return localStorage.getItem('doctorAppointmentsPageView') === 'list' ? 'list' : 'calendar'; } catch { return 'calendar'; }
  });
  const setPageView = useCallback((v: 'calendar' | 'list') => {
    setPageViewState(v);
    try { localStorage.setItem('doctorAppointmentsPageView', v); } catch {}
  }, []);
  const listQuery = useClinicAppointmentsByDate(
    pageView === 'list' ? clinic?.id || undefined : undefined,
    selectedBranchId || 'all',
    dateRange?.from ? dateRange : currentMonth,
  );

  useEffect(() => {
    setEvents([]); setFilteredEvents([]); setPatients([]); setBranches([]);
    if (user && clinic?.id) {
      loadEvents();
      loadPatients();
      loadBranches();
    }
  }, [user, selectedBranchId, clinic?.id, currentMonth, dateRange]);

  // Realtime subscription: silently refresh scheduler when appointments are inserted or updated
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`doctor-calendar-appointments-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'appointments',
        },
        () => {
          setSchedulerRefreshKey(k => k + 1);
          void listQuery.refetch();
          loadEvents();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, clinic?.id]);

  // Auto-populate branch when dialog opens
  useEffect(() => {
    if (isNewEventOpen && selectedBranchId && selectedBranchId !== 'all') {
      setNewEvent(prev => ({ ...prev, branch_id: selectedBranchId }));
    }
  }, [isNewEventOpen, selectedBranchId]);

   useEffect(() => {
    filterEventsByStatus();
  }, [events, statusFilter, searchQuery]);

  // Persist calendar snapshot to localStorage so refresh shows data instantly
  useEffect(() => {
    if (!user) return;
    if (events.length === 0 && patients.length === 0 && branches.length === 0) return;
    try {
      localStorage.setItem(
        cacheKey,
        JSON.stringify({ events, patients, branches, ts: Date.now() })
      );
    } catch {
      // ignore quota errors
    }
  }, [cacheKey, user, events, patients, branches]);


  // Date navigation handlers
  const handlePrevDay = () => {
    const newDate = new Date(currentMonth);
    newDate.setDate(newDate.getDate() - 1);
    setCurrentMonth(newDate);
  };

  const handleNextDay = () => {
    const newDate = new Date(currentMonth);
    newDate.setDate(newDate.getDate() + 1);
    setCurrentMonth(newDate);
  };

  const handleCreateInvoice = useCallback(() => {
    setBillingPatientId(undefined);
    setBillingPatientName(undefined);
    setBillingAppointmentId(undefined);
    setBillingProcedureId(undefined);
    setBillingSessionId(undefined);
    setInvoiceSheetOpen(true);
  }, []);
  const handleCollectPayment = useCallback(() => {
    setBillingPatientId(undefined);
    setCollectSheetOpen(true);
  }, []);
  const handleRefund = useCallback(() => setRefundSheetOpen(true), []);
  const handleAddExpense = useCallback(() => setExpenseSheetOpen(true), []);
  const handleAddPatient = useCallback(() => setAddPatientSheetOpen(true), []);
  const handleBookProcedure = useCallback(() => setProcedureBookingOpen(true), []);
  const handleSellPackage = useCallback(() => setSellPackageOpen(true), []);

  // Header search box live-filters the calendar grid
  React.useEffect(() => {
    const onSearch = (e: Event) => setSearchQuery(String((e as CustomEvent).detail || ''));
    window.addEventListener(HEADER_SEARCH_EVENT, onSearch);
    return () => window.removeEventListener(HEADER_SEARCH_EVENT, onSearch);
  }, []);

  // Inject header actions into main header
  React.useEffect(() => {
    setActions(
      <CalendarHeaderActions
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        layoutMode={layoutMode}
        onLayoutModeChange={setLayoutMode}
        clinicId={clinic?.id}
        branchId={selectedBranchId}
        selectedDate={currentMonth}
        onPrevDay={handlePrevDay}
        onNextDay={handleNextDay}
        onDateSelect={(d) => { setCurrentMonth(d); setSelectedDate(d); }}
        onDateChange={(d) => { setCurrentMonth(d); setSelectedDate(d); }}
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        filtersOpen={filtersOpen}
        onFiltersToggle={() => setFiltersOpen(!filtersOpen)}
        legendsOpen={legendsOpen}
        onLegendsToggle={() => setLegendsOpen(!legendsOpen)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onQuickBook={() => setBookingDrawerOpen(true)}
        onCreateInvoice={handleCreateInvoice}
        onCollectPayment={handleCollectPayment}
        onRefund={handleRefund}
        onAddExpense={isClinicAdmin ? handleAddExpense : undefined}
        onAddPatient={handleAddPatient}
        onBookProcedure={handleBookProcedure}
        onSellPackage={handleSellPackage}
        pageView={clinic?.id ? pageView : undefined}
        onPageViewChange={clinic?.id ? setPageView : undefined}
        hideSearch
        extraActions={
          <MultiDateAppointmentSearch
            clinicId={clinic?.id}
            doctorId={isClinicAdmin ? undefined : user?.id}
            branchId={selectedBranchId && selectedBranchId !== 'all' ? selectedBranchId : undefined}
            onSelectDate={(d) => { setCurrentMonth(d); setSelectedDate(d); }}
            className="h-8 px-2.5 rounded-lg text-xs border-transparent bg-transparent text-neutral-900 hover:bg-neutral-100 hover:text-neutral-950 shadow-none transition-all duration-150"
          />
        }
      />
    );

    return () => clearActions();
  }, [viewMode, layoutMode, pageView, setPageView, clinic?.id, selectedBranchId, currentMonth, dateRange, filtersOpen, legendsOpen, searchQuery, user, setActions, clearActions, handleCreateInvoice, handleCollectPayment, handleRefund, handleAddExpense, handleAddPatient, handleBookProcedure, handleSellPackage]);

  const filterEventsByStatus = () => {
    let filtered = events;

    // Filter by status if not 'all'
    if (statusFilter !== 'all') {
      filtered = filtered.filter(event => event.status === statusFilter);
    }

    // Filter by search query (patient name)
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      filtered = filtered.filter(event =>
        event.patient_name?.toLowerCase().includes(q)
      );
    }

    setFilteredEvents(filtered);
  };

  const loadEvents = async () => {
    if (!user || !clinic?.id) { setLoading(false); return; }

    try {
      const allEvents: CalendarEvent[] = [];
      const rangeStart = (dateRange?.from ? dateRange.from : startOfMonth(subMonths(currentMonth, 1))).toISOString();
      const rangeEnd = (dateRange?.to ? dateRange.to : dateRange?.from ? dateRange.from : endOfMonth(addMonths(currentMonth, 1))).toISOString();

      // Load clinical sessions from patient_scan_sessions (scoped to visible date range)
      let sessionsQuery = supabase
        .from('patient_scan_sessions')
        .select(`
          id,
          session_date,
          session_type,
          session_status,
          session_notes,
          patient_id,
          branch_id,
          profiles!patient_id(full_name),
          clinic_branches(branch_name)
        `)
        .eq('doctor_id', user.id).eq('clinic_id', clinic.id)
        .gte('session_date', rangeStart)
        .lte('session_date', rangeEnd);

      if (selectedBranchId && selectedBranchId !== 'all') {
        sessionsQuery = sessionsQuery.eq('branch_id', selectedBranchId);
      }

      sessionsQuery = sessionsQuery.order('session_date', { ascending: true });

      const { data: sessions } = await sessionsQuery;

      // Process clinical sessions
      sessions?.forEach(session => {
        if (session.session_date) {
          const sessionDate = new Date(session.session_date);
          
          let status: 'scheduled' | 'completed' | 'cancelled' | 'failed' = 'scheduled';
          if (session.session_status === 'completed') {
            status = 'completed';
          } else if (session.session_status === 'failed') {
            status = 'failed';
          } else if (session.session_status === 'cancelled') {
            status = 'cancelled';
          }
          
          allEvents.push({
            id: `clinical-${session.id}`,
            title: session.session_type,
            date: sessionDate,
            time: format(sessionDate, 'HH:mm'),
            patient_id: session.patient_id,
            patient_name: session.profiles?.full_name || 'Unknown Patient',
            session_type: session.session_type,
            status,
            notes: session.session_notes,
            session_id: session.id,
            type: 'clinical',
            branchName: session.clinic_branches?.branch_name
          });
        }
      });

      // Load procedure sessions (scoped to visible date range)
      let procedureQuery = supabase
        .from('procedure_sessions')
        .select(`
          id,
          session_number,
          scheduled_date,
          status,
          procedure_bookings!inner(
            id,
            total_sessions,
            branch_id,
            patient_id,
            clinic_procedures!inner(procedure_name, clinic_id),
            profiles!procedure_bookings_patient_id_fkey(full_name),
            clinic_branches(branch_name)
          )
        `)
        .eq('procedure_bookings.doctor_id', user.id)
        .eq('procedure_bookings.clinic_procedures.clinic_id', clinic.id)
        .gte('scheduled_date', rangeStart)
        .lte('scheduled_date', rangeEnd);

      if (selectedBranchId && selectedBranchId !== 'all') {
        procedureQuery = procedureQuery.eq('procedure_bookings.branch_id', selectedBranchId);
      }

      const { data: procedureSessions } = await procedureQuery;

      // Process procedure sessions
      procedureSessions?.forEach((session: any) => {
        const booking = session.procedure_bookings;
        const sessionDate = new Date(session.scheduled_date);
        
        let status: 'scheduled' | 'completed' | 'cancelled' = 'scheduled';
        if (session.status === 'completed') {
          status = 'completed';
        } else if (session.status === 'cancelled' || session.status === 'missed') {
          status = 'cancelled';
        }

        allEvents.push({
          id: `procedure-${session.id}`,
          title: `${booking.clinic_procedures?.procedure_name || 'Procedure'} (${session.session_number}/${booking.total_sessions})`,
          date: sessionDate,
          time: format(sessionDate, 'HH:mm'),
          patient_id: booking.patient_id,
          patient_name: booking.profiles?.full_name || 'Unknown Patient',
          session_type: 'procedure',
          status,
          session_id: session.id,
          type: 'procedure',
          sessionNumber: session.session_number,
          totalSessions: booking.total_sessions,
          branchName: booking.clinic_branches?.branch_name
        });
      });

      // Load follow-up schedules
      let followUpsQuery = supabase
        .from('follow_up_schedules')
        .select(`
          id,
          scheduled_date,
          follow_up_type,
          status,
          notes,
          patient_id,
          branch_id,
          profiles!patient_id(full_name),
          clinic_branches(branch_name),
          patient_scan_sessions!inner(clinic_id)
        `)
        .eq('doctor_id', user.id).eq('patient_scan_sessions.clinic_id', clinic.id);

      if (selectedBranchId && selectedBranchId !== 'all') {
        followUpsQuery = followUpsQuery.eq('branch_id', selectedBranchId);
      }

      followUpsQuery = followUpsQuery.order('scheduled_date', { ascending: true });

      const { data: followUps } = await followUpsQuery;

      // Process follow-ups
      followUps?.forEach(followUp => {
        if (followUp.scheduled_date) {
          const followUpDate = new Date(followUp.scheduled_date);
          allEvents.push({
            id: `follow-${followUp.id}`,
            title: `${followUp.follow_up_type} Follow-up`,
            date: followUpDate,
            time: '09:00',
            patient_id: followUp.patient_id,
            patient_name: followUp.profiles?.full_name || 'Unknown Patient',
            session_type: 'follow_up',
            status: followUp.status === 'completed' ? 'completed' : 'scheduled',
            notes: followUp.notes,
            type: 'clinical',
            branchName: followUp.clinic_branches?.branch_name
          });
        }
      });

      if (currentClinicId.current !== clinic.id) return;
      setEvents(allEvents);
      setFilteredEvents(allEvents);
    } catch (error) {
      console.error('Error loading events:', error);
      // Only surface a toast if we don't already have cached data on screen
      if (events.length === 0) toast.error('Failed to load calendar events');
    } finally {
      setLoading(false);
    }
  };

  const loadPatients = async () => {
    if (!user || !clinic?.id) return;

    try {
      const { data } = await supabase
        .from('clinic_patient_relationships')
        .select(`
          patient_id,
          profiles!patient_id(id, full_name)
        `)
        .eq('clinic_id', clinic.id)
        .eq('relationship_status', 'active')
        .order('created_at', { ascending: false })
        .limit(50);

      const patientList = data?.map(rel => ({
        id: rel.patient_id,
        full_name: rel.profiles?.full_name || 'Unknown Patient'
      })) || [];

      if (currentClinicId.current !== clinic.id) return;
      setPatients(patientList);
    } catch (error) {
      console.error('Error loading patients:', error);
    }
  };

  const loadBranches = async () => {
    if (!user || !clinic?.id) { setBranches([]); return; }

    try {
      // Resolve doctor's clinic
      let dpQuery = supabase
        .from('doctor_profiles')
        .select('clinic_id, default_branch_id')
        .eq('user_id', user.id);
      if (clinic?.id) dpQuery = dpQuery.eq('clinic_id', clinic.id);
      const { data: dpRows } = await dpQuery.limit(1);
      const dp = dpRows?.[0];

      const map = new Map<string, { id: string; branch_name: string }>();

      // Current clinic only — a doctor in several clinics never sees another clinic's branches here.
      const scopeClinicId = clinic.id;
      if (scopeClinicId) {
        const { data: clinicBranches } = await supabase
          .from('clinic_branches')
          .select('id, branch_name')
          .eq('clinic_id', scopeClinicId)
          .eq('is_active', true)
          .order('branch_name');
        (clinicBranches || []).forEach((b: any) => map.set(b.id, b));
      }

      // Union branches assigned via doctor_branch_schedules (visiting consultants)
      const { data: scheduled } = await (supabase as any)
        .from('doctor_branch_schedules')
        .select('branch_id, clinic_branches!inner(id, branch_name, is_active)')
        .eq('doctor_id', user.id)
        .eq('clinic_id', scopeClinicId)
        .eq('is_active', true);
      (scheduled || []).forEach((row: any) => {
        const cb = row.clinic_branches;
        if (cb?.is_active && !map.has(cb.id)) map.set(cb.id, { id: cb.id, branch_name: cb.branch_name });
      });

      const list = Array.from(map.values()).sort((a, b) => a.branch_name.localeCompare(b.branch_name));
      if (currentClinicId.current !== scopeClinicId) return;
      setBranches(list);

      // Auto-select default or only branch
      const preferred = dp?.default_branch_id && map.has(dp.default_branch_id)
        ? dp.default_branch_id
        : list.length === 1 ? list[0].id : '';
      if (preferred) {
        setNewEvent(prev => prev.branch_id ? prev : { ...prev, branch_id: preferred });
      }
    } catch (error) {
      console.error('Error loading branches:', error);
    }
  };

  const handleScheduleSession = async () => {
    if (!clinic?.id || !user || !newEvent.patient_id || !newEvent.session_type || !newEvent.time || !newEvent.branch_id) {
      toast.error('Please fill in all required fields including branch');
      return;
    }

    try {
      const sessionDateTime = new Date(newEvent.date);
      const [hours, minutes] = newEvent.time.split(':');
      sessionDateTime.setHours(parseInt(hours), parseInt(minutes));

      const { resolveCurrentAppointmentId } = await import('@/lib/scan-session');
      const resolvedAppointmentId = await resolveCurrentAppointmentId(newEvent.patient_id, user.id, clinic.id).catch(() => null);

      let insertData: any = {
        clinic_id: clinic.id,
        doctor_id: user.id,
        patient_id: newEvent.patient_id,
        branch_id: newEvent.branch_id,
        session_date: sessionDateTime.toISOString(),
        session_type: newEvent.session_type,
        session_status: 'active',
        session_notes: newEvent.notes,
        required_analyses: [],
        appointment_id: resolvedAppointmentId,
      };

      // For follow-up sessions, find the most recent baseline session
      if (newEvent.session_type === 'follow_up') {
        const { data: baselineSession, error: baselineError } = await supabase
          .from('patient_scan_sessions')
          .select('id')
          .eq('patient_id', newEvent.patient_id).eq('clinic_id', clinic.id)
          .eq('doctor_id', user.id)
          .eq('session_type', 'baseline')
          .eq('session_status', 'active')
          .order('session_date', { ascending: false })
          .limit(1)
          .single();

        if (baselineError || !baselineSession) {
          toast.error('No baseline session found for this patient. Please create a baseline session first.');
          return;
        }

        insertData.baseline_session_id = baselineSession.id;
      }

      // Create patient scan session
      const { data: session, error } = await supabase
        .from('patient_scan_sessions')
        .insert(insertData)
        .select()
        .single();

      if (error) throw error;

      toast.success('Session scheduled successfully');
      setIsNewEventOpen(false);
      setNewEvent({
        patient_id: '',
        session_type: '',
        date: new Date(),
        time: '',
        notes: '',
        branch_id: ''
      });
      loadEvents();
    } catch (error) {
      console.error('Error scheduling session:', error);
      toast.error('Failed to schedule session. Please try again.');
    }
  };

  const handleSlotClick = (date: Date, time?: string) => {
    setSelectedSlot({ date, time });
    setSchedulingDialogOpen(true);
  };

  const handleAppointmentCreated = () => {
    setSchedulerRefreshKey(key => key + 1);
    void listQuery.refetch();
    loadEvents();
  };

  const handleStartSession = async (event: CalendarEvent) => {
    if (!event.session_id) return;
    // HARD GATE — fetch the procedure session to find its procedure_id, then verify consent.
    const { data: session, error } = await supabase
      .from('procedure_sessions')
      .select('id, patient_id, procedure_bookings(procedure_id)')
      .eq('id', event.session_id)
      .maybeSingle();
    if (error) {
      toast.error('Unable to verify consent', { description: error.message });
      return;
    }
    const procedureId = (session as any)?.procedure_bookings?.procedure_id ?? null;
    const patientId = (session as any)?.patient_id ?? event.patient_id;
    const ok = await ensureConsentBeforeProcedure({
      procedureId,
      patientId,
      procedureSessionId: event.session_id,
    });
    if (!ok) return;
    window.open(`/doctor/workflow/sessions/${event.session_id}`, '_blank', 'noopener,noreferrer');
  };

  const handleEditEvent = (event: CalendarEvent) => {
    setEditingEvent(event);
    setIsEditEventOpen(true);
  };

  const handleUpdateEventStatus = async (newStatus: 'scheduled' | 'completed' | 'cancelled') => {
    if (!editingEvent || !user) return;

    try {
      // Check event type
      const isFollowUp = editingEvent.id.startsWith('follow-');
      const isProcedure = editingEvent.type === 'procedure';
      
      if (isFollowUp) {
        // Update follow_up_schedules table
        const followUpId = editingEvent.id.replace('follow-', '');
        const { error } = await supabase
          .from('follow_up_schedules')
          .update({ status: newStatus })
          .eq('id', followUpId);
        
        if (error) throw error;
      } else if (isProcedure) {
        // Update procedure_sessions table
        const procedureSessionId = editingEvent.session_id;
        if (!procedureSessionId) throw new Error('Procedure session ID missing');

        const { data: session, error: sessionError } = await supabase
          .from('procedure_sessions')
          .update({ 
            status: newStatus,
            completed_at: newStatus === 'completed' ? new Date().toISOString() : null,
            completed_by: newStatus === 'completed' ? user.id : null
          })
          .eq('id', procedureSessionId)
          .select('booking_id')
          .single();
        
        if (sessionError) throw sessionError;

        // Update booking progress if completed
        if (newStatus === 'completed' && session?.booking_id) {
          const { data: allSessions, error: sessionsError } = await supabase
            .from('procedure_sessions')
            .select('id, status')
            .eq('booking_id', session.booking_id);

          if (!sessionsError && allSessions) {
            const completedCount = allSessions.filter((s: any) => s.status === 'completed').length;
            const totalSessions = allSessions.length;
            const bookingStatus = completedCount >= totalSessions ? 'completed' : completedCount > 0 ? 'in_progress' : 'scheduled';

            await supabase
              .from('procedure_bookings')
              .update({
                completed_sessions: completedCount,
                booking_status: bookingStatus,
              })
              .eq('id', session.booking_id);
          }
        }
      } else {
        // Update patient_scan_sessions table (clinical sessions)
        const { error } = await supabase
          .from('patient_scan_sessions')
          .update({ 
            session_status: newStatus,
            completed_at: newStatus === 'completed' ? new Date().toISOString() : null
          })
          .eq('id', editingEvent.session_id);
        
        if (error) throw error;
      }

      toast.success('Session status updated successfully');
      setIsEditEventOpen(false);
      setEditingEvent(null);
      loadEvents();
    } catch (error) {
      console.error('Error updating session status:', error);
      toast.error('Failed to update session status');
    }
  };

  const getEventsForDate = (date: Date) => {
    return events.filter(event => 
      event.date.toDateString() === date.toDateString() &&
      event.status === 'scheduled'  // Only show scheduled sessions
    );
  };

  const getEventStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-scoring-good/10 text-scoring-good border-scoring-good/20';
      case 'failed': return 'bg-scoring-critical/10 text-scoring-critical border-scoring-critical/30';
      case 'scheduled': return 'bg-primary/10 text-primary border-primary/20';
      case 'cancelled': return 'bg-scoring-critical/10 text-scoring-critical border-scoring-critical/20';
      default: return 'bg-muted text-muted-foreground border-border';
    }
  };

  const handleStatusFilter = (status: string) => {
    setStatusFilter(status);
  };

  // Navigation is handled within ResourceSchedulerGrid itself

  const handleToday = () => {
    const today = new Date();
    setCurrentMonth(today);
    setSelectedDate(today);
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading calendar...</div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden tab-container tablet-safe-surface">
      {/* Zenoti-style Resource Calendar is now the only view */}
      <div className="shrink-0 mb-2"><MyRemindersCard compact patientPath={(id) => `/doctor/patient/${id}`} allPath={null} /></div>

      {/* Schedule Session Dialog */}
      <Dialog open={isNewEventOpen} onOpenChange={setIsNewEventOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg">Schedule New Session</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="branch" className="text-sm">Branch *</Label>
              <Select 
                value={newEvent.branch_id} 
                onValueChange={(value) => setNewEvent(prev => ({ ...prev, branch_id: value }))}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Select branch" />
                </SelectTrigger>
                <SelectContent className="bg-background">
                  {branches.map(branch => (
                    <SelectItem key={branch.id} value={branch.id}>
                      {branch.branch_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="patient" className="text-sm">Patient *</Label>
              <Select value={newEvent.patient_id} onValueChange={(value) => 
                setNewEvent(prev => ({ ...prev, patient_id: value }))
              }>
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Select a patient" />
                </SelectTrigger>
                <SelectContent className="bg-background">
                  {patients.map(patient => (
                    <SelectItem key={patient.id} value={patient.id}>
                      {patient.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="session_type" className="text-sm">Session Type *</Label>
              <Select value={newEvent.session_type} onValueChange={(value) => 
                setNewEvent(prev => ({ ...prev, session_type: value }))
              }>
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Select session type" />
                </SelectTrigger>
                <SelectContent className="bg-background">
                  {SESSION_TYPES.map(type => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="date" className="text-sm">Date *</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="w-full h-9 justify-start text-left font-normal">
                      <CalendarIcon className="mr-2 h-3 w-3" />
                      {newEvent.date ? format(newEvent.date, "MMM d") : <span>Pick date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 bg-background" align="start">
                    <Calendar
                      mode="single"
                      selected={newEvent.date}
                      onSelect={(date) => date && setNewEvent(prev => ({ ...prev, date }))}
                      initialFocus
                      className="p-3 pointer-events-auto"
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div>
                <Label htmlFor="time" className="text-sm">Time *</Label>
                <Input
                  type="time"
                  value={newEvent.time}
                  onChange={(e) => setNewEvent(prev => ({ ...prev, time: e.target.value }))}
                  className="h-9"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="notes" className="text-sm">Notes</Label>
              <Textarea
                value={newEvent.notes}
                onChange={(e) => setNewEvent(prev => ({ ...prev, notes: e.target.value }))}
                placeholder="Additional notes..."
                rows={2}
                className="resize-none text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setIsNewEventOpen(false)} size="sm">
                Cancel
              </Button>
              <Button onClick={handleScheduleSession} size="sm">
                Schedule
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Event Dialog */}
      <Dialog open={isEditEventOpen} onOpenChange={setIsEditEventOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg">Edit Session</DialogTitle>
          </DialogHeader>
          {editingEvent && (
            <div className="space-y-3">
              <div className="p-3 bg-muted/30 rounded-lg space-y-1 text-sm">
                <p><strong>Patient:</strong> {editingEvent.patient_name}</p>
                <p><strong>Type:</strong> {editingEvent.session_type}</p>
                <p><strong>Date:</strong> {format(editingEvent.date, 'PPP')} at {editingEvent.time}</p>
                <p className="flex items-center gap-2">
                  <strong>Status:</strong> 
                  <Badge className={`${getEventStatusColor(editingEvent.status)} text-xs`}>
                    {editingEvent.status}
                  </Badge>
                </p>
              </div>

              <div>
                <Label className="text-sm">Update Status</Label>
                <div className="grid gap-2 mt-2">
                  <Button
                    size="sm"
                    variant={editingEvent.status === 'scheduled' ? 'default' : 'outline'}
                    onClick={() => handleUpdateEventStatus('scheduled')}
                  >
                    Scheduled
                  </Button>
                  <Button
                    size="sm"
                    variant={editingEvent.status === 'completed' ? 'default' : 'outline'}
                    onClick={() => handleUpdateEventStatus('completed')}
                  >
                    Completed
                  </Button>
                  <Button
                    size="sm"
                    variant={editingEvent.status === 'cancelled' ? 'default' : 'outline'}
                    onClick={() => handleUpdateEventStatus('cancelled')}
                  >
                    Cancelled
                  </Button>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button variant="outline" onClick={() => setIsEditEventOpen(false)} size="sm">
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Main Calendar View - Zenoti-style Resource Grid */}
      <div className={pageView === 'list' && clinic?.id ? "flex-1 min-h-0 overflow-y-auto pb-6 bg-white dark:bg-background -m-2 md:-m-3 lg:-m-4 p-2 md:p-3 lg:p-4" : "flex-1 flex flex-col min-w-0 min-h-[420px] h-[calc(100dvh-10rem)] md:h-[calc(100dvh-9.5rem)] overflow-hidden bg-white dark:bg-background -m-2 md:-m-3 lg:-m-4 p-2 md:p-3 lg:p-4"}>
        {pageView === 'list' && clinic?.id ? (
          <AppointmentDayList
            clinicId={clinic.id}
            activities={listQuery.data || []}
            isLoading={listQuery.isLoading}
            isFetching={listQuery.isFetching}
            date={currentMonth}
            onDateChange={(d) => { setCurrentMonth(d); setSelectedDate(d); }}
            onRefresh={() => listQuery.refetch()}
            showDoctorColumn
            patientBasePath="/doctor"
            onCreateInvoice={(a: ClinicAppointmentActivity) => {
              setBillingPatientId(a.patientId);
              setBillingPatientName(a.patientName);
              setBillingAppointmentId(a.type === 'session' ? a.scanReport?.appointmentId : a.id);
              setBillingProcedureId(a.procedureId);
              setBillingSessionId(a.type === 'session' ? a.id : undefined);
              setInvoiceSheetOpen(true);
            }}
            onCollectPayment={(a: ClinicAppointmentActivity) => {
              setBillingPatientId(a.patientId);
              setCollectSheetOpen(true);
            }}
            onJumpToCalendar={(a: ClinicAppointmentActivity) => { const d = new Date(a.time); setCurrentMonth(d); setSelectedDate(d); setPageView('calendar'); }}
          />
        ) : (
        <ResourceSchedulerGrid
          refreshKey={schedulerRefreshKey}
          initialDate={currentMonth}
          branchId={selectedBranchId || undefined}
          doctorId={clinic?.id ? undefined : user?.id}
          clinicId={clinic?.id}
          onDateChange={setCurrentMonth}
          hideHeader={true}
          layoutMode={layoutMode}
          onLayoutModeChange={setLayoutMode}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          filtersOpen={filtersOpen}
          onFiltersToggle={() => setFiltersOpen(!filtersOpen)}
          legendsOpen={legendsOpen}
          onLegendsToggle={() => setLegendsOpen(!legendsOpen)}
          onQuickBook={() => setBookingDrawerOpen(true)}
          searchQuery={searchQuery}
        />
        )}
      </div>

      {/* Quick Book (header + grid button) */}
      <BookingSheet
        open={bookingDrawerOpen}
        onOpenChange={setBookingDrawerOpen}
        selectedDate={currentMonth}
        branchId={selectedBranchId !== 'all' ? selectedBranchId : undefined}
        clinicId={clinic?.id}
        doctorId={user?.id}
        onBookingComplete={() => { setBookingDrawerOpen(false); handleAppointmentCreated(); }}
      />

      {selectedSlot && (
        <BookingSheet
          open={schedulingDialogOpen}
          onOpenChange={setSchedulingDialogOpen}
          selectedDate={selectedSlot.date}
          selectedTime={selectedSlot.time || undefined}
          branchId={selectedBranchId !== 'all' ? selectedBranchId : undefined}
          clinicId={clinic?.id}
          doctorId={user?.id}
          onBookingComplete={handleAppointmentCreated}
        />
      )}


      <QuickInvoiceSheet
        open={invoiceSheetOpen}
        onOpenChange={(o) => {
          setInvoiceSheetOpen(o);
          if (!o) {
            setBillingPatientId(undefined);
            setBillingPatientName(undefined);
            setBillingAppointmentId(undefined);
            setBillingProcedureId(undefined);
            setBillingSessionId(undefined);
          }
        }}
        clinicId={clinic?.id || ''}
        branchId={selectedBranchId !== 'all' ? selectedBranchId : undefined}
        showAttribution={false}
        patientId={billingPatientId}
        patientName={billingPatientName}
        appointmentId={billingAppointmentId}
        defaultProcedureId={billingProcedureId}
        sessionId={billingSessionId}
        onInvoiceCreated={() => {
          setInvoiceSheetOpen(false);
          setBillingPatientId(undefined);
          setBillingPatientName(undefined);
          setBillingAppointmentId(undefined);
          setBillingProcedureId(undefined);
          setBillingSessionId(undefined);
          void listQuery.refetch();
          handleAppointmentCreated();
        }}
      />

      <QuickCollectSheet
        open={collectSheetOpen}
        onOpenChange={(o) => { setCollectSheetOpen(o); if (!o) setBillingPatientId(undefined); }}
        clinicId={clinic?.id}
        patientId={billingPatientId}
        onCollected={() => {
          void listQuery.refetch();
          handleAppointmentCreated();
        }}
        openBillingHubHref="/clinic-admin/billing-hub"
      />

      <QuickRefundSheet
        open={refundSheetOpen}
        onOpenChange={setRefundSheetOpen}
        openRefundsHref="/clinic-admin/refunds"
      />

      {isClinicAdmin && (
        <AddExpenseDialog
          open={expenseSheetOpen}
          onOpenChange={setExpenseSheetOpen}
          branchId={selectedBranchId !== 'all' ? selectedBranchId : undefined}
          variant="sheet"
        />
      )}

      {user?.id && (
        <AddPatientDialog
          doctorId={user.id}
          onPatientAdded={loadPatients}
          variant="sheet"
          open={addPatientSheetOpen}
          onOpenChange={setAddPatientSheetOpen}
        />
      )}

      <Dialog open={procedureBookingOpen} onOpenChange={setProcedureBookingOpen}>
        <DialogContent className="max-w-6xl w-[95vw] h-[88vh] p-0 flex flex-col gap-0">
          <DialogHeader className="px-4 py-3 border-b">
            <DialogTitle className="text-base">Book Procedure</DialogTitle>
          </DialogHeader>
          <div className="flex-1 min-h-0 overflow-hidden">
            <CalendarProcedureBooking
              selectedDate={currentMonth}
              clinicId={clinic?.id}
              doctorId={user?.id}
              branchId={selectedBranchId}
              onCancel={() => setProcedureBookingOpen(false)}
              onDone={() => {
                setProcedureBookingOpen(false);
                handleAppointmentCreated();
              }}
            />
          </div>
        </DialogContent>
      </Dialog>

      {clinic?.id && user?.id && (
        <SellPackageDialog
          open={sellPackageOpen}
          onOpenChange={setSellPackageOpen}
          clinicId={clinic.id}
          doctorId={user.id}
          onSuccess={() => {
            setSellPackageOpen(false);
            loadEvents();
          }}
        />
      )}
    </div>
  );
};
