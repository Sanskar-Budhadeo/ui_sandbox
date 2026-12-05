import { supabase } from '@/integrations/supabase/client';
import { resolveClinicId } from '@/shared/hooks/usePatientSearch';
import { clinicPatientDisplayId } from '@/lib/clinicPatientDisplayId';

/**
 * The Patient ID shown for a patient: the signed-in user's own clinic row only,
 * preferring clinic_patient_id over the auto patient_code. Never another clinic's ID.
 */
export async function fetchClinicPatientId(patientId: string, clinicId?: string | null): Promise<string | null> {
  let cid = clinicId ?? null;
  if (!cid) {
    const { data } = await supabase.auth.getUser();
    if (data.user?.id) cid = await resolveClinicId(data.user.id);
  }
  if (!cid) return null;
  const { data } = await supabase
    .from('clinic_patient_relationships')
    .select('clinic_patient_id, patient_code')
    .eq('patient_id', patientId).eq('clinic_id', cid).is('deleted_at', null)
    .limit(1).maybeSingle();
  return data ? clinicPatientDisplayId(data as any) || null : null;
}
