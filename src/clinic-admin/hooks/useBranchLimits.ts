import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface BranchLimits {
  queue_limit: number | null;
  booking_limit_per_day: number | null;
}

export function useBranchLimits(branchId?: string | null) {
  return useQuery({
    queryKey: ['branch-limits', branchId],
    enabled: !!branchId,
    queryFn: async (): Promise<BranchLimits> => {
      const { data } = await supabase
        .from('branch_booking_settings')
        .select('queue_limit, booking_limit_per_day')
        .eq('branch_id', branchId!)
        .maybeSingle();
      return {
        queue_limit: (data as any)?.queue_limit ?? null,
        booking_limit_per_day: (data as any)?.booking_limit_per_day ?? null,
      };
    },
  });
}

/** Returns { allowed, reason } after checking a branch's daily booking cap. */
export async function checkBookingLimit(branchId: string, isoDate: string) {
  const { data: settings } = await supabase
    .from('branch_booking_settings')
    .select('booking_limit_per_day')
    .eq('branch_id', branchId)
    .maybeSingle();
  const limit = (settings as any)?.booking_limit_per_day ?? null;
  if (!limit || limit <= 0) return { allowed: true as const };

  const start = new Date(isoDate); start.setHours(0, 0, 0, 0);
  const end = new Date(start); end.setDate(end.getDate() + 1);

  const { count } = await supabase
    .from('appointments')
    .select('id', { count: 'exact', head: true })
    .eq('branch_id', branchId)
    .gte('appointment_date', start.toISOString())
    .lt('appointment_date', end.toISOString())
    .not('status', 'in', '(cancelled,no_show)');

  if ((count ?? 0) >= limit) {
    return { allowed: false as const, reason: `Daily booking limit (${limit}) reached for this branch.` };
  }
  return { allowed: true as const };
}

export async function checkQueueLimit(clinicId: string, branchId?: string | null) {
  if (!branchId) return { allowed: true as const };
  const { data: settings } = await supabase
    .from('branch_booking_settings')
    .select('queue_limit')
    .eq('branch_id', branchId)
    .maybeSingle();
  const limit = (settings as any)?.queue_limit ?? null;
  if (!limit || limit <= 0) return { allowed: true as const };

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const { count } = await supabase
    .from('clinic_tokens')
    .select('id', { count: 'exact', head: true })
    .eq('clinic_id', clinicId)
    .eq('branch_id', branchId)
    .gte('created_at', today.toISOString());

  if ((count ?? 0) >= limit) {
    return { allowed: false as const, reason: `Queue limit (${limit}) reached for today.` };
  }
  return { allowed: true as const };
}
