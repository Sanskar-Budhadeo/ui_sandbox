import { supabase } from '@/integrations/supabase/client';
import { fetchAllRows, fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';

/** Names live in profiles; keep both IDs because clinical and staffing references differ. */
export async function loadClinicDoctors(clinicId: string | null | undefined, verifiedOnly = false) {
  if (!clinicId) return [];
  let query = supabase.from('doctor_profiles').select('id, user_id').eq('clinic_id', clinicId).order('id');
  if (verifiedOnly) query = query.eq('is_verified', true);
  const { data: doctors, error } = await fetchAllRows(query);
  if (error) throw error;
  const { data: names, error: nameError } = await fetchAllRowsIn(
    ids => supabase.from('profiles').select('id, full_name').in('id', ids).order('id'),
    (doctors || []).map(d => d.user_id),
  );
  if (nameError) throw nameError;
  const byUser = new Map((names || []).map(p => [p.id, p.full_name]));
  return (doctors || []).map(d => ({ id: d.id as string, user_id: d.user_id as string, full_name: String(byUser.get(d.user_id) || 'Doctor') }))
    .sort((a, b) => a.full_name.localeCompare(b.full_name));
}