import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ invoke: vi.fn(), toast: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: state.invoke }, from: () => {
  const query: any = { select: () => query, eq: () => query, is: () => query, order: () => query, limit: () => query, maybeSingle: async () => ({ data: null, error: null }) }; return query;
} } }));
vi.mock('@/components/ui/use-toast', () => ({ useToast: () => ({ toast: state.toast }) }));
import { useClinicalReport } from '@/hooks/useClinicalReport';
afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });
it('KAN-36 retains an uncertain job and rechecks it rather than creating another report', async () => {
  vi.useFakeTimers();
  state.invoke.mockImplementation(async (name: string) => name === 'generate-clinical-report'
    ? { data: { jobId: 'job-1' }, error: null }
    : { data: { job: { id: 'job-1', status: 'processing', progress_message: 'Processing' } }, error: null });
  const view = renderHook(() => useClinicalReport(undefined, 'analysis', 'patient'));
  await act(async () => { await view.result.current.generateClinicalReport({}, 'Test patient'); });
  await act(async () => { await vi.advanceTimersByTimeAsync(240000); });
  expect(view.result.current.isGenerating).toBe(false);
  expect(view.result.current.currentJobId).toBe('job-1');
  await act(async () => { await view.result.current.generateClinicalReport({}, 'Test patient'); });
  expect(state.invoke.mock.calls.filter(call => call[0] === 'generate-clinical-report')).toHaveLength(1);
  expect(view.result.current.isGenerating).toBe(true);
  view.unmount();
  expect(vi.getTimerCount()).toBe(0);
});