import { supabase } from '@/integrations/supabase/client';

export interface ClinicSearchPatient {
  id: string; full_name: string; phone: string | null; email: string | null;
  clinic_patient_id: string; patient_code: string | null;
}

/**
 * Server-side clinic patient search: the database matches every word against
 * name, phone, email and the clinic patient ID (clinic_patient_id wins over
 * patient_code) and returns only the top matches — the browser never downloads
 * the full clinic roster.
 */
export async function searchClinicPatients(clinicId: string, query: string, limit = 50): Promise<ClinicSearchPatient[]> {
  const { data, error } = await (supabase.rpc as any)('search_clinic_patients', {
    p_clinic_id: clinicId, p_query: query.trim(), p_limit: limit,
  });
  if (error) throw error;
  return ((data as any[]) || []).map((r) => ({
    id: r.id, full_name: r.full_name || '', phone: r.phone ?? null, email: r.email ?? null,
    clinic_patient_id: r.clinic_patient_id || '', patient_code: r.patient_code ?? null,
  }));
}

/** Same search for screens that only know the signed-in user (resolves their clinic first). */
export async function searchMyClinicPatients(query: string, clinicId?: string | null): Promise<ClinicSearchPatient[]> {
  let id = clinicId || null;
  if (!id) {
    const { data } = await supabase.rpc('current_user_clinic_id');
    id = (data as string | null) || null;
  }
  if (!id) return [];
  return searchClinicPatients(id, query);
}
