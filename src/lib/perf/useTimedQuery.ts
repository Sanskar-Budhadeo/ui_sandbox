import { useEffect, useRef } from 'react';
import { useQuery, type UseQueryOptions, type UseQueryResult } from '@tanstack/react-query';
import { endPageLoad, startPageLoad, timedQuery, type QueryPhase } from './queryTimer';

/**
 * Drop-in replacement for `useQuery` that records how long the query took,
 * how many rows it returned, and any error — attributed to the page that is
 * currently loading (see `usePageLoadTimer`).
 */
export function useTimedQuery<TData, TError = Error>(
  name: string,
  options: UseQueryOptions<TData, TError, TData> & { queryFn: () => Promise<TData> },
  phase: QueryPhase = 'other'
): UseQueryResult<TData, TError> {
  const { queryFn, ...rest } = options;
  return useQuery<TData, TError, TData>({
    ...rest,
    queryFn: () => timedQuery(name, queryFn, phase),
  } as UseQueryOptions<TData, TError, TData>);
}

/**
 * Marks a dashboard load. Starts the timer on mount and closes it once the
 * page reports it has settled (all critical queries resolved).
 *
 * ```tsx
 * usePageLoadTimer('Doctor Dashboard', !isLoading);
 * ```
 */
export function usePageLoadTimer(page: string, settled: boolean) {
  const closed = useRef(false);
  const started = useRef(false);

  if (!started.current) {
    started.current = true;
    startPageLoad(page);
  }

  useEffect(() => {
    if (settled && !closed.current) {
      closed.current = true;
      endPageLoad();
    }
  }, [settled]);

  // If the user navigates away mid-load, still record what we measured.
  useEffect(
    () => () => {
      if (!closed.current) {
        closed.current = true;
        endPageLoad();
      }
    },
    []
  );
}
