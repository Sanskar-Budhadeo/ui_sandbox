import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadFormularyDefaultsForExport } from '@/lib/inventory/formularyDefaultsExport';

const state = vi.hoisted(() => ({ rows: [] as Array<{ id: string; name: string }>, filters: [] as unknown[][], pages: [] as number[], columns: '' }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => {
  const query = {
    select: (columns: string) => { state.columns = columns; return query; },
    eq: (key: string, value: unknown) => { state.filters.push([key, value]); return query; },
    is: (key: string, value: unknown) => { state.filters.push([key, value]); return query; },
    order: () => query,
    range: async (from: number, to: number) => {
      state.pages.push(from);
      if (state.columns.split(',').map(c => c.trim()).includes('strength')) return { data: null, error: new Error('medications.strength does not exist') };
      return { data: state.rows.slice(from, to + 1), error: null };
    },
  };
  return query;
} } }));
beforeEach(() => { state.filters = []; state.pages = []; });
describe('Clinic formulary defaults export', () => {
  it('loads all 651 uploaded medicines with valid columns and clinic scope', async () => {
    state.rows = Array.from({ length: 651 }, (_, i) => ({ id: String(i), name: `Medicine ${i}` }));
    const result = await loadFormularyDefaultsForExport('clinic-a');
    expect(result.error).toBeNull();
    expect(result.data).toHaveLength(651);
    expect(state.filters).toContainEqual(['clinic_id', 'clinic-a']);
    expect(state.filters).toContainEqual(['deleted_at', null]);
  });
  it('pages beyond the 1000-row server cap', async () => {
    state.rows = Array.from({ length: 1201 }, (_, i) => ({ id: String(i), name: `Medicine ${i}` }));
    expect((await loadFormularyDefaultsForExport('clinic-a')).data).toHaveLength(1201);
    expect(state.pages).toEqual([0, 1000]);
  });
});