import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { startOfDay, endOfDay, subDays, format, differenceInDays } from 'date-fns';
import { useTimedQuery } from '@/lib/perf/useTimedQuery';

interface DailyRevenue {
  date: string;
  amount: number;
}

interface CollectionBreakdown {
  paid: number;
  pending: number;
  overdue: number;
}

interface SessionTypeCount {
  type: string;
  count: number;
}

interface ProcedureCompletionStats {
  total: number;
  completed: number;
  inProgress: number;
}

interface HeatmapCell {
  week: number;
  day: number;
  count: number;
}

interface MonthlyComparisonPoint {
  day: number;
  thisMonth: number;
  lastMonth: number;
}

export interface TodayActivity {
  id: string;
  type: 'appointment' | 'procedure' | 'session';
  time: string;
  patientName: string;
  patientId?: string;
  description: string;
  status?: string;
}

export interface UpcomingProcedure {
  id: string;
  scheduledDate: string;
  patientName: string;
  patientId?: string;
  procedureName: string;
  sessionNumber: number;
}

export interface MilestoneItem {
  id: string;
  type: 'completed_treatment' | 'new_patient' | 'follow_up_due' | 'procedure_complete';
  patientName: string;
  patientId: string;
  description: string;
  date: string;
  icon: 'award' | 'star' | 'check' | 'calendar';
}

interface DashboardMetrics {
  todaysSessions: number;
  yesterdaySessions: number;
  activePatients: number;
  monthlySessions: number;
  lastMonthSessions: number;
  todaysProcedures: number;
  todaysRevenue: number;
  pendingPayments: number;
  monthlyRevenue: number;
  lastMonthRevenue: number;
  dailyRevenue: DailyRevenue[];
  collectionBreakdown: CollectionBreakdown;
  followUpsDue: number;
  incompleteSessions: number;
  avgSessionsPerPatient: number;
  topSessionType: string;
  sparklineData: {
    sessions: number[];
    revenue: number[];
  };
  sessionTypeDistribution: SessionTypeCount[];
  procedureCompletionStats: ProcedureCompletionStats;
  weeklyHeatmap: HeatmapCell[];
  monthlyComparison: MonthlyComparisonPoint[];
  todayActivities: TodayActivity[];
  upcomingProcedures: UpcomingProcedure[];
  milestones: MilestoneItem[];
}

interface DateRangeParam {
  from: Date;
  to: Date;
}

const fetchTodayActivities = async (
  doctorId: string,
  branchId: string,
  bookingIds: string[],
  bookings: any[],
  clinicId: string
): Promise<TodayActivity[]> => {
  const today = new Date().toISOString().split('T')[0];
  const todayEnd = new Date(today + 'T23:59:59').toISOString();
  const hasBranchFilter = branchId && branchId !== 'all';

  // Fetch appointments, procedure sessions, scan sessions in parallel
  let appointmentsQuery = supabase
    .from('appointments')
    .select(`id, appointment_date, appointment_type, status, patient_id, profiles!appointments_patient_id_fkey(full_name)`)
    .eq('doctor_id', doctorId).eq('clinic_id', clinicId)
    .gte('appointment_date', today)
    .lte('appointment_date', todayEnd);
  if (hasBranchFilter) appointmentsQuery = appointmentsQuery.eq('branch_id', branchId);

  let sessionsQuery = supabase
    .from('patient_scan_sessions')
    .select('id, created_at, session_type, patient_id, session_status')
    .eq('doctor_id', doctorId).eq('clinic_id', clinicId)
    .gte('created_at', today)
    .lte('created_at', todayEnd);
  if (hasBranchFilter) sessionsQuery = sessionsQuery.eq('branch_id', branchId);

  const procedureSessionsPromise = bookingIds.length > 0
    ? supabase
        .from('procedure_sessions')
        .select('id, scheduled_date, session_number, status, booking_id')
        .in('booking_id', bookingIds)
        .gte('scheduled_date', today)
        .lte('scheduled_date', todayEnd)
    : Promise.resolve({ data: [] as any[] });

  const [appointmentsResult, sessionsResult, procedureSessionsResult] = await Promise.all([
    appointmentsQuery,
    sessionsQuery,
    procedureSessionsPromise,
  ]);

  const appointments = appointmentsResult.data || [];
  const sessions = sessionsResult.data || [];
  const procedureSessions = procedureSessionsResult.data || [];

  // Gather IDs for batch lookup
  const procedureIds = [...new Set(bookings.map(b => b.procedure_id).filter(Boolean))] as string[];
  const procedurePatientIds = [...new Set(bookings.map(b => b.patient_id).filter(Boolean))] as string[];
  const sessionPatientIds = sessions.map(s => s.patient_id).filter(Boolean);
  const allPatientIds = [...new Set([...procedurePatientIds, ...sessionPatientIds])];

  const [procedureTypesResult, patientsResult] = await Promise.all([
    procedureIds.length > 0
      ? supabase.from('procedure_types').select('id, type_name').in('id', procedureIds)
      : Promise.resolve({ data: [] as any[] }),
    allPatientIds.length > 0
      ? supabase.from('profiles').select('id, full_name').in('id', allPatientIds)
      : Promise.resolve({ data: [] as any[] }),
  ]);

  const procedureTypes = procedureTypesResult.data || [];
  const patients = patientsResult.data || [];

  const allActivities: TodayActivity[] = [
    ...appointments.map(apt => ({
      id: apt.id,
      type: 'appointment' as const,
      time: apt.appointment_date,
      patientName: (apt.profiles as any)?.full_name || 'Unknown',
      patientId: (apt as any).patient_id || undefined,
      description: apt.appointment_type.replace('_', ' '),
      status: apt.status,
    })),
    ...procedureSessions.map(session => {
      const booking = bookings.find(b => b.id === session.booking_id);
      const patient = patients.find(p => p.id === booking?.patient_id);
      const procedureType = procedureTypes.find(pt => pt.id === booking?.procedure_id);
      return {
        id: session.id,
        type: 'procedure' as const,
        time: session.scheduled_date,
        patientName: patient?.full_name || 'Unknown',
        patientId: booking?.patient_id || undefined,
        description: `${procedureType?.type_name || 'Procedure'} (Session ${session.session_number})`,
        status: session.status,
      };
    }),
    ...sessions.map(sess => {
      const patient = patients.find(p => p.id === sess.patient_id);
      return {
        id: sess.id,
        type: 'session' as const,
        time: sess.created_at,
        patientName: patient?.full_name || 'Unknown',
        patientId: sess.patient_id || undefined,
        description: `${sess.session_type} - ${sess.session_status?.replace(/_/g, ' ') || 'Unknown'}`,
        status: sess.session_status,
      };
    }),
  ];

  allActivities.sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());
  return allActivities;
};

const fetchUpcomingProcedures = async (
  bookingIds: string[],
  bookings: any[]
): Promise<UpcomingProcedure[]> => {
  if (bookingIds.length === 0) return [];

  const today = new Date().toISOString().split('T')[0];
  const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];

  const { data: sessions } = await supabase
    .from('procedure_sessions')
    .select('id, scheduled_date, session_number, status, booking_id')
    .in('booking_id', bookingIds)
    .gte('scheduled_date', today)
    .lte('scheduled_date', nextWeek)
    .order('scheduled_date', { ascending: true })
    .limit(3);

  if (!sessions?.length) return [];

  const procedureIds = [...new Set(bookings.map(b => b.procedure_id).filter(Boolean))] as string[];
  const patientIds = [...new Set(bookings.map(b => b.patient_id).filter(Boolean))] as string[];

  const [procedureTypesResult, patientsResult] = await Promise.all([
    procedureIds.length > 0
      ? supabase.from('procedure_types').select('id, type_name').in('id', procedureIds)
      : Promise.resolve({ data: [] as any[] }),
    patientIds.length > 0
      ? supabase.from('profiles').select('id, full_name').in('id', patientIds)
      : Promise.resolve({ data: [] as any[] }),
  ]);

  return sessions.map(session => {
    const booking = bookings.find(b => b.id === session.booking_id);
    const patient = (patientsResult.data || []).find(p => p.id === booking?.patient_id);
    const procedureType = (procedureTypesResult.data || []).find(pt => pt.id === booking?.procedure_id);
    return {
      id: session.id,
      scheduledDate: session.scheduled_date,
      patientName: patient?.full_name || 'Unknown',
      patientId: booking?.patient_id || undefined,
      procedureName: procedureType?.type_name || 'Procedure',
      sessionNumber: session.session_number,
    };
  });
};

const fetchMilestones = async (doctorId: string, clinicId: string): Promise<MilestoneItem[]> => {
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
  const allMilestones: MilestoneItem[] = [];

  const [newPatientsResult, completedSessionsResult] = await Promise.all([
    supabase
      .from('clinic_patient_relationships')
      .select(`id, created_at, patient:profiles!clinic_patient_relationships_patient_id_fkey(id, full_name)`)
      .eq('registered_by_doctor_id', doctorId).eq('clinic_id', clinicId)
      .eq('relationship_status', 'active')
      .gte('created_at', weekAgo)
      .order('created_at', { ascending: false })
      .limit(3),
    supabase
      .from('patient_scan_sessions')
      .select(`id, session_date, session_type, patient:profiles!patient_scan_sessions_patient_id_fkey(id, full_name)`)
      .eq('doctor_id', doctorId).eq('clinic_id', clinicId)
      .eq('session_status', 'completed')
      .gte('session_date', weekAgo)
      .order('session_date', { ascending: false })
      .limit(3),
  ]);

  (newPatientsResult.data || []).forEach(p => {
    allMilestones.push({
      id: `new-${p.id}`,
      type: 'new_patient',
      patientName: (p.patient as any)?.full_name || 'Unknown',
      patientId: (p.patient as any)?.id || '',
      description: 'New patient registered',
      date: p.created_at,
      icon: 'star',
    });
  });

  (completedSessionsResult.data || []).forEach(s => {
    allMilestones.push({
      id: `session-${s.id}`,
      type: 'completed_treatment',
      patientName: (s.patient as any)?.full_name || 'Unknown',
      patientId: (s.patient as any)?.id || '',
      description: `${s.session_type?.replace('_', ' ')} completed`,
      date: s.session_date,
      icon: 'check',
    });
  });

  allMilestones.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  return allMilestones.slice(0, 4);
};

export const fetchDashboardMetrics = async (
  doctorId: string,
  branchId: string,
  dateRange: DateRangeParam,
  clinicId?: string
): Promise<DashboardMetrics> => {
  if (!clinicId) throw new Error('Clinic context required');
  const rangeFrom = startOfDay(dateRange.from);
  const rangeTo = endOfDay(dateRange.to);
  const rangeDays = differenceInDays(rangeTo, rangeFrom) + 1;

  const prevFrom = startOfDay(subDays(rangeFrom, rangeDays));
  const prevTo = endOfDay(subDays(rangeFrom, 1));

  const hasBranchFilter = branchId && branchId !== 'all';

  // Period sessions
  let periodQuery = supabase
    .from('patient_scan_sessions')
    .select('id', { count: 'exact', head: true })
    .eq('doctor_id', doctorId).eq('clinic_id', clinicId)
    .gte('session_date', rangeFrom.toISOString())
    .lte('session_date', rangeTo.toISOString());
  if (hasBranchFilter) periodQuery = periodQuery.eq('branch_id', branchId);

  let prevPeriodQuery = supabase
    .from('patient_scan_sessions')
    .select('id', { count: 'exact', head: true })
    .eq('doctor_id', doctorId).eq('clinic_id', clinicId)
    .gte('session_date', prevFrom.toISOString())
    .lte('session_date', prevTo.toISOString());
  if (hasBranchFilter) prevPeriodQuery = prevPeriodQuery.eq('branch_id', branchId);

  let bookingsQuery = supabase
    .from('procedure_bookings')
    .select('id, patient_id, procedure_id, branch_id, clinic_procedures!inner(clinic_id)')
    .eq('doctor_id', doctorId).eq('clinic_procedures.clinic_id', clinicId);
  if (hasBranchFilter) bookingsQuery = bookingsQuery.eq('branch_id', branchId);

  const revenueFromDate = format(prevFrom, 'yyyy-MM-dd');
  let revenueQuery = clinicId
    ? supabase
        .from('invoices')
        .select('invoice_date, total_amount, paid_amount, balance_amount, status')
        .eq('clinic_id', clinicId)
        .eq('doctor_id', doctorId).eq('clinic_id', clinicId)
        .gte('invoice_date', revenueFromDate)
    : null;
  if (revenueQuery && hasBranchFilter) {
    revenueQuery = revenueQuery.eq('branch_id', branchId);
  }

  let sessionsDataQuery = supabase
    .from('patient_scan_sessions')
    .select('session_date, patient_id, session_type')
    .eq('doctor_id', doctorId).eq('clinic_id', clinicId)
    .gte('session_date', rangeFrom.toISOString())
    .lte('session_date', rangeTo.toISOString());
  if (hasBranchFilter) sessionsDataQuery = sessionsDataQuery.eq('branch_id', branchId);

  let prevSessionsDataQuery = supabase
    .from('patient_scan_sessions')
    .select('session_date')
    .eq('doctor_id', doctorId).eq('clinic_id', clinicId)
    .gte('session_date', prevFrom.toISOString())
    .lte('session_date', prevTo.toISOString());
  if (hasBranchFilter) prevSessionsDataQuery = prevSessionsDataQuery.eq('branch_id', branchId);

  let followUpsQuery = supabase
    .from('appointments')
    .select('id', { count: 'exact', head: true })
    .eq('doctor_id', doctorId).eq('clinic_id', clinicId)
    .eq('status', 'scheduled')
    .gte('appointment_date', rangeFrom.toISOString())
    .lte('appointment_date', rangeTo.toISOString())
    .is('deleted_at', null);
  if (hasBranchFilter) followUpsQuery = followUpsQuery.eq('branch_id', branchId);

  let incompleteQuery = supabase
    .from('patient_scan_sessions')
    .select('id', { count: 'exact', head: true })
    .eq('doctor_id', doctorId).eq('clinic_id', clinicId)
    .neq('session_status', 'completed')
    .gte('session_date', rangeFrom.toISOString())
    .lte('session_date', rangeTo.toISOString());
  if (hasBranchFilter) incompleteQuery = incompleteQuery.eq('branch_id', branchId);

  let procedureStatsQuery = supabase
    .from('procedure_bookings')
    .select('booking_status, completed_sessions, total_sessions, clinic_procedures!inner(clinic_id)')
    .eq('doctor_id', doctorId).eq('clinic_procedures.clinic_id', clinicId);
  if (hasBranchFilter) procedureStatsQuery = procedureStatsQuery.eq('branch_id', branchId);

  // Execute ALL queries in parallel — including milestones
  const [
    periodResult,
    prevPeriodResult,
    activePatientsResult,
    bookingsResult,
    revenueResult,
    sessionsDataResult,
    prevSessionsDataResult,
    followUpsResult,
    incompleteResult,
    procedureStatsResult,
    milestonesResult,
  ] = await Promise.all([
    periodQuery,
    prevPeriodQuery,
    supabase
      .from('clinic_patient_relationships')
      .select('id', { count: 'exact', head: true })
      .eq('registered_by_doctor_id', doctorId).eq('clinic_id', clinicId)
      .eq('relationship_status', 'active'),
    bookingsQuery,
    revenueQuery || Promise.resolve({ data: [] as any[] }),
    sessionsDataQuery,
    prevSessionsDataQuery,
    followUpsQuery,
    incompleteQuery,
    procedureStatsQuery,
    fetchMilestones(doctorId, clinicId),
  ]);

  const bookings = bookingsResult.data || [];
  const bookingIds = bookings.map((b) => b.id);

  // Now fetch today activities, upcoming procedures, and today's procedure count in parallel
  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);

  const procedureCountPromise = bookingIds.length > 0
    ? supabase
        .from('procedure_sessions')
        .select('id', { count: 'exact', head: true })
        .in('booking_id', bookingIds)
        .gte('scheduled_date', todayStart.toISOString())
        .lte('scheduled_date', todayEnd.toISOString())
    : Promise.resolve({ count: 0 });

  const [proceduresCount, todayActivities, upcomingProcedures] = await Promise.all([
    procedureCountPromise,
    fetchTodayActivities(doctorId, branchId, bookingIds, bookings, clinicId),
    fetchUpcomingProcedures(bookingIds, bookings),
  ]);

  // Revenue calculations
  const invoices = revenueResult.data || [];
  const rangeFromStr = format(rangeFrom, 'yyyy-MM-dd');
  const rangeToStr = format(rangeTo, 'yyyy-MM-dd');
  const prevFromStr = format(prevFrom, 'yyyy-MM-dd');
  const prevToStr = format(prevTo, 'yyyy-MM-dd');

  const periodRevenue = invoices
    .filter((inv) => inv.invoice_date >= rangeFromStr && inv.invoice_date <= rangeToStr)
    .reduce((sum, inv) => sum + Number(inv.paid_amount || 0), 0);

  const prevPeriodRevenue = invoices
    .filter((inv) => inv.invoice_date >= prevFromStr && inv.invoice_date <= prevToStr)
    .reduce((sum, inv) => sum + Number(inv.paid_amount || 0), 0);

  const pendingPayments = invoices
    .filter((inv) => inv.invoice_date >= rangeFromStr && inv.invoice_date <= rangeToStr && inv.status !== 'cancelled' && inv.status !== 'paid')
    .reduce((sum, inv) => sum + Number(inv.balance_amount || 0), 0);

  const barDays = Math.min(rangeDays, 7);
  const dailyRevenue: DailyRevenue[] = [];
  for (let i = barDays - 1; i >= 0; i--) {
    const d = subDays(rangeTo, i);
    const dateStr = format(d, 'yyyy-MM-dd');
    const dayTotal = invoices
      .filter((inv) => inv.invoice_date === dateStr)
      .reduce((sum, inv) => sum + Number(inv.paid_amount || 0), 0);
    dailyRevenue.push({ date: dateStr, amount: dayTotal });
  }

  const collectionBreakdown: CollectionBreakdown = {
    paid: invoices
      .filter((inv) => inv.invoice_date >= rangeFromStr && inv.invoice_date <= rangeToStr && inv.status === 'paid')
      .reduce((sum, inv) => sum + Number(inv.total_amount || 0), 0),
    pending: invoices
      .filter((inv) => inv.invoice_date >= rangeFromStr && inv.invoice_date <= rangeToStr && (inv.status === 'pending' || inv.status === 'partial'))
      .reduce((sum, inv) => sum + Number(inv.balance_amount || 0), 0),
    overdue: invoices
      .filter((inv) => inv.invoice_date >= rangeFromStr && inv.invoice_date <= rangeToStr && inv.status === 'overdue')
      .reduce((sum, inv) => sum + Number(inv.balance_amount || 0), 0),
  };

  const sessionDates = sessionsDataResult.data || [];
  const sessionsSparkline: number[] = [];
  const revenueSparkline: number[] = [];
  for (let i = barDays - 1; i >= 0; i--) {
    const dateStr = format(subDays(rangeTo, i), 'yyyy-MM-dd');
    sessionsSparkline.push(
      sessionDates.filter((s) => s.session_date?.startsWith(dateStr)).length
    );
    revenueSparkline.push(
      dailyRevenue.find((d) => d.date === dateStr)?.amount || 0
    );
  }

  const uniquePatients = new Set(sessionDates.map((s) => s.patient_id)).size;
  const avgSessionsPerPatient = uniquePatients > 0 ? sessionDates.length / uniquePatients : 0;

  const typeCounts: Record<string, number> = {};
  sessionDates.forEach((s) => {
    const t = (s as any).session_type || 'General';
    typeCounts[t] = (typeCounts[t] || 0) + 1;
  });
  const topSessionType = Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'N/A';
  const sessionTypeDistribution: SessionTypeCount[] = Object.entries(typeCounts)
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count);

  const procBookings = procedureStatsResult.data || [];
  const procedureCompletionStats: ProcedureCompletionStats = {
    total: procBookings.length,
    completed: procBookings.filter((b) => b.booking_status === 'completed').length,
    inProgress: procBookings.filter((b) => b.booking_status === 'active' || b.booking_status === 'in_progress').length,
  };

  const weeklyHeatmap: HeatmapCell[] = [];
  for (let week = 0; week < 4; week++) {
    for (let day = 0; day < 7; day++) {
      const weekStart = subDays(rangeTo, (3 - week) * 7 + (6 - day));
      const dateStr = format(weekStart, 'yyyy-MM-dd');
      const count = sessionDates.filter((s) => s.session_date?.startsWith(dateStr)).length;
      weeklyHeatmap.push({ week, day, count });
    }
  }

  const prevSessions = prevSessionsDataResult.data || [];
  const comparisonDays = Math.min(rangeDays, 31);
  const monthlyComparison: MonthlyComparisonPoint[] = [];
  for (let d = 0; d < comparisonDays; d++) {
    const thisDate = format(subDays(rangeTo, comparisonDays - 1 - d), 'yyyy-MM-dd');
    const prevDate = format(subDays(prevTo, comparisonDays - 1 - d), 'yyyy-MM-dd');
    monthlyComparison.push({
      day: d + 1,
      thisMonth: sessionDates.filter((s) => s.session_date?.startsWith(thisDate)).length,
      lastMonth: prevSessions.filter((s) => s.session_date?.startsWith(prevDate)).length,
    });
  }

  return {
    todaysSessions: periodResult.count || 0,
    yesterdaySessions: prevPeriodResult.count || 0,
    activePatients: activePatientsResult.count || 0,
    monthlySessions: periodResult.count || 0,
    lastMonthSessions: prevPeriodResult.count || 0,
    todaysProcedures: (proceduresCount as any).count || 0,
    todaysRevenue: periodRevenue,
    pendingPayments,
    monthlyRevenue: periodRevenue,
    lastMonthRevenue: prevPeriodRevenue,
    dailyRevenue,
    collectionBreakdown,
    followUpsDue: followUpsResult.count || 0,
    incompleteSessions: incompleteResult.count || 0,
    avgSessionsPerPatient,
    topSessionType,
    sparklineData: {
      sessions: sessionsSparkline,
      revenue: revenueSparkline,
    },
    sessionTypeDistribution,
    procedureCompletionStats,
    weeklyHeatmap,
    monthlyComparison,
    todayActivities,
    upcomingProcedures,
    milestones: milestonesResult,
  };
};

export const useDoctorDashboardMetrics = (
  doctorId: string | undefined,
  branchId: string = 'all',
  dateRange?: { from: Date; to: Date },
  clinicId?: string
) => {
  const effectiveRange = dateRange || {
    from: startOfDay(subDays(new Date(), 29)),
    to: endOfDay(new Date()),
  };

  return useTimedQuery('doctor-dashboard.metrics', {
    queryKey: ['doctor-dashboard-metrics', doctorId, branchId, clinicId, effectiveRange.from.toISOString(), effectiveRange.to.toISOString()],
    queryFn: () => fetchDashboardMetrics(doctorId || '', branchId, effectiveRange, clinicId),
    enabled: !!doctorId && !!clinicId,
    staleTime: 120000,
    refetchInterval: 120000,
  }, 'metrics');
};
