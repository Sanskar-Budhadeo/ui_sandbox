import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  computeQuickStartProgress,
  type QuickStartProgress,
} from '@/shared/lib/onboarding/quickStartProgress';

const CHUNK = 6;

const fetchOne = async (clinicId: string): Promise<QuickStartProgress | null> => {
  const { data, error } = await (supabase as any).rpc('get_clinic_onboarding_counts', {
    p_clinic_id: clinicId,
  });
  if (error || !Array.isArray(data)) return null;
  const counts: Record<string, { done: boolean }> = {};
  for (const row of data as { item_id: string; row_count: number; global_count?: number }[]) {
    counts[row.item_id] = {
      done: (Number(row.row_count) || 0) + (Number(row.global_count) || 0) > 0,
    };
  }
  return computeQuickStartProgress(counts);
};

/**
 * Quick Start (10-step) completion for a set of clinics, so a deployment
 * manager can see at a glance which clinic is stuck and on what.
 */
export const useQuickStartProgress = (clinicIds: string[]) => {
  const key = [...clinicIds].sort().join(',');

  return useQuery({
    queryKey: ['quick-start-progress', key],
    enabled: clinicIds.length > 0,
    staleTime: 2 * 60 * 1000,
    queryFn: async () => {
      const map: Record<string, QuickStartProgress> = {};
      for (let i = 0; i < clinicIds.length; i += CHUNK) {
        const slice = clinicIds.slice(i, i + CHUNK);
        const results = await Promise.all(slice.map((id) => fetchOne(id)));
        slice.forEach((id, idx) => {
          const r = results[idx];
          if (r) map[id] = r;
        });
      }
      return map;
    },
  });
};
