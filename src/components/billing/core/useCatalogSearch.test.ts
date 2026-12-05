import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ fail: false, pages: [] as number[], clinics: [] as string[] }));
vi.mock('@/lib/branchServiceFilter', () => ({ filterProceduresForBranch: async (rows: unknown[]) => rows }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: (table: string) => {
  let from = 0;
  let until = 999;
  const query: any = {
    select: () => query, order: () => query, is: () => query, or: () => query, in: () => query,
    eq: (key: string, value: string) => { if (key === 'clinic_id') state.clinics.push(value); return query; },
    range: (start: number, end: number) => { from = start; until = end; if (table === 'clinic_procedures') state.pages.push(start); return query; },
    then: (resolve: (value: unknown) => unknown) => {
      const rows = table === 'clinic_procedures' ? Array.from({ length: 1001 }, (_, index) => ({
        id: `procedure-${index}`, procedure_name: `Treatment ${index}`, procedure_category: 'skin', base_price: 100,
      })).slice(from, until + 1) : [];
      return Promise.resolve({ data: rows, error: state.fail && table === 'inventory_items' ? new Error('Catalog unavailable') : null }).then(resolve);
    },
  };
  return query;
} } }));
import { useCatalogSearch } from './useCatalogSearch';

beforeEach(() => { state.fail = false; state.pages = []; state.clinics = []; });

describe('billing catalog search', () => {
  it('loads procedures beyond the 1000-row cap within the selected clinic', async () => {
    const view = renderHook(() => useCatalogSearch({ clinicId: 'clinic-a' }));
    await waitFor(() => expect(view.result.current.loading).toBe(false));
    expect(view.result.current.getItemOptions('procedure').find(item => item.id === 'procedure-1000')?.label).toBe('Treatment 1000');
    expect(state.pages).toEqual([0, 1000]);
    expect(state.clinics.every(clinic => clinic === 'clinic-a')).toBe(true);
    view.unmount();
  });
  it('exposes a failed catalog load and retries without retaining partial items', async () => {
    state.fail = true;
    const view = renderHook(() => useCatalogSearch({ clinicId: 'clinic-a' }));
    await waitFor(() => expect(view.result.current.error).toBe('Catalog unavailable'));
    expect(view.result.current.getItemOptions('procedure')).toEqual([]);
    state.fail = false;
    await act(async () => { await view.result.current.fetchCatalog(); });
    expect(view.result.current.error).toBeNull();
    expect(view.result.current.getItemOptions('procedure')).toHaveLength(1001);
    view.unmount();
  });
  it('clears the previous clinic catalog when clinic context disappears', async () => {
    const view = renderHook(({ clinicId }) => useCatalogSearch({ clinicId }), { initialProps: { clinicId: 'clinic-a' as string | null } });
    await waitFor(() => expect(view.result.current.procedures).toHaveLength(1001));
    view.rerender({ clinicId: null });
    expect(view.result.current.procedures).toEqual([]);
    expect(view.result.current.error).toContain('Clinic context is missing');
    view.unmount();
  });
});