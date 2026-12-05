import { supabase } from '@/integrations/supabase/client';

/** Clinic labels belong to the relationship, never to the patient's global identity. */
export async function updateClinicPatientCode(clinicId: string, relationshipId: string, code: string) {
  const value = code.trim();
  const { data: clash } = await supabase.from('clinic_patient_relationships')
    .select('id').eq('clinic_id', clinicId).neq('id', relationshipId)
    .or(`clinic_patient_id.eq.${value},patient_code.eq.${value}`).limit(1);
  if (clash && clash.length) throw new Error(`Patient ID ${value} is already used by another patient in this clinic`);
  const { data, error } = await supabase.from('clinic_patient_relationships')
    .update({ patient_code: value, clinic_patient_id: value } as any)
    .eq('id', relationshipId).eq('clinic_id', clinicId).select('id').single();
  if (error) throw error;
  return data;
}
