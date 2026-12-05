import { afterEach, expect, it, vi } from 'vitest';
import { withRequestTimeout } from '../../supabase/functions/_shared/request-timeout';

afterEach(() => vi.useRealTimers());

it('aborts a stalled request at the configured report deadline', async () => {
  vi.useFakeTimers();
  let observed: AbortSignal | undefined;
  const request = withRequestTimeout(signal => {
    observed = signal;
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
  }, 180000);
  const rejected = expect(request).rejects.toThrow('Report generation timed out');
  await vi.advanceTimersByTimeAsync(179999);
  expect(observed?.aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  await rejected;
  expect(observed?.aborted).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});

it('clears the deadline when the response finishes early', async () => {
  vi.useFakeTimers();
  await expect(withRequestTimeout(async () => 'report', 180000)).resolves.toBe('report');
  expect(vi.getTimerCount()).toBe(0);
});