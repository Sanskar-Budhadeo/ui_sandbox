import { useEffect } from 'react';
import { loadPreprintedSetting } from '@/lib/print/preprintedStationery';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { useOptionalBranchContext } from '@/contexts/BranchContext';

export type ClinicTaxMode = 'gst' | 'none';
export type BranchTaxMode = 'inherit' | 'gst' | 'none';

/**
 * Effective tax mode: branch override (gst/none) wins, else clinic default.
 * Anything unknown / still loading is treated as 'gst' so existing flows never change by accident.
 * branchIdOverride: pass explicitly; otherwise the selected branch from BranchContext is used.
 */
export function useClinicTaxMode(clinicIdOverride?: string | null, branchIdOverride?: string | null) {
  const { clinic } = useClinic();
  const branchCtx = useOptionalBranchContext();
  const clinicId = clinicIdOverride ?? clinic?.id ?? null;
  const rawBranch = branchIdOverride ?? branchCtx?.selectedBranchId ?? null;
  const branchId = rawBranch && rawBranch !== 'all' ? rawBranch : null;
  const fromContext = !clinicIdOverride ? ((clinic as any)?.tax_mode as ClinicTaxMode | undefined) : undefined;

  useEffect(() => { if (clinicId) void loadPreprintedSetting(clinicId).catch(() => {}); }, [clinicId]);

  const q = useQuery({
    queryKey: ['clinic-tax-mode', clinicId],
    enabled: !!clinicId && !fromContext,
    staleTime: 60_000,
    queryFn: async () => {
      const { data } = await supabase.from('clinics').select('tax_mode, gstin').eq('id', clinicId!).maybeSingle();
      return data as { tax_mode?: string; gstin?: string | null } | null;
    },
  });

  const bq = useQuery({
    queryKey: ['branch-tax-mode', branchId],
    enabled: !!branchId,
    staleTime: 60_000,
    queryFn: async () => {
      const { data } = await supabase.from('clinic_branches').select('tax_mode, gstin').eq('id', branchId!).maybeSingle();
      return data as { tax_mode?: BranchTaxMode; gstin?: string | null } | null;
    },
  });

  const clinicMode: ClinicTaxMode = (fromContext ?? q.data?.tax_mode) === 'none' ? 'none' : 'gst';
  const branchMode = bq.data?.tax_mode;
  const taxMode: ClinicTaxMode = branchMode === 'none' ? 'none' : branchMode === 'gst' ? 'gst' : clinicMode;
  const clinicGstin = q.data?.gstin ?? (clinic as any)?.gstin ?? null;
  return {
    taxMode,
    clinicTaxMode: clinicMode,
    branchTaxMode: (branchMode ?? 'inherit') as BranchTaxMode,
    isNoGst: taxMode === 'none',
    gstin: (branchMode === 'gst' && bq.data?.gstin) || clinicGstin,
    loading: q.isLoading || (!!branchId && bq.isLoading),
  };
}
