import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';

export type BranchMode = 'auto' | 'multi';

export interface BranchModeState {
  /** True when branch UI (selectors, branch columns, branch menus) should render. */
  isMultiBranch: boolean;
  /** The single branch id when the clinic runs single-branch, else null. */
  singleBranchId: string | null;
  /** Number of active branches for the clinic. */
  branchCount: number;
  /** Raw flag stored on the clinic record. */
  branchMode: BranchMode;
  loading: boolean;
}

/**
 * Resolves whether branch-related UI should be shown for a clinic.
 *
 * Resolution order:
 *   active branches > 1        -> multi  (always show, nothing may become unreachable)
 *   clinic.branch_mode = multi -> multi  (explicitly enabled by clinic admin or super admin)
 *   otherwise                  -> single (hide branch UI)
 *
 * Nothing about the data model changes — every record still carries branch_id.
 */
export const useBranchMode = (clinicIdOverride?: string | null): BranchModeState => {
  const { clinic, loading: clinicLoading } = useClinic();
  const clinicId = clinicIdOverride ?? clinic?.id ?? null;

  const { data, isLoading } = useQuery({
    queryKey: ['branch-mode', clinicId],
    enabled: !!clinicId,
    staleTime: 10_000,
    queryFn: async () => {
      const [branchesResult, clinicResult] = await Promise.all([
        supabase
          .from('clinic_branches')
          .select('id')
          .eq('clinic_id', clinicId!)
          .eq('is_active', true)
          .order('created_at'),
        supabase.from('clinics').select('branch_mode').eq('id', clinicId!).maybeSingle(),
      ]);

      const branches = branchesResult.data || [];
      const branchMode = ((clinicResult.data as { branch_mode?: string } | null)?.branch_mode ||
        'auto') as BranchMode;

      return {
        branchCount: branches.length,
        singleBranchId: branches.length === 1 ? branches[0].id : null,
        branchMode,
      };
    },
  });

  const branchCount = data?.branchCount ?? 0;
  const branchMode = data?.branchMode ?? 'auto';

  return {
    isMultiBranch: branchCount > 1 || branchMode === 'multi',
    singleBranchId: data?.singleBranchId ?? null,
    branchCount,
    branchMode,
    loading: clinicLoading || isLoading,
  };
};
