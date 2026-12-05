import { supabase } from '@/integrations/supabase/client';
import { readActivePractitioner } from '@/shared/practitioner/activePractitioner';

export type CaseSheetEventType = 'created' | 'saved' | 'signed' | 'unlocked' | 'viewed' | 'printed';

export interface CaseSheetEventRow {
  id: string;
  case_sheet_id: string;
  patient_id: string;
  clinic_id: string | null;
  event_type: CaseSheetEventType;
  actor_id: string | null;
  actor_name: string | null;
  details: Record<string, any> | null;
  created_at: string;
}

interface LogArgs {
  caseSheetId?: string | null;
  patientId?: string | null;
  clinicId?: string | null;
  eventType: CaseSheetEventType;
  details?: Record<string, any>;
}

const actorCache: { userId?: string; name?: string } = {};

async function resolveActor() {
  if (actorCache.userId) return actorCache;
  const { data } = await supabase.auth.getUser();
  const user = data?.user;
  if (!user) return actorCache;
  actorCache.userId = user.id;
  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', user.id)
    .maybeSingle();
  actorCache.name = profile?.full_name || user.email || undefined;
  return actorCache;
}

/**
 * Records one entry in the case sheet history. Fire-and-forget: a failure here
 * must never block saving, signing or opening a case sheet.
 */
export async function logCaseSheetEvent({ caseSheetId, patientId, clinicId, eventType, details }: LogArgs) {
  if (!caseSheetId || !patientId) return;
  try {
    // On shared clinic stations the practitioner unlocked with their PIN owns the entry.
    const unlocked = readActivePractitioner();
    const actor = unlocked
      ? { userId: unlocked.userId, name: unlocked.name }
      : await resolveActor();
    await supabase.from('derma_case_sheet_events').insert({
      case_sheet_id: caseSheetId,
      patient_id: patientId,
      clinic_id: clinicId ?? null,
      event_type: eventType,
      actor_id: actor.userId ?? null,
      actor_name: actor.name ?? null,
      details: details ?? {},
    } as any);
  } catch {
    /* history logging is best-effort */
  }
}

/** Logs a "viewed" entry at most once per sheet per browser session. */
export async function logCaseSheetView(args: Omit<LogArgs, 'eventType'>) {
  if (!args.caseSheetId) return;
  const key = `cs-view:${args.caseSheetId}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
  } catch {
    /* private mode — log anyway */
  }
  await logCaseSheetEvent({ ...args, eventType: 'viewed' });
}

export async function fetchCaseSheetEvents(caseSheetId: string): Promise<CaseSheetEventRow[]> {
  const { data, error } = await supabase
    .from('derma_case_sheet_events')
    .select('*')
    .eq('case_sheet_id', caseSheetId)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data || []) as unknown as CaseSheetEventRow[];
}

export async function fetchPatientCaseSheetEvents(patientId: string, clinicId?: string): Promise<CaseSheetEventRow[]> {
  let query = supabase
    .from('derma_case_sheet_events')
    .select('*')
    .eq('patient_id', patientId);
  if (clinicId) query = query.eq('clinic_id', clinicId);
  const { data, error } = await query
    .order('created_at', { ascending: false })
    .limit(300);
  if (error) throw error;
  return (data || []) as unknown as CaseSheetEventRow[];
}
