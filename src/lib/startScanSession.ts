import { supabase } from '@/integrations/supabase/client';

export interface StartScanSessionArgs {
  patientId: string;
  scanType: string;
  sessionType?: 'baseline' | 'follow_up';
  baselineSessionId?: string | null;
  appointmentId?: string | null;
  branchId?: string | null;
  clinicId?: string | null;
}

export interface StartScanSessionResult {
  sessionId: string;
  appointmentId: string | null;
}

/**
 * Atomically creates a dermatoscope scan session via the `start_scan_session`
 * RPC. The RPC runs with elevated privileges so it can:
 *  - link (or create) the appointment and flip it to in-progress
 *  - resolve clinic/branch when the client doesn't know them
 *  - ensure the doctor-patient relationship exists (needed for later reads)
 *
 * This avoids the previous failure mode where the direct insert passed but the
 * follow-up `select()` was filtered by RLS, surfacing as
 * "Failed to start scan session".
 */
export async function startScanSession(
  args: StartScanSessionArgs,
): Promise<StartScanSessionResult> {
  const sessionType =
    args.sessionType === 'follow_up' && args.baselineSessionId ? 'follow_up' : 'baseline';

  const { data, error } = await (supabase as any).rpc('start_scan_session', {
    p_patient_id: args.patientId,
    p_scan_type: args.scanType,
    p_session_type: sessionType,
    p_baseline_session_id: sessionType === 'follow_up' ? args.baselineSessionId : null,
    p_appointment_id: args.appointmentId ?? null,
    p_branch_id: args.branchId ?? null,
    p_clinic_id: args.clinicId ?? null,
  });

  if (error) {
    throw new Error(
      error.message || error.details || error.hint || 'Could not create the scan session.',
    );
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.session_id) {
    throw new Error('The scan session was not created. Please try again.');
  }

  return { sessionId: row.session_id as string, appointmentId: (row.appointment_id ?? null) as string | null };
}
