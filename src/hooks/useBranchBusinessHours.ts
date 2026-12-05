import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface BranchDayHours {
  /** Minutes from midnight when the branch opens (null when unknown/closed). */
  openMinutes: number | null;
  /** Minutes from midnight when the branch closes (null when unknown/closed). */
  closeMinutes: number | null;
  isClosed: boolean;
  /** True when no configuration exists for this branch/day. */
  isUnset: boolean;
  operatingMode?: string | null;
  shift1OpenMinutes?: number | null;
  shift1CloseMinutes?: number | null;
  shift2OpenMinutes?: number | null;
  shift2CloseMinutes?: number | null;
  isWithinHours?: (startMinutes: number, durationMinutes?: number) => boolean;
}

const DEFAULT_OPEN_MINUTES = 9 * 60;
const DEFAULT_CLOSE_MINUTES = 18 * 60; // Match the server when no hours are configured.

const toMinutes = (t?: string | null): number | null => {
  if (!t) return null;
  const [h, m] = t.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
};

/**
 * Business hours configured in Settings -> Hours & Booking for one branch on
 * one specific weekday. Booking flows and the calendar grid must both respect
 * this window so slots outside clinic hours are never offered.
 */
export const useBranchBusinessHours = (
  branchId?: string | null,
  date?: Date | null,
): BranchDayHours & { isLoading: boolean; isError: boolean } => {
  const weekday = date ? date.getDay() : null;
  const effectiveBranchId = branchId && branchId !== 'all' ? branchId : null;

  const { data, isLoading, isError } = useQuery({
    queryKey: ['branch-business-hours', effectiveBranchId, weekday],
    // Without a branch we must not read other clinics' hours (KAN-32: a 9:15
    // booking was refused using a random branch's opening time).
    enabled: weekday !== null && !!effectiveBranchId,
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
    refetchInterval: 30_000,
    queryFn: async (): Promise<BranchDayHours> => {
      if (weekday === null || !effectiveBranchId) throw new Error('Select a branch and date');
      const { data: list, error } = await supabase
        .from('branch_business_hours')
        .select('open_time, close_time, is_closed, weekday, operating_mode, shift2_open_time, shift2_close_time')
        .eq('weekday', weekday)
        .eq('branch_id', effectiveBranchId);
      if (error) throw error;
      if (!list || list.length === 0) {
        return {
          openMinutes: DEFAULT_OPEN_MINUTES,
          closeMinutes: DEFAULT_CLOSE_MINUTES,
          isClosed: false,
          isUnset: true,
          isWithinHours: (startM: number, duration = 0) =>
            startM >= DEFAULT_OPEN_MINUTES && startM + duration <= DEFAULT_CLOSE_MINUTES,
        };
      }
      
      const active = list.find((r) => !r.is_closed) || list[0];
      const isClosed = !active || !!active.is_closed;
      if (isClosed) {
        return {
          openMinutes: null,
          closeMinutes: null,
          isClosed: true,
          isUnset: false,
          isWithinHours: () => false,
        };
      }

      const s1Open = toMinutes(active.open_time as string | null);
      const s1Close = toMinutes(active.close_time as string | null);
      const isShifts = (active.operating_mode === 'shifts' || (!active.operating_mode && Boolean(active.shift2_open_time))) &&
        Boolean(active.shift2_open_time && active.shift2_close_time);
      const s2Open = isShifts ? toMinutes(active.shift2_open_time as string | null) : null;
      const s2Close = isShifts ? toMinutes(active.shift2_close_time as string | null) : null;

      const openMinutes = s1Open ?? s2Open ?? DEFAULT_OPEN_MINUTES;
      const closeMinutes = (isShifts && s2Close) ? s2Close : (s1Close ?? DEFAULT_CLOSE_MINUTES);

      const isWithinHours = (startM: number, duration = 0): boolean => {
        if (isClosed) return false;
        if (!isShifts) {
          return startM >= (s1Open ?? DEFAULT_OPEN_MINUTES) && startM + duration <= (s1Close ?? DEFAULT_CLOSE_MINUTES);
        }
        const inShift1 = s1Open !== null && s1Close !== null && startM >= s1Open && startM + duration <= s1Close;
        const inShift2 = s2Open !== null && s2Close !== null && startM >= s2Open && startM + duration <= s2Close;
        return inShift1 || inShift2;
      };

      return {
        openMinutes,
        closeMinutes,
        isClosed: false,
        isUnset: false,
        operatingMode: active.operating_mode || (isShifts ? 'shifts' : 'continuous'),
        shift1OpenMinutes: s1Open,
        shift1CloseMinutes: s1Close,
        shift2OpenMinutes: s2Open,
        shift2CloseMinutes: s2Close,
        isWithinHours,
      };
    },
  });

  return {
    openMinutes: data ? data.openMinutes : DEFAULT_OPEN_MINUTES,
    closeMinutes: data ? data.closeMinutes : DEFAULT_CLOSE_MINUTES,
    isClosed: data ? data.isClosed : false,
    isUnset: data ? data.isUnset : true,
    operatingMode: data?.operatingMode,
    shift1OpenMinutes: data?.shift1OpenMinutes,
    shift1CloseMinutes: data?.shift1CloseMinutes,
    shift2OpenMinutes: data?.shift2OpenMinutes,
    shift2CloseMinutes: data?.shift2CloseMinutes,
    isWithinHours: data?.isWithinHours ?? ((startM: number, duration = 0) =>
      startM >= (data?.openMinutes ?? DEFAULT_OPEN_MINUTES) &&
      startM + duration <= (data?.closeMinutes ?? DEFAULT_CLOSE_MINUTES)),
    isLoading,
    isError,
  };
};
