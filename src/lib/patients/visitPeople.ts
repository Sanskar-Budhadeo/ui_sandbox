import { supabase } from '@/integrations/supabase/client';
import { fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';

export interface VisitPeople {
  createdBy: string | null;
  consultingDoctor: string | null;
  therapist: string | null;
  performedBy: string | null;
  supervisingDoctor: string | null;
}

/** An action author is not evidence that they performed a treatment. */
export function resolveVisitPeople(appointment: any, session: any, names: Map<string, string>): VisitPeople {
  return {
    createdBy: names.get(appointment.created_by) || null,
    consultingDoctor: names.get(appointment.doctor_id) || null,
    therapist: names.get(appointment.therapist_id || session?.therapist_id) || null,
    performedBy: session?.therapist_signed_at
      ? session.therapist_name || names.get(session.therapist_id) || null
      : null,
    supervisingDoctor: names.get(session?.supervised_by) || null,
  };
}

export const VISIT_PEOPLE_LABELS = [
  ['Created by', 'createdBy'],
  ['Consulting doctor', 'consultingDoctor'],
  ['Assigned therapist', 'therapist'],
  ['Treatment performed by (signed)', 'performedBy'],
  ['Supervising doctor', 'supervisingDoctor'],
] as const;

export async function loadVisitPeople(clinicId: string, appointments: any[], extraIds: string[] = []) {
  const sessionIds = [...new Set(appointments.map(a => a.procedure_session_id).filter(Boolean))] as string[];
  const { data: sessions, error } = await fetchAllRowsIn(
    ids => supabase.from('procedure_sessions')
      .select('id, therapist_id, therapist_name, therapist_signed_at, supervised_by')
      .eq('clinic_id', clinicId).in('id', ids), sessionIds);
  if (error) throw error;
  const bySession = new Map((sessions || []).map((s: any) => [s.id, s]));
  const ids = [...new Set([
    ...extraIds,
    ...appointments.flatMap(a => [a.created_by, a.doctor_id, a.therapist_id]),
    ...(sessions || []).flatMap((s: any) => [s.therapist_id, s.supervised_by]),
  ].filter(Boolean))] as string[];
  const { data: profiles, error: profileError } = await fetchAllRowsIn(
    batch => supabase.from('profiles').select('id, full_name').in('id', batch), ids);
  if (profileError) throw profileError;
  const names = new Map<string, string>();
  (profiles || []).forEach((p: any) => { if (p.full_name) names.set(p.id, p.full_name); });
  return {
    names,
    people: new Map(appointments.map(a => [a.id, resolveVisitPeople(a, bySession.get(a.procedure_session_id), names)])),
  };
}