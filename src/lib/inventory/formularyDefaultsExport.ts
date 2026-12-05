import { supabase } from '@/integrations/supabase/client';
import { fetchAllRows } from '@/lib/supabase/fetchAllRows';

/** Strength belongs to drug_brands, not medications; brand defaults are merged by the caller. */
export function loadFormularyDefaultsForExport(clinicId: string) {
  return fetchAllRows(supabase.from('medications')
    .select('id, name, generic_name, default_dosage, default_frequency, default_timing, default_duration, instructions')
    .eq('clinic_id', clinicId).eq('is_active', true).is('deleted_at', null).order('name').order('id'));
}