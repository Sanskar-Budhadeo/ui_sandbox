import { supabase } from '@/integrations/supabase/client';

export interface VitalsVisitContext {
  tokenId: string | null;
  sessionId: string | null;
}

/**
 * Resolves the visit context (token_id or session_id) for recording patient vitals.
 * The database requires vitals to be linked to a visit (token_id or session_id)
 * whenever a same-day token or scan session exists for the patient.
 */
export async function resolveVitalsContext({
  patientId,
  clinicId,
  appointmentId,
  sessionId,
  tokenId,
}: {
  patientId: string;
  clinicId?: string | null;
  appointmentId?: string | null;
  sessionId?: string | null;
  tokenId?: string | null;
}): Promise<VitalsVisitContext> {
  if (!clinicId) throw new Error('Select a clinic before recording vitals');
  if (appointmentId) {
    const { data, error } = await supabase.from('appointments').select('id')
      .eq('id', appointmentId).eq('clinic_id', clinicId).eq('patient_id', patientId).maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('Visit does not belong to the selected clinic and patient');
  }
  for (const [table, id] of [['clinic_tokens', tokenId], ['patient_scan_sessions', sessionId]] as const) {
    if (!id) continue;
    let query = supabase.from(table).select('id').eq('id', id).eq('clinic_id', clinicId).eq('patient_id', patientId);
    if (appointmentId) query = query.eq('appointment_id', appointmentId);
    const { data, error } = await query.maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('Visit reference does not belong to the selected clinic and patient');
  }
  let resolvedTokenId = tokenId || null;
  let resolvedSessionId = sessionId || null;

  // 1. If appointmentId is provided, look up associated clinic_token and scan session
  if (appointmentId) {
    if (!resolvedTokenId) {
      try {
        const { data: tokenRow } = await supabase
          .from('clinic_tokens')
          .select('id')
          .eq('clinic_id', clinicId)
          .eq('patient_id', patientId)
          .eq('appointment_id', appointmentId)
          .maybeSingle();
        if (tokenRow?.id) resolvedTokenId = tokenRow.id;
      } catch (err) {
        console.warn('Could not resolve token by appointmentId:', err);
      }
    }

    if (!resolvedSessionId) {
      try {
        const { data: sessionRow } = await supabase
          .from('patient_scan_sessions')
          .select('id')
          .eq('clinic_id', clinicId)
          .eq('patient_id', patientId)
          .eq('appointment_id', appointmentId)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (sessionRow?.id) resolvedSessionId = sessionRow.id;
      } catch (err) {
        console.warn('Could not resolve session by appointmentId:', err);
      }
    }
  }

  // 2. Fallback: Find same-day / recent clinic_token for patient (within last 36h)
  if (!resolvedTokenId && patientId && !appointmentId) {
    try {
      const since = new Date(Date.now() - 36 * 60 * 60 * 1000).toISOString();
      const { data: tokenRow } = await supabase
        .from('clinic_tokens')
        .select('id')
        .eq('clinic_id', clinicId)
        .eq('patient_id', patientId)
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (tokenRow?.id) resolvedTokenId = tokenRow.id;
    } catch (err) {
      console.warn('Could not resolve same-day token for patient:', err);
    }
  }

  // 3. Fallback: Find same-day / recent scan session for patient (within last 36h)
  if (!resolvedSessionId && patientId && !appointmentId) {
    try {
      const since = new Date(Date.now() - 36 * 60 * 60 * 1000).toISOString();
      const { data: sessionRow } = await supabase
        .from('patient_scan_sessions')
        .select('id')
        .eq('clinic_id', clinicId)
        .eq('patient_id', patientId)
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (sessionRow?.id) resolvedSessionId = sessionRow.id;
    } catch (err) {
      console.warn('Could not resolve same-day session for patient:', err);
    }
  }

  return {
    tokenId: resolvedTokenId,
    sessionId: resolvedSessionId,
  };
}

/**
 * Resolves the clinic that vitals must be filed under. Row-level security on
 * patient_vitals checks the clinic, so a null clinic_id makes every insert fail
 * for doctors and clinic admins. Screen context is only a fallback here.
 */
export async function resolveVitalsClinicId({
  patientId,
  appointmentId,
  fallbackClinicId,
}: {
  patientId: string;
  appointmentId?: string | null;
  fallbackClinicId?: string | null;
}): Promise<string | null> {
  if (!fallbackClinicId) return null;
  if (appointmentId) {
    const { data, error } = await supabase.from('appointments').select('id')
      .eq('id', appointmentId).eq('patient_id', patientId).eq('clinic_id', fallbackClinicId).maybeSingle();
    return !error && data ? fallbackClinicId : null;
  }
  const { data, error } = await supabase.from('clinic_patient_relationships').select('id')
    .eq('clinic_id', fallbackClinicId).eq('patient_id', patientId).limit(1).maybeSingle();
  return !error && data ? fallbackClinicId : null;
}

/**
 * Pre-fetches the latest recorded vitals for this appointment or patient today.
 */
export async function fetchLatestVitals({
  patientId,
  clinicId,
  appointmentId,
}: {
  patientId: string;
  clinicId?: string | null;
  appointmentId?: string | null;
}) {
  if (!clinicId) return null;
  if (appointmentId) {
    try {
      const { data } = await supabase
        .from('patient_vitals')
        .select('*')
        .eq('clinic_id', clinicId)
        .eq('patient_id', patientId)
        .eq('appointment_id', appointmentId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (data) return data;
    } catch (err) {
      console.warn('Failed to fetch appointment vitals:', err);
    }
  }

  if (patientId) {
    try {
      const since = new Date(Date.now() - 36 * 60 * 60 * 1000).toISOString();
      const { data } = await supabase
        .from('patient_vitals')
        .select('*')
        .eq('clinic_id', clinicId)
        .eq('patient_id', patientId)
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (data) return data;
    } catch (err) {
      console.warn('Failed to fetch recent patient vitals:', err);
    }
  }

  return null;
}
