import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { CHECKLIST_ITEMS, type ChecklistItem } from '../lib/onboardingChecklist';

export interface ChecklistCount {
  /** Records that belong to this clinic. */
  count: number;
  /** Platform-wide (global master) records the clinic inherits. */
  globalCount: number;
  /** Where the data comes from: global masters only, clinic only, or both. */
  source: 'none' | 'global' | 'clinic' | 'global+clinic';
  done: boolean;
  error?: string;
}

const describeSource = (count: number, globalCount: number): ChecklistCount['source'] => {
  if (count > 0 && globalCount > 0) return 'global+clinic';
  if (count > 0) return 'clinic';
  if (globalCount > 0) return 'global';
  return 'none';
};

/**
 * Legacy fallback: count each master straight from the table. Kept only for the
 * (unlikely) case where the RPC is unavailable — it under-reports for tables the
 * current role cannot read, which is exactly why the RPC exists.
 */
const countRowsDirect = async (item: ChecklistItem, clinicId: string): Promise<ChecklistCount> => {
  const run = async (scoped: boolean) => {
    let q = (supabase.from(item.table as never) as any).select('id', { count: 'exact', head: true });
    if (scoped) {
      q = item.table === 'clinics' ? q.eq('id', clinicId) : q.eq('clinic_id', clinicId);
    }
    return q;
  };

  const build = (count: number, globalCount: number, error?: string): ChecklistCount => ({
    count,
    globalCount,
    source: describeSource(count, globalCount),
    done: count + globalCount > 0,
    error,
  });

  if (!item.global) {
    const scoped = await run(true);
    if (!scoped.error) return build(scoped.count || 0, 0);
  }
  const all = await run(false);
  if (all.error) return build(0, 0, all.error.message);
  return item.global ? build(0, all.count || 0) : build(all.count || 0, 0);
};

export const useMasterOnboardingStatus = (clinicId: string | null) => {
  const [counts, setCounts] = useState<Record<string, ChecklistCount>>({});
  const [loading, setLoading] = useState(true);

  const refetch = useCallback(async () => {
    if (!clinicId) {
      setLoading(false);
      return;
    }
    setLoading(true);

    const { data, error } = await (supabase as any).rpc('get_clinic_onboarding_counts', {
      p_clinic_id: clinicId,
    });

    if (!error && Array.isArray(data)) {
      const map: Record<string, ChecklistCount> = {};
      for (const row of data as { item_id: string; row_count: number; global_count?: number }[]) {
        const count = Number(row.row_count) || 0;
        const globalCount = Number(row.global_count) || 0;
        map[row.item_id] = {
          count,
          globalCount,
          source: describeSource(count, globalCount),
          done: count + globalCount > 0,
        };
      }
      // Any checklist item the function does not know about stays "not loaded".
      for (const item of CHECKLIST_ITEMS) {
        if (!map[item.id]) {
          map[item.id] = { count: 0, globalCount: 0, source: 'none', done: false };
        }
      }
      setCounts(map);
      setLoading(false);
      return;
    }

    console.error('Onboarding counts RPC failed, falling back to direct counts', error);
    const results = await Promise.all(
      CHECKLIST_ITEMS.map(async (item) => [item.id, await countRowsDirect(item, clinicId)] as const)
    );
    setCounts(Object.fromEntries(results));
    setLoading(false);
  }, [clinicId]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  const requiredItems = CHECKLIST_ITEMS.filter((i) => i.required);
  const requiredDone = requiredItems.filter((i) => counts[i.id]?.done).length;
  const totalDone = CHECKLIST_ITEMS.filter((i) => counts[i.id]?.done).length;

  return {
    counts,
    loading,
    refetch,
    requiredTotal: requiredItems.length,
    requiredDone,
    totalItems: CHECKLIST_ITEMS.length,
    totalDone,
    completionPercentage: requiredItems.length
      ? Math.round((requiredDone / requiredItems.length) * 100)
      : 0,
    isReady: requiredItems.length > 0 && requiredDone === requiredItems.length,
    firstIncomplete: requiredItems.find((i) => !counts[i.id]?.done) ?? null,
  };
};
