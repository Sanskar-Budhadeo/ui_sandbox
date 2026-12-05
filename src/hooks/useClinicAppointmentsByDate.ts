import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { startOfDay, endOfDay } from 'date-fns';
import type { AppointmentActivity } from '@/doctor/hooks/useDoctorAppointmentsByDate';

export type ClinicAppointmentActivity = AppointmentActivity & { doctorName?: string };

const diffMinutes = (start?: string | null, end?: string | null): number | undefined => {
  if (!start || !end) return undefined;
  const ms = new Date(end).getTime() - new Date(start).getTime();
  if (!Number.isFinite(ms) || ms <= 0) return undefined;
  return Math.max(1, Math.round(ms / 60000));
};

const fetchClinicActivities = async (
  clinicId: string,
  branchId: string,
  date: Date | { from?: Date; to?: Date },
  searchQuery?: string,
): Promise<ClinicAppointmentActivity[]> => {
  const fromDate = date instanceof Date ? date : (date.from || new Date());
  const toDate = date instanceof Date ? date : (date.to || date.from || new Date());
  const hasBranchFilter = branchId && branchId !== 'all';

  // One server call returns the whole day (visits, procedure sessions, scans) with names resolved.
  const { data, error } = await (supabase as any).rpc('get_clinic_day_activities', {
    _clinic_id: clinicId,
    _branch_id: hasBranchFilter ? branchId : null,
    _day_start: startOfDay(fromDate).toISOString(),
    _day_end: endOfDay(toDate).toISOString(),
  });
  if (error) throw error;
  let activities = mapClinicDayActivities(data, searchQuery);

  // Fallback enrichment for any activities where patientCode is still missing
  const missingIds = [...new Set(activities.filter(a => !a.patientCode && a.patientId).map(a => a.patientId!))];
  if (missingIds.length > 0) {
    const { data: rels } = await supabase
      .from('clinic_patient_relationships')
      .select('patient_id, clinic_patient_id, patient_code')
      .eq('clinic_id', clinicId)
      .in('patient_id', missingIds)
      .is('deleted_at', null);

    const codeMap = new Map<string, string>();
    (rels || []).forEach((r: any) => {
      const code = (r.clinic_patient_id || r.patient_code || '').trim();
      if (code) codeMap.set(r.patient_id, code);
    });

    const stillMissing = missingIds.filter(id => !codeMap.has(id));
    if (stillMissing.length > 0) {
      const { data: profs } = await supabase
        .from('profiles')
        .select('id, clinic_patient_id, patient_code')
        .in('id', stillMissing);
      (profs || []).forEach((p: any) => {
        const code = (p.clinic_patient_id || p.patient_code || '').trim();
        if (code) codeMap.set(p.id, code);
      });
    }

    if (codeMap.size > 0) {
      activities = activities.map(a => {
        if (a.patientCode || !a.patientId) return a;
        const code = codeMap.get(a.patientId);
        return code ? { ...a, patientCode: code } : a;
      });
    }
  }

  return activities;
};

export const mapClinicDayActivities = (data: any, searchQuery?: string): ClinicAppointmentActivity[] => {
  const appointments = (data?.appointments as any[]) || [];
  const procedureSessions = (data?.procedure_sessions as any[]) || [];
  const sessions = (data?.scan_sessions as any[]) || [];

  const scanByAppt: Record<string, { sessionId: string; type: string; analysisId?: string; appointmentId?: string; createdAt?: string }> = {};
  sessions.forEach((s) => {
    const linkedReport = s.report;
    const finished = !!linkedReport || !!s.completed_at
      || ['completed', 'analyzed', 'report_ready'].includes(String(s.session_status || '').toLowerCase());
    // Only a finished scan counts as done — an opened, empty session does not.
    if (s.appointment_id && finished) {
      const candidate = {
        sessionId: s.id,
        type: linkedReport?.type || (s.session_type || 'facial').toLowerCase(),
        analysisId: linkedReport?.analysis_id,
        appointmentId: s.appointment_id,
        createdAt: linkedReport?.created_at || s.completed_at || s.created_at,
      };
      const existing = scanByAppt[s.appointment_id];
      if (!existing || new Date(candidate.createdAt || 0).getTime() > new Date(existing.createdAt || 0).getTime()) {
        scanByAppt[s.appointment_id] = candidate;
      }
    }
  });

  let out: ClinicAppointmentActivity[] = [
    ...appointments.map((apt) => {
      const t = (apt.appointment_type || '').toLowerCase();
      const isWalkin = t.includes('walk');
      return {
        id: apt.id,
        type: isWalkin ? ('walkin' as const) : ('appointment' as const),
        time: apt.appointment_date,
        patientName: apt.patient_name || 'Unknown',
        patientId: apt.patient_id || undefined,
        patientCode: apt.patient_code || apt.clinic_patient_id || undefined,
        description: (apt.appointment_type || '').replace(/_/g, ' '),
        status: apt.status,
        rawAppointmentType: apt.appointment_type,
        scanReport: scanByAppt[apt.id] || (
          (apt.ai_scan_session_id || apt.scan_session_id) && apt.linked_analysis_id
            ? {
                sessionId: apt.ai_scan_session_id || apt.scan_session_id,
                type: 'facial',
                analysisId: apt.linked_analysis_id || undefined,
                appointmentId: apt.id,
              }
            : null
        ),
        doctorName: apt.doctor_name || undefined,
        invoiceId: apt.invoice_id || null,
        paymentStatus: apt.payment_status || null,
        durationMinutes:
          diffMinutes(apt.service_started_at, apt.service_completed_at) ??
          (apt.duration_minutes ? Number(apt.duration_minutes) : undefined) ??
          (apt.predicted_duration ? Number(apt.predicted_duration) : undefined),
      };
    }),
    ...procedureSessions.map((ps) => ({
      id: ps.id,
      type: 'procedure' as const,
      time: ps.scheduled_date,
      patientName: ps.patient_name || 'Unknown',
      patientId: ps.patient_id,
      patientCode: ps.patient_code || ps.clinic_patient_id || undefined,
      description: `${ps.procedure_name || 'Procedure'} (Session ${ps.session_number})`,
      status: ps.status,
      procedureId: ps.procedure_id,
      bookingId: ps.booking_id,
      invoiceId: ps.invoice_id || null,
      paymentStatus: null,
      doctorName: ps.doctor_name || undefined,
      durationMinutes: diffMinutes(ps.scheduled_date, ps.completed_at),
    })),
    ...sessions.map((s) => ({
      id: s.id,
      type: 'session' as const,
      time: s.created_at,
      patientName: s.patient_name || 'Unknown',
      patientId: s.patient_id,
      patientCode: s.patient_code || s.clinic_patient_id || undefined,
      description: `${s.session_type} - ${(s.session_status || '').replace(/_/g, ' ')}`,
      status: s.session_status,
      doctorName: s.doctor_name || undefined,
      scanReport: {
        sessionId: s.id,
        type: s.report?.type || (s.session_type || 'facial').toLowerCase(),
        analysisId: s.report?.analysis_id,
        appointmentId: s.appointment_id || undefined,
        createdAt: s.report?.created_at || s.completed_at || s.created_at,
      },
      durationMinutes: diffMinutes(s.created_at, s.completed_at),
    })),
  ];

  out.sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());

  if (searchQuery && searchQuery.trim()) {
    const q = searchQuery.trim().toLowerCase();
    out = out.filter(a =>
      a.patientName.toLowerCase().includes(q) ||
      (a.doctorName || '').toLowerCase().includes(q) ||
      (a.patientCode || '').toLowerCase().includes(q) ||
      (a.description || '').toLowerCase().includes(q)
    );
  }

  return out;
};

export function useClinicAppointmentsByDate(
  clinicId: string | undefined,
  branchId: string,
  date: Date | { from?: Date; to?: Date },
  searchQuery?: string,
) {
  const fromDate = date instanceof Date ? date : (date.from || new Date());
  const toDate = date instanceof Date ? date : (date.to || date.from || new Date());
  const dateKey = `${fromDate.toDateString()}_${toDate.toDateString()}`;
  const cleanSearch = (searchQuery || '').trim().toLowerCase();
  return useQuery({
    queryKey: ['clinic-appointments-by-date', clinicId, branchId, dateKey, cleanSearch],
    queryFn: () => clinicId ? fetchClinicActivities(clinicId, branchId, date, cleanSearch) : Promise.resolve([]),
    enabled: !!clinicId,
  });
}
