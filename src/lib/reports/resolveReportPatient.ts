import { differenceInYears, parseISO } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { clinicPatientDisplayId } from '@/lib/clinicPatientDisplayId';

/** Resolve report identity only through the scan's clinic relationship. */
export async function resolveReportPatient(analysis: any): Promise<{ patientId: string | null; patientAge: number | null }> {
  const empty = { patientId: null, patientAge: null };
  const patientId = analysis?.patient_id;
  if (!patientId) return empty;
  let clinicId = analysis?.clinic_id;
  if (!clinicId && analysis?.session_id) {
    const { data } = await supabase.from('patient_scan_sessions').select('clinic_id').eq('id', analysis.session_id).maybeSingle();
    clinicId = data?.clinic_id;
  }
  if (!clinicId) return empty;
  const { data: relationship } = await supabase.from('clinic_patient_relationships')
    .select('clinic_patient_id, patient_code').eq('patient_id', patientId).eq('clinic_id', clinicId)
    .is('deleted_at', null).limit(1).maybeSingle();
  if (!relationship) return empty;
  const { data: profile } = await supabase.from('profiles').select('birth_date, age').eq('id', patientId).maybeSingle();
  const referenceDate = analysis.created_at ? parseISO(analysis.created_at) : new Date();
  const age = profile?.birth_date ? differenceInYears(referenceDate, parseISO(profile.birth_date)) : profile?.age;
  return {
    patientId: clinicPatientDisplayId(relationship) || null,
    patientAge: typeof age === 'number' && Number.isFinite(age) && age > 0 ? age : null,
  };
}