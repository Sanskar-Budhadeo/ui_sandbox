import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
const state = vi.hoisted(() => ({ error: false, calls: [] as unknown[][] }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ select: () => {
  const q = { eq: (...args: unknown[]) => { state.calls.push(args); return q; }, then: (resolve: (value: unknown) => unknown) => Promise.resolve({
    data: state.error ? null : [{ open_time: '10:00', close_time: '13:00', is_closed: false, operating_mode: 'shifts', shift2_open_time: '16:00', shift2_close_time: '18:00' }],
    error: state.error ? new Error('Hours unavailable') : null,
  }).then(resolve) }; return q;
} }) } }));
import { useBranchBusinessHours } from '@/hooks/useBranchBusinessHours';

beforeEach(() => { state.error = false; state.calls = []; });
afterEach(cleanup);
const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>;

describe('KAN-211 branch working hours', () => {
  it('uses the selected Saturday branch hours, not a default 9:30 slot', async () => {
    const hook = renderHook(() => useBranchBusinessHours('baner', new Date(2026, 10, 21)), { wrapper });
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
    expect(state.calls).toContainEqual(['branch_id', 'baner']);
    expect(state.calls).toContainEqual(['weekday', 6]);
    expect(hook.result.current.isWithinHours?.(570, 30)).toBe(false);
    expect(hook.result.current.isWithinHours?.(600, 30)).toBe(true);
    expect(hook.result.current.isWithinHours?.(840, 30)).toBe(false);
    expect(hook.result.current.isWithinHours?.(960, 30)).toBe(true);
  });
  it('exposes lookup failure instead of treating unavailable settings as open', async () => {
    state.error = true;
    const hook = renderHook(() => useBranchBusinessHours('baner', new Date(2026, 10, 21)), { wrapper });
    await waitFor(() => expect(hook.result.current.isError).toBe(true));
  });
});