import { supabase } from '@/integrations/supabase/client';

export type SessionType = 'baseline' | 'follow_up';

interface GetOrCreateOptions {
  clinicId: string | null | undefined;
  patientId: string;
  doctorId: string;
  sessionType: SessionType;
  baselineSessionId?: string | null;
  sessionNotes?: string | null;
  branchId?: string | null;
  /**
   * Appointment to link this scan session to. If undefined, we attempt to
   * auto-resolve the patient's current/active appointment with this doctor
   * for today. Pass `null` to explicitly skip resolution.
   */
  appointmentId?: string | null;
  /**
   * Reuse window in hours. If an active session exists for this
   * patient+doctor+sessionType created within the window AND has no
   * captured work, return it instead of inserting a duplicate.
   */
  reuseWindowHours?: number;
}

/**
 * Best-effort lookup of the currently active appointment for a patient with
 * a given doctor today. Returns null if nothing reasonable is found.
 */
export async function resolveCurrentAppointmentId(
  patientId: string,
  doctorId: string,
  clinicId?: string | null,
): Promise<string | null> {
  if (!clinicId) return null;
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).toISOString();
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1).toISOString();

  const { data } = await supabase
    .from('appointments')
    .select('id, status, appointment_date')
    .eq('patient_id', patientId)
    .eq('doctor_id', doctorId).eq('clinic_id', clinicId)
    .is('deleted_at', null)
    .gte('appointment_date', start)
    .lt('appointment_date', end)
    .in('status', ['in_progress', 'in_consultation', 'arrived', 'checked_in', 'scheduled', 'confirmed'])
    .order('appointment_date', { ascending: false })
    .limit(1);

  return data?.[0]?.id ?? null;
}

/** Validate explicit clinic context; never infer it from shared identities. */
export async function resolveClinicId(opts: { clinicId?: string | null; patientId?: string | null; doctorId?: string | null; branchId?: string | null }): Promise<string | null> {
  const clinicId = opts.clinicId;
  if (!clinicId) return null;
  if (opts.branchId) {
    const { data, error } = await supabase.from('clinic_branches').select('id').eq('id', opts.branchId).eq('clinic_id', clinicId).maybeSingle();
    if (error || !data) throw new Error('Branch is not in the selected clinic');
  }
  if (opts.patientId) {
    const { data, error } = await supabase.from('clinic_patient_relationships').select('id').eq('patient_id', opts.patientId).eq('clinic_id', clinicId).is('deleted_at', null).maybeSingle();
    if (error || !data) throw new Error('Patient is not registered in the selected clinic');
  }
  return clinicId;
}

/**
 * Returns an existing in-progress scan session if one exists for the same
 * patient + doctor + session_type within `reuseWindowHours` (default 24h),
 * otherwise inserts a new row. Always tries to attach an appointment_id.
 */
export async function getOrCreateScanSession(opts: GetOrCreateOptions) {
  const {
    patientId,
    doctorId,
    clinicId,
    sessionType,
    baselineSessionId = null,
    sessionNotes = null,
    branchId = null,
    appointmentId,
    reuseWindowHours = 24,
  } = opts;

  const resolvedClinicId = await resolveClinicId({ clinicId, patientId, doctorId, branchId });
  if (!resolvedClinicId) throw new Error('Select a clinic before creating a scan');
  for (const [table, id] of [['appointments', appointmentId], ['patient_scan_sessions', baselineSessionId]] as const) {
    if (!id) continue;
    const { data, error } = await supabase.from(table).select('id').eq('id', id).eq('clinic_id', resolvedClinicId).eq('patient_id', patientId).maybeSingle();
    if (error || !data) throw new Error('Scan reference is not in the selected patient and clinic');
  }

  // Resolve appointment if caller didn't pass one explicitly (undefined).
  // `null` means caller explicitly wants no appointment link.
  const resolvedAppointmentId =
    appointmentId === undefined
      ? await resolveCurrentAppointmentId(patientId, doctorId, resolvedClinicId).catch(() => null)
      : appointmentId;

  const since = new Date(Date.now() - reuseWindowHours * 60 * 60 * 1000).toISOString();

  // Look for an existing active+empty session we can reuse.
  const reuseQuery = supabase
    .from('patient_scan_sessions')
    .select('*')
    .eq('patient_id', patientId)
    .eq('doctor_id', doctorId).eq('clinic_id', resolvedClinicId)
    .eq('session_type', sessionType)
    .eq('session_status', 'active')
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(1);

  const { data: existing } = await reuseQuery;
  const reuseCandidate = existing?.[0] as any;

  // Only reuse if the candidate has no real work yet (0% completion).
  if (
    reuseCandidate &&
    (reuseCandidate.completion_percentage == null || reuseCandidate.completion_percentage === 0)
  ) {
    const updates: Record<string, any> = {};
    if (sessionNotes && sessionNotes !== reuseCandidate.session_notes) {
      updates.session_notes = reuseCandidate.session_notes
        ? `${reuseCandidate.session_notes}\n${sessionNotes}`
        : sessionNotes;
    }
    if (resolvedAppointmentId && !reuseCandidate.appointment_id) {
      updates.appointment_id = resolvedAppointmentId;
    }
    if (Object.keys(updates).length > 0) {
      await supabase
        .from('patient_scan_sessions')
        .update(updates as any)
        .eq('id', reuseCandidate.id).eq('clinic_id', resolvedClinicId);
      return { ...reuseCandidate, ...updates };
    }
    return reuseCandidate;
  }

  // Resolve clinic_id explicitly — there is no DB trigger, and RLS
  // policies on patient_scan_sessions filter by clinic_id, so inserting
  // with NULL renders the row invisible/unusable to subsequent queries.

  const insertPayload: any = {
    doctor_id: doctorId,
    patient_id: patientId,
    clinic_id: resolvedClinicId,
    session_type: sessionType,
    session_status: 'active',
    session_notes: sessionNotes,
    branch_id: branchId,
  };
  if (resolvedClinicId) insertPayload.clinic_id = resolvedClinicId;
  if (baselineSessionId) insertPayload.baseline_session_id = baselineSessionId;
  if (resolvedAppointmentId) insertPayload.appointment_id = resolvedAppointmentId;

  const { data, error } = await (supabase
    .from('patient_scan_sessions') as any)
    .insert(insertPayload)
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Filter helper used by patient-chart queries to hide abandoned/empty
 * scan sessions older than 1 hour. Real sessions have either captured
 * work (completion_percentage > 0) or were started very recently.
 */
export function isMeaningfulScanSession(s: {
  completion_percentage?: number | null;
  completed_at?: string | null;
  created_at?: string | null;
  analyses_count?: number | null;
  artifacts_count?: number | null;
  session_status?: string | null;
}) {
  if ((s.artifacts_count ?? 0) > 0) return true;
  if ((s.analyses_count ?? 0) > 0) return true;
  if ((s.completion_percentage ?? 0) > 0) return true;
  if (s.session_status === 'completed') return true;
  if (s.completed_at) return true;
  if (!s.created_at) return true;
  return Date.now() - new Date(s.created_at).getTime() < 60 * 60 * 1000;
}

/**
 * Centralized scan completion. Marks the session completed AND propagates
 * the linkage onto the parent appointment so the calendar's
 * "View Scan Report" lookup is O(1).
 *
 * - Always updates patient_scan_sessions (status + completed_at + completion%)
 * - If the session has an appointment_id, also stamps the appointment with
 *   ai_scan_status / ai_scan_completed_at / ai_scan_session_id / linked_analysis_id
 * - Appointment update failures NEVER cause the session update to fail —
 *   they're logged but swallowed so the scan data is never lost.
 */
export async function completeScanSession(
  sessionId: string,
  opts: {
    analysisId?: string | null;
    completionPercentage?: number | null;
    /** If true, also flip pre-scan appointment statuses to 'scan_done'. Default true. */
    advanceAppointmentStatus?: boolean;
  } = {},
): Promise<{ appointmentId: string | null; status: 'completed' | 'failed' } | null> {
  if (!sessionId) return null;
  const { analysisId = null, completionPercentage = null, advanceAppointmentStatus = true } = opts;
  const now = new Date().toISOString();

  try {
    // Determine whether a usable report exists for this session.
    // Counts as a report if: explicit analysisId, non-zero completion%, OR
    // an analysis_results row already references this session.
    let hasReport = !!analysisId || (completionPercentage ?? 0) > 0;
    if (!hasReport) {
      const { count } = await (supabase as any)
        .from('analysis_results')
        .select('id', { count: 'exact', head: true })
        .eq('session_id', sessionId);
      hasReport = (count ?? 0) > 0;
    }

    const finalStatus: 'completed' | 'failed' = hasReport ? 'completed' : 'failed';

    const sessionUpdate: Record<string, any> = {
      session_status: finalStatus,
      completed_at: now,
    };
    if (completionPercentage !== null) sessionUpdate.completion_percentage = completionPercentage;

    const { data: sessionRow, error: sessionErr } = await (supabase
      .from('patient_scan_sessions') as any)
      .update(sessionUpdate)
      .eq('id', sessionId)
      .select('id, appointment_id, clinic_id, patient_id')
      .maybeSingle();

    if (sessionErr) {
      console.error('[completeScanSession] session update failed:', sessionErr);
      return null;
    }

    const appointmentId = (sessionRow as any)?.appointment_id ?? null;
    if (!appointmentId) return { appointmentId: null, status: finalStatus };

    try {
      const apptUpdate: Record<string, any> = {
        ai_scan_status: finalStatus,
        ai_scan_completed_at: now,
        ai_scan_session_id: sessionId,
        // also populate legacy column so older lookups keep working
        scan_session_id: sessionId,
      };
      if (analysisId) apptUpdate.linked_analysis_id = analysisId;

      // Check appointment and advance status forward when we actually got a report.
      const { data: apptRow } = await supabase
        .from('appointments')
        .select('status, checked_in_at')
        .eq('id', appointmentId).eq('clinic_id', sessionRow?.clinic_id || '00000000-0000-0000-0000-000000000000').eq('patient_id', sessionRow?.patient_id)
        .maybeSingle();

      if (!apptRow) return { appointmentId: null, status: finalStatus };
      if (!apptRow.checked_in_at) {
        apptUpdate.checked_in_at = now;
      }

      if (advanceAppointmentStatus && hasReport) {
        const cur = (apptRow as any)?.status as string | undefined;
        const advanceable = new Set([
          'scheduled', 'confirmed', 'arrived', 'checked_in',
          'in_progress', 'pending_ai_scan',
        ]);
        if (cur && advanceable.has(cur)) apptUpdate.status = 'scan_done';
      }

      const { error: apptErr } = await supabase
        .from('appointments')
        .update(apptUpdate as any)
        .eq('id', appointmentId).eq('clinic_id', sessionRow?.clinic_id || '00000000-0000-0000-0000-000000000000').eq('patient_id', sessionRow?.patient_id);
      if (apptErr) {
        console.error('[completeScanSession] appointment update FAILED', {
          appointmentId, sessionId, error: apptErr,
        });
      } else {
        // Verify the write actually took (RLS can silently filter UPDATEs)
        const { data: verify } = await supabase
          .from('appointments')
          .select('ai_scan_status, ai_scan_session_id')
          .eq('id', appointmentId).eq('clinic_id', sessionRow?.clinic_id || '00000000-0000-0000-0000-000000000000').eq('patient_id', sessionRow?.patient_id)
          .maybeSingle();
        if (!verify || (verify as any).ai_scan_status !== finalStatus) {
          console.warn('[completeScanSession] appointment update accepted but row not updated (likely RLS)', {
            appointmentId, sessionId, verify,
          });
        }
      }
    } catch (e) {
      console.error('[completeScanSession] appointment update threw:', e);
    }

    return { appointmentId, status: finalStatus };
  } catch (e) {
    console.error('[completeScanSession] unexpected error:', e);
    return null;
  }
}
