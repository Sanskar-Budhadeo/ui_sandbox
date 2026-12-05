import { supabase } from '@/integrations/supabase/client';

export interface BranchOption {
  id: string;
  branch_name: string;
}

/**
 * Returns the clinic's branches, creating a "Main Branch" when there is none.
 *
 * Uses look-up-then-insert instead of an upsert conflict target: the database
 * uniqueness rule for branch codes is a partial index, which PostgREST cannot
 * infer, so the previous upsert always errored and left the screens saying
 * "no branches available".
 */
export async function fetchOrCreatePrimaryBranch(clinicId: string): Promise<BranchOption[]> {
  const { data, error } = await supabase
    .from('clinic_branches')
    .select('id, branch_name')
    .eq('clinic_id', clinicId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  if (data && data.length) return data as BranchOption[];

  // Second look-up in case a branch exists but is filtered/raced.
  const { data: existing } = await supabase
    .from('clinic_branches')
    .select('id, branch_name')
    .eq('clinic_id', clinicId)
    .eq('branch_code', 'MAIN')
    .maybeSingle();
  if (existing) return [existing as BranchOption];

  const { data: clinicData } = await supabase
    .from('clinics')
    .select('address, phone, email, settings')
    .eq('id', clinicId)
    .maybeSingle();

  const clinicMapsUrl = (clinicData?.settings as any)?.google_maps_url || null;

  const { data: created, error: createErr } = await supabase
    .from('clinic_branches')
    .insert({
      clinic_id: clinicId,
      branch_name: 'Main Branch',
      branch_code: 'MAIN',
      address: clinicData?.address || null,
      settings: clinicMapsUrl ? { google_maps_url: clinicMapsUrl } : {},
      phone: clinicData?.phone || null,
      email: clinicData?.email || null,
      is_active: true,
    })
    .select('id, branch_name')
    .single();

  if (createErr) {
    // Someone else created it in the meantime — read it back.
    const { data: raced } = await supabase
      .from('clinic_branches')
      .select('id, branch_name')
      .eq('clinic_id', clinicId)
      .limit(1);
    if (raced && raced.length) return raced as BranchOption[];
    throw createErr;
  }

  return created ? [created as BranchOption] : [];
}
