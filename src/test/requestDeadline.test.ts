import { afterEach, expect, it, vi } from 'vitest';
import { withRequestDeadline } from '@/lib/requestDeadline';
afterEach(() => vi.useRealTimers());
it('aborts the actual request when its deadline expires', async () => {
  vi.useFakeTimers();
  let signal: AbortSignal | undefined;
  const result = withRequestDeadline(s => { signal = s; return new Promise(() => {}); }, 15000);
  const assertion = expect(result).rejects.toThrow('too long');
  await vi.advanceTimersByTimeAsync(15000);
  await assertion;
  expect(signal?.aborted).toBe(true);
});
it('clears timeout after a successful response', async () => {
  vi.useFakeTimers();
  expect(await withRequestDeadline(async () => 'report', 15000)).toBe('report');
  expect(vi.getTimerCount()).toBe(0);
});