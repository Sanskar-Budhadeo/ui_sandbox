import { supabase } from '@/integrations/supabase/client';

export interface TemporaryPatientId {
  id: string;
  patient_id: string;
  clinic_patient_id: string | null;
  patient_id_original: string | null;
  patient_id_is_temporary: boolean;
  patient_id_revision_count: number;
}

export function canReviseTemporaryId(temporary: boolean, revisions: number, hasAppointment: boolean) {
  return temporary && revisions === 0 && !hasAppointment;
}

export async function reviseTemporaryPatientId(clinicId: string, relationshipId: string, newId: string) {
  const { data, error } = await supabase.rpc('revise_temporary_patient_id', {
    p_clinic_id: clinicId, p_relationship_id: relationshipId, p_new_id: newId.trim(),
  });
  if (error) throw error;
  return data;
}