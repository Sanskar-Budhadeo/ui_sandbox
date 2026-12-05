import { expect, it, vi } from 'vitest';
const { ranges, eq, ins, state } = vi.hoisted(() => ({ ranges: vi.fn(), eq: vi.fn(), ins: vi.fn(), state: { count: 0 } }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => {
  let head = false;
  const query: any = {
    select: (_s: string, opts?: any) => { head = !!opts?.head; return query; },
    eq: (...args: any[]) => { eq(...args); return head ? Promise.resolve({ count: state.count, error: null }) && query : query; },
    order: () => query,
    in: (_c: string, ids: string[]) => { ins(ids.length); return Promise.resolve({ data: ids.map(id => ({ id })), error: null }); },
    range: (from: number, to: number) => { ranges(from, to);
      const n = Math.max(0, Math.min(to, state.count - 1) - from + 1);
      return Promise.resolve({ data: Array.from({ length: n }, (_, k) => ({ id: String(from + k) })), error: null }); },
    then: (res: any) => res({ count: state.count, error: null }),
  };
  return query;
} } }));
import { fetchAllInvoices, selectByIds } from '@/lib/billing/fetchAllInvoices';

it('includes every invoice beyond one page and retains branch scope', async () => {
  state.count = 2501;
  const rows = await fetchAllInvoices('clinic-A', 'branch-A');
  expect(rows).toHaveLength(2501);
  expect(ranges.mock.calls).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
  expect(eq.mock.calls.filter(c => c[0] === 'branch_id').every(c => c[1] === 'branch-A')).toBe(true);
});

it('splits large id lookups into URL-safe chunks', async () => {
  const ids = Array.from({ length: 400 }, (_, i) => `p${i}`);
  expect(await selectByIds('profiles', 'id', ids)).toHaveLength(400);
  expect(ins.mock.calls.map(c => c[0])).toEqual([150, 150, 100]);
});
