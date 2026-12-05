import { supabase } from '@/integrations/supabase/client';
import type { ClinicPatient } from '@/hooks/useClinicPatients';

export type RegistryPatient = ClinicPatient & { is_temporary_id?: boolean };

export interface RegistryPageParams {
  clinicId: string;
  search?: string;
  segment?: string;
  temporaryOnly?: boolean;
  limit?: number;
  offset?: number;
}

export interface RegistryStats {
  total: number;
  new_this_month: number;
  consented: number;
  with_address: number;
  with_docs: number;
  temporary: number;
}

/** One server-filtered page of the clinic registry (get_clinic_patient_registry_page). */
export async function fetchClinicPatientRegistryPage(p: RegistryPageParams): Promise<{ total: number; rows: RegistryPatient[] }> {
  const { data, error } = await (supabase.rpc as any)('get_clinic_patient_registry_page', {
    p_clinic_id: p.clinicId,
    p_search: p.search?.trim() || null,
    p_segment: p.segment || 'total',
    p_temporary_only: !!p.temporaryOnly,
    p_limit: p.limit ?? 25,
    p_offset: p.offset ?? 0,
  });
  if (error) throw error;
  const res = (data || {}) as any;
  return { total: Number(res.total || 0), rows: (res.rows || []) as RegistryPatient[] };
}

/** Fetches every row matching the filters, 500 at a time, for export. */
export async function fetchAllRegistryMatches(p: Omit<RegistryPageParams, 'limit' | 'offset'>): Promise<RegistryPatient[]> {
  const out: RegistryPatient[] = [];
  for (let offset = 0; ; offset += 500) {
    const { total, rows } = await fetchClinicPatientRegistryPage({ ...p, limit: 500, offset });
    out.push(...rows);
    if (rows.length < 500 || out.length >= total) break;
  }
  return out;
}

export async function fetchClinicPatientRegistryStats(clinicId: string): Promise<RegistryStats> {
  const { data, error } = await (supabase.rpc as any)('get_clinic_patient_registry_stats', { p_clinic_id: clinicId });
  if (error) throw error;
  const s = (data || {}) as any;
  return {
    total: Number(s.total || 0), new_this_month: Number(s.new_this_month || 0), consented: Number(s.consented || 0),
    with_address: Number(s.with_address || 0), with_docs: Number(s.with_docs || 0), temporary: Number(s.temporary || 0),
  };
}
