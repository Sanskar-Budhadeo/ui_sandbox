import { expect, it } from 'vitest';
import { fetchAllRows, fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';

const builder = (total: number, calls: number[][] = []) => {
  const q: any = { range: (a: number, b: number) => { calls.push([a, b]);
    const n = Math.max(0, Math.min(b, total - 1) - a + 1);
    return Promise.resolve({ data: Array.from({ length: n }, (_, k) => ({ id: a + k })), error: null }); } };
  return q;
};

it('reads past the 1,000-row server cap', async () => {
  const calls: number[][] = [];
  const { data } = await fetchAllRows(builder(2300, calls));
  expect(data).toHaveLength(2300);
  expect(calls).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
});

it('splits long id lists into 150-id requests', async () => {
  const sizes: number[] = [];
  const ids = Array.from({ length: 320 }, (_, i) => i);
  await fetchAllRowsIn((chunk) => { sizes.push(chunk.length); return builder(chunk.length); }, ids);
  expect(sizes).toEqual([150, 150, 20]);
});
