import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { startOfDay, endOfDay } from 'date-fns';

export interface AppointmentActivity {
  id: string;
  type: 'appointment' | 'procedure' | 'session' | 'walkin';
  time: string;
  patientName: string;
  patientId?: string;
  patientCode?: string;
  description: string;
  status?: string;
  rawAppointmentType?: string;
  scanReport?: { sessionId: string; type: string; analysisId?: string; appointmentId?: string; createdAt?: string } | null;
  procedureId?: string;
  bookingId?: string;
  durationMinutes?: number;
  invoiceId?: string | null;
  paymentStatus?: string | null;
}

const diffMinutes = (start?: string | null, end?: string | null): number | undefined => {
  if (!start || !end) return undefined;
  const ms = new Date(end).getTime() - new Date(start).getTime();
  if (!Number.isFinite(ms) || ms <= 0) return undefined;
  return Math.max(1, Math.round(ms / 60000));
};

export const fetchActivities = async (
  doctorId: string,
  branchId: string,
  date: Date,
  clinicIdHint?: string | null
): Promise<AppointmentActivity[]> => {
  // Always limit to one clinic: a doctor working at several clinics must not
  // see other clinics' visits under "All branches".
  const clinicId = clinicIdHint;
  if (!clinicId) return [];
  const dayStart = startOfDay(date).toISOString();
  const dayEnd = endOfDay(date).toISOString();
  const hasBranchFilter = branchId && branchId !== 'all';

  // Appointments
  let aptQuery = supabase
    .from('appointments')
    .select(
        `id, appointment_date, appointment_type, status, patient_id, linked_analysis_id, ai_scan_session_id, scan_session_id,
       duration_minutes, predicted_duration, service_started_at, service_completed_at,
       profiles!appointments_patient_id_fkey(full_name, patient_code, clinic_patient_id)`
    )
    .eq('doctor_id', doctorId)
    .eq('clinic_id', clinicId)
    .gte('appointment_date', dayStart)
    .lte('appointment_date', dayEnd)
    .is('deleted_at', null);
  if (hasBranchFilter) aptQuery = aptQuery.eq('branch_id', branchId);

  // Scan sessions
  let sessQuery = supabase
    .from('patient_scan_sessions')
    .select('id, created_at, completed_at, session_type, patient_id, session_status, appointment_id')
    .eq('doctor_id', doctorId).eq('clinic_id', clinicId)
    .gte('created_at', dayStart)
    .lte('created_at', dayEnd);
  if (hasBranchFilter) sessQuery = sessQuery.eq('branch_id', branchId);

  // Procedure bookings to derive procedure sessions
  let bookingsQuery = supabase
    .from('procedure_bookings')
    .select('id, patient_id, procedure_id, branch_id, clinic_procedures!inner(clinic_id)')
    .eq('doctor_id', doctorId).eq('clinic_procedures.clinic_id', clinicId);
  if (hasBranchFilter) bookingsQuery = bookingsQuery.eq('branch_id', branchId);

  const [aptRes, sessRes, bookingsRes] = await Promise.all([
    aptQuery,
    sessQuery,
    bookingsQuery,
  ]);

  const appointments = aptRes.data || [];
  const sessions = sessRes.data || [];
  const bookings = bookingsRes.data || [];
  const bookingIds = bookings.map((b: any) => b.id);

  const procSessionsRes = bookingIds.length
    ? await supabase
        .from('procedure_sessions')
        .select('id, scheduled_date, session_number, status, booking_id, completed_at')
        .in('booking_id', bookingIds)
        .gte('scheduled_date', dayStart)
        .lte('scheduled_date', dayEnd)
    : { data: [] as any[] };

  const procedureSessions = procSessionsRes.data || [];

  // Lookups
  const procedureIds = [...new Set(bookings.map((b: any) => b.procedure_id).filter(Boolean))] as string[];
  const patientIds = [
    ...new Set([
      ...bookings.map((b: any) => b.patient_id).filter(Boolean),
      ...sessions.map((s: any) => s.patient_id).filter(Boolean),
    ]),
  ];

  const [procTypesRes, patientsRes] = await Promise.all([
    procedureIds.length
      ? supabase.from('procedure_types').select('id, type_name').in('id', procedureIds)
      : Promise.resolve({ data: [] as any[] }),
    patientIds.length
      ? supabase.from('profiles').select('id, full_name, patient_code, clinic_patient_id').in('id', patientIds)
      : Promise.resolve({ data: [] as any[] }),
  ]);

  const procedureTypes = procTypesRes.data || [];
  const patients = patientsRes.data || [];

  const sessionIds = sessions.map((s: any) => s.id).filter(Boolean);
  const [skinReports, facialReports, hairReports] = sessionIds.length
    ? await Promise.all([
        supabase.from('targeted_skin_analysis').select('id, session_id, created_at').in('session_id', sessionIds),
        supabase.from('comprehensive_facial_analysis').select('id, session_id, created_at').in('session_id', sessionIds),
        supabase.from('comprehensive_hair_analysis').select('id, session_id, created_at').in('session_id', sessionIds),
      ])
    : [
        { data: [] as any[] },
        { data: [] as any[] },
        { data: [] as any[] },
      ];

  const reportBySession = new Map<string, { analysisId: string; type: string; createdAt?: string }>();
  [
    ...((skinReports.data as any[]) || []).map((r) => ({ ...r, type: 'skin' })),
    ...((facialReports.data as any[]) || []).map((r) => ({ ...r, type: 'facial' })),
    ...((hairReports.data as any[]) || []).map((r) => ({ ...r, type: 'hair' })),
  ].forEach((r) => {
    const existing = reportBySession.get(r.session_id);
    if (!existing || new Date(r.created_at || 0).getTime() > new Date(existing.createdAt || 0).getTime()) {
      reportBySession.set(r.session_id, { analysisId: r.id, type: r.type, createdAt: r.created_at });
    }
  });

  const scanByAppt: Record<string, { sessionId: string; type: string; analysisId?: string; appointmentId?: string; createdAt?: string }> = {};
  sessions.forEach((s: any) => {
    if (s.appointment_id) {
      const linkedReport = reportBySession.get(s.id);
      const candidate = {
        sessionId: s.id,
        type: linkedReport?.type || (s.session_type || 'facial').toLowerCase(),
        analysisId: linkedReport?.analysisId,
        appointmentId: s.appointment_id,
        createdAt: linkedReport?.createdAt || s.completed_at || s.created_at,
      };
      const existing = scanByAppt[s.appointment_id];
      if (!existing || new Date(candidate.createdAt || 0).getTime() > new Date(existing.createdAt || 0).getTime()) {
        scanByAppt[s.appointment_id] = candidate;
      }
    }
  });

  const out: AppointmentActivity[] = [
    ...appointments.map((apt: any) => {
      const t = (apt.appointment_type || '').toLowerCase();
      const isWalkin = t.includes('walk');
      return {
        id: apt.id,
        type: isWalkin ? 'walkin' as const : 'appointment' as const,
        time: apt.appointment_date,
        patientName: apt.profiles?.full_name || 'Unknown',
        patientId: apt.patient_id || undefined,
        patientCode: apt.profiles?.clinic_patient_id || apt.profiles?.patient_code || undefined,
        description: (apt.appointment_type || '').replace(/_/g, ' '),
        status: apt.status,
        rawAppointmentType: apt.appointment_type,
        scanReport: scanByAppt[apt.id] || (
          apt.ai_scan_session_id || apt.scan_session_id
            ? {
                sessionId: apt.ai_scan_session_id || apt.scan_session_id,
                type: 'facial',
                analysisId: apt.linked_analysis_id || undefined,
                appointmentId: apt.id,
              }
            : null
        ),
        durationMinutes:
          diffMinutes(apt.service_started_at, apt.service_completed_at) ??
          (apt.duration_minutes ? Number(apt.duration_minutes) : undefined) ??
          (apt.predicted_duration ? Number(apt.predicted_duration) : undefined),
      };
    }),
    ...procedureSessions.map((ps: any) => {
      const booking = bookings.find((b: any) => b.id === ps.booking_id);
      const patient = patients.find((p: any) => p.id === booking?.patient_id);
      const pt = procedureTypes.find((x: any) => x.id === booking?.procedure_id);
      return {
        id: ps.id,
        type: 'procedure' as const,
        time: ps.scheduled_date,
        patientName: patient?.full_name || 'Unknown',
        patientId: booking?.patient_id,
        patientCode: patient?.clinic_patient_id || patient?.patient_code || undefined,
        description: `${pt?.type_name || 'Procedure'} (Session ${ps.session_number})`,
        status: ps.status,
        procedureId: booking?.procedure_id,
        bookingId: booking?.id,
        durationMinutes: diffMinutes(ps.scheduled_date, ps.completed_at),
      };
    }),
    ...sessions.map((s: any) => {
      const patient = patients.find((p: any) => p.id === s.patient_id);
      const linkedReport = reportBySession.get(s.id);
      return {
        id: s.id,
        type: 'session' as const,
        time: s.created_at,
        patientName: patient?.full_name || 'Unknown',
        patientId: s.patient_id,
        patientCode: patient?.clinic_patient_id || patient?.patient_code || undefined,
        description: `${s.session_type} - ${(s.session_status || '').replace(/_/g, ' ')}`,
        status: s.session_status,
        scanReport: {
          sessionId: s.id,
          type: linkedReport?.type || (s.session_type || 'facial').toLowerCase(),
          analysisId: linkedReport?.analysisId,
          appointmentId: s.appointment_id || undefined,
          createdAt: linkedReport?.createdAt || s.completed_at || s.created_at,
        },
        durationMinutes: diffMinutes(s.created_at, s.completed_at),
      };
    }),
  ];

  out.sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());
  return out;
};

export function useDoctorAppointmentsByDate(
  doctorId: string | undefined,
  branchId: string,
  date: Date,
  clinicId?: string | null
) {
  return useQuery({
    queryKey: ['doctor-appointments-by-date', doctorId, branchId, clinicId ?? null, date.toDateString()],
    queryFn: () => doctorId && clinicId ? fetchActivities(doctorId, branchId, date, clinicId) : Promise.resolve([]),
    enabled: !!doctorId && !!clinicId,
  });
}
