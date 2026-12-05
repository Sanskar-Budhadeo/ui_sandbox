import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';

interface TodayBranchResult {
  todayBranchId: string | null;
  todayBranchName: string | null;
  loading: boolean;
}

/**
 * Queries staff_rosters and roster_exceptions to determine which branch
 * the doctor is scheduled at today. Used for auto-selecting the default branch.
 */
export const useTodayBranch = (doctorProfileId: string | null, clinicId: string | null): TodayBranchResult => {
  const [result, setResult] = useState<TodayBranchResult>({
    todayBranchId: null,
    todayBranchName: null,
    loading: true,
  });

  useEffect(() => {
    if (!doctorProfileId || !clinicId) {
      setResult({ todayBranchId: null, todayBranchName: null, loading: false });
      return;
    }

    // Check if we already resolved today's branch in this session
    const sessionKey = `todayBranch_${doctorProfileId}`;
    const cached = sessionStorage.getItem(sessionKey);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        // Only use cache if it was set today
        if (parsed.date === format(new Date(), 'yyyy-MM-dd')) {
          setResult({ todayBranchId: parsed.branchId, todayBranchName: parsed.branchName, loading: false });
          return;
        }
      } catch { /* ignore invalid cache */ }
    }

    let isMounted = true;

    const fetchTodayBranch = async () => {
      try {
        const today = new Date();
        const todayDow = today.getDay(); // 0=Sunday, 6=Saturday
        const todayDate = format(today, 'yyyy-MM-dd');

        // 1. Check roster_exceptions for today (leave/holiday/override)
        const { data: exceptions } = await supabase
          .from('roster_exceptions')
          .select('exception_type, override_branch_id')
          .eq('clinic_id', clinicId)
          .eq('staff_id', doctorProfileId)
          .eq('staff_type', 'doctor')
          .eq('exception_date', todayDate);

        if (!isMounted) return;

        if (exceptions && exceptions.length > 0) {
          // If on leave/holiday, no branch for today
          const leaveEntry = exceptions.find(e => e.exception_type === 'leave' || e.exception_type === 'holiday');
          if (leaveEntry) {
            cacheAndSet(null, null, todayDate, sessionKey);
            return;
          }

          // If there's an override, use that branch
          const override = exceptions.find(e => e.exception_type === 'override' && e.override_branch_id);
          if (override?.override_branch_id) {
            const branchName = await fetchBranchName(override.override_branch_id);
            if (isMounted) cacheAndSet(override.override_branch_id, branchName, todayDate, sessionKey);
            return;
          }
        }

        // 2. Query regular roster
        const { data: rosters } = await supabase
          .from('staff_rosters')
          .select('branch_id')
          .eq('clinic_id', clinicId)
          .eq('staff_id', doctorProfileId)
          .eq('staff_type', 'doctor')
          .eq('day_of_week', todayDow)
          .eq('is_active', true);

        if (!isMounted) return;

        if (rosters && rosters.length > 0) {
          // Prefer branch matching localStorage default
          const defaultBranchId = localStorage.getItem('defaultBranchId');
          const preferred = rosters.find(r => r.branch_id === defaultBranchId);
          const selectedRoster = preferred || rosters[0];
          const branchName = await fetchBranchName(selectedRoster.branch_id);
          if (isMounted) cacheAndSet(selectedRoster.branch_id, branchName, todayDate, sessionKey);
        } else {
          if (isMounted) cacheAndSet(null, null, todayDate, sessionKey);
        }
      } catch (error) {
        console.error('Error fetching today branch:', error);
        if (isMounted) setResult(prev => ({ ...prev, loading: false }));
      }
    };

    const fetchBranchName = async (branchId: string): Promise<string | null> => {
      const { data } = await supabase
        .from('clinic_branches')
        .select('branch_name')
        .eq('id', branchId)
        .single();
      return data?.branch_name || null;
    };

    const cacheAndSet = (branchId: string | null, branchName: string | null, date: string, key: string) => {
      sessionStorage.setItem(key, JSON.stringify({ branchId, branchName, date }));
      setResult({ todayBranchId: branchId, todayBranchName: branchName, loading: false });
    };

    fetchTodayBranch();

    return () => { isMounted = false; };
  }, [doctorProfileId, clinicId]);

  return result;
};
