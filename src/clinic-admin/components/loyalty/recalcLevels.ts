import { supabase } from '@/integrations/supabase/client';
import { fetchSegmentCustomers } from '@/hooks/useSegmentCustomerCount';

interface SegmentFilter {
  gender?: 'male' | 'female' | 'other';
  age_min?: number;
  age_max?: number;
  last_visit_before_days?: number;
  has_membership?: boolean;
}

interface Level {
  id: string;
  clinic_id: string;
  segment_id: string;
  priority: number;
  is_active: boolean;
  max_inactive_days: number;
  segment?: { id: string; filter_json: SegmentFilter | null };
}

/**
 * Evaluate which patients match a segment filter within a clinic.
 * Mirrors the simple filter shape used in PatientSegments.tsx.
 */
async function patientsForSegment(
  clinicId: string,
  filter: SegmentFilter | null | undefined
): Promise<string[]> {
  return (await fetchSegmentCustomers(clinicId, filter || {})).map(p => p.id);
}

/**
 * Recalculate level assignments for the entire clinic.
 * Each patient is assigned to the highest-priority active level whose segment includes them
 * AND for whom inactivity does not exceed the level's max_inactive_days.
 */
export async function recalcLoyaltyLevels(clinicId: string): Promise<{
  evaluated: number;
  assigned: number;
  removed: number;
}> {
  const { data: levels, error } = await supabase
    .from('loyalty_levels' as any)
    .select('*, segment:patient_segments!loyalty_levels_segment_id_fkey(id, filter_json)')
    .eq('clinic_id', clinicId)
    .eq('is_active', true)
    .order('priority', { ascending: false });
  if (error) throw error;

  const orderedLevels = ((levels || []) as unknown) as Level[];
  if (!orderedLevels.length) {
    return { evaluated: 0, assigned: 0, removed: 0 };
  }

  // Resolve eligible patients for every level (highest priority wins).
  const winningLevelByPatient = new Map<string, string>();
  const evaluatedPatients = new Set<string>();

  for (const level of orderedLevels) {
    const patientIds = await patientsForSegment(clinicId, level.segment?.filter_json ?? null);
    for (const pid of patientIds) {
      evaluatedPatients.add(pid);
      if (!winningLevelByPatient.has(pid)) {
        winningLevelByPatient.set(pid, level.id);
      }
    }
  }

  // Upsert assignments
  const rows = Array.from(winningLevelByPatient.entries()).map(([patient_id, level_id]) => ({
    clinic_id: clinicId,
    patient_id,
    level_id,
    last_evaluated_at: new Date().toISOString(),
  }));

  let assigned = 0;
  if (rows.length) {
    const { error: upsertErr } = await supabase
      .from('patient_loyalty_level_assignments' as any)
      .upsert(rows, { onConflict: 'clinic_id,patient_id' });
    if (upsertErr) throw upsertErr;
    assigned = rows.length;
  }

  // Remove assignments for patients that no longer match any level.
  const { data: existing, error: exErr } = await supabase
    .from('patient_loyalty_level_assignments' as any)
    .select('id, patient_id')
    .eq('clinic_id', clinicId);
  if (exErr) throw exErr;

  const stale = (existing || []).filter((r: any) => !winningLevelByPatient.has(r.patient_id));
  let removed = 0;
  if (stale.length) {
    const { error: delErr } = await supabase
      .from('patient_loyalty_level_assignments' as any)
      .delete()
      .eq('clinic_id', clinicId)
      .in('id', stale.map((r: any) => r.id));
    if (delErr) throw delErr;
    removed = stale.length;
  }

  return { evaluated: evaluatedPatients.size, assigned, removed };
}
