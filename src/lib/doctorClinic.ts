import { supabase } from '@/integrations/supabase/client';

/** Placeholder that matches no row, so unknown clinic context fails closed. */
export const NO_CLINIC_ID = '00000000-0000-0000-0000-000000000000';

/**
 * A doctor belongs to exactly one clinic (shared only across its branches).
 * Branch lists must come from that clinic, never from clinic_branches.doctor_id
 * (that column is the branch creator/owner, not membership).
 */
export async function doctorClinicId(doctorUserId?: string | null): Promise<string> {
  if (!doctorUserId) return NO_CLINIC_ID;
  const { data } = await supabase
    .from('doctor_profiles')
    .select('clinic_id')
    .eq('user_id', doctorUserId)
    .maybeSingle();
  return (data as any)?.clinic_id || NO_CLINIC_ID;
}
