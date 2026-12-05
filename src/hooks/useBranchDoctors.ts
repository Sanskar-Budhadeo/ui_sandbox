import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface BranchDoctor {
  user_id: string;
  full_name: string;
  specialization: string[] | null;
}

/**
 * Returns the list of verified doctors available at a clinic / branch.
 * If branchId is provided, filters to doctors who have an active
 * schedule at that branch; falls back to all clinic doctors when no
 * schedule rows exist (e.g. single-branch clinics).
 */
async function fetchBranchDoctors(
  clinicId: string | null | undefined,
  branchId: string | null | undefined,
): Promise<BranchDoctor[]> {
  if (!clinicId) return [];

  // 1) All verified doctors in the clinic
  const { data: docs, error } = await supabase
    .from('doctor_profiles')
    .select('id, user_id, specialization, verification_status')
    .eq('clinic_id', clinicId)
    .eq('verification_status', 'verified');
  if (error) throw error;

  const userIds = (docs || []).map((d: any) => d.user_id);
  if (userIds.length === 0) return [];

  // 2) Restrict to branch members when branchId provided
  let allowed = new Set<string>(userIds);
  if (branchId) {
    const doctorProfileIds = (docs || []).map((d: any) => d.id);
    const profileToUser = new Map((docs || []).map((d: any) => [d.id, d.user_id]));
    const { data: sched } = await supabase
      .from('doctor_branch_schedules')
      .select('doctor_id')
      .eq('clinic_id', clinicId)
      .eq('branch_id', branchId)
      .eq('is_active', true)
      .in('doctor_id', doctorProfileIds);
    const branchSet = new Set((sched || []).map((s: any) => profileToUser.get(s.doctor_id)).filter(Boolean));
    if (branchSet.size > 0) allowed = branchSet;
  }

  const filtered = (docs || []).filter((d: any) => allowed.has(d.user_id));

  // 3) Profile names
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, full_name')
    .in('id', filtered.map((d: any) => d.user_id));
  const nameMap = new Map((profiles || []).map((p: any) => [p.id, p.full_name]));

  return filtered.map((d: any) => ({
    user_id: d.user_id,
    full_name: nameMap.get(d.user_id) || 'Doctor',
    specialization: d.specialization || null,
  }));
}

export function useBranchDoctors(clinicId?: string | null, branchId?: string | null) {
  return useQuery({
    queryKey: ['branch-doctors', clinicId || null, branchId || null],
    queryFn: () => fetchBranchDoctors(clinicId, branchId),
    enabled: !!clinicId,
    staleTime: 60_000,
  });
}
