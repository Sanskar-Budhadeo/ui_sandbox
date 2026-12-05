import { beforeEach, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ calls: [] as unknown[][], fail: false }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: (table: string) => {
  const query: any = {};
  for (const method of ['select', 'eq', 'order']) query[method] = (...args: unknown[]) => { state.calls.push([table, method, ...args]); return query; };
  query.range = async (from: number) => ({ data: table === 'inventory_items' ? Array.from({ length: from === 0 ? 1000 : 1 }, (_, i) => ({ id: from + i })) : [], error: state.fail && table === 'stock_batches' ? new Error('Stock unavailable') : null });
  return query;
} } }));
import { loadInventory } from '@/lib/inventory/loadInventory';
beforeEach(() => { state.calls = []; state.fail = false; });
it('reads items past 1000 without an oversized batch ID list and scopes every table', async () => {
  expect((await loadInventory('clinic-a', 'branch-a')).items).toHaveLength(1001);
  expect(state.calls).toContainEqual(['inventory_items', 'eq', 'clinic_id', 'clinic-a']);
  expect(state.calls).toContainEqual(['stock_batches', 'eq', 'inventory_items.clinic_id', 'clinic-a']);
  expect(state.calls).toContainEqual(['stock_batches', 'eq', 'inventory_items.branch_id', 'branch-a']);
  expect(state.calls).toContainEqual(['vendors', 'eq', 'clinic_id', 'clinic-a']);
});
it('reports a failed stock load instead of presenting an empty success', async () => {
  state.fail = true;
  await expect(loadInventory('clinic-a')).rejects.toThrow('Stock unavailable');
});