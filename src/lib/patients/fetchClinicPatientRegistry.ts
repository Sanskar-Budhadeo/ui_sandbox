import { supabase } from '@/integrations/supabase/client';

const PAGE = 1000;
const PARALLEL = 4;

/**
 * Load the clinic registry via the get_clinic_patient_registry function.
 * After the first page, the next pages are requested several at a time instead
 * of strictly one after another, so large clinics load in a fraction of the time.
 */
export async function fetchClinicPatientRegistry(clinicId: string): Promise<any[]> {
  const page = async (from: number) => {
    const { data, error } = await (supabase.rpc as any)('get_clinic_patient_registry', { p_clinic_id: clinicId })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    return (data || []) as any[];
  };
  const all: any[] = await page(0);
  if (all.length < PAGE) return all;
  for (let next = PAGE; ; next += PAGE * PARALLEL) {
    const batch = await Promise.all(Array.from({ length: PARALLEL }, (_, i) => page(next + i * PAGE)));
    for (const rows of batch) all.push(...rows);
    if (batch.some((rows) => rows.length < PAGE)) break;
  }
  const seen = new Set<string>();
  return all.filter((r) => !r?.id || (seen.has(r.id) ? false : (seen.add(r.id), true)));
}
