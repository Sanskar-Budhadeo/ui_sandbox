import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ branch: 'B' as string | null, missing: false, scopes: [] as unknown[][], filter: vi.fn() }));
vi.mock('@/lib/branchServiceFilter', () => ({ filterProceduresForBranch: mocks.filter }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: (table: string) => {
  const rows = [{ id: 'all', branch_availability_mode: 'all_branches' }, { id: 'limited', branch_availability_mode: 'selected_branches' }];
  const query: any = {
    select: () => query, order: () => query, in: () => query,
    eq: (key: string, value: unknown) => { mocks.scopes.push([table, key, value]); return query; },
    maybeSingle: async () => ({ data: mocks.missing ? null : { branch_id: mocks.branch }, error: null }),
    then: (resolve: (v: unknown) => unknown) => Promise.resolve({ data: table === 'branch_price_overrides' ? [] : rows, error: null }).then(resolve),
  }; return query;
} } }));
import { fetchAppointmentServices } from '@/lib/fetchClinicServices';
beforeEach(() => { mocks.branch = 'B'; mocks.missing = false; mocks.scopes = []; mocks.filter.mockReset(); mocks.filter.mockImplementation(async rows => rows.filter((r: any) => r.id === 'all')); });
it('uses the saved appointment branch and scopes both appointment and services to the clinic', async () => {
  expect(await fetchAppointmentServices('clinic', 'visit')).toEqual([{ id: 'all', branch_availability_mode: 'all_branches' }]);
  expect(mocks.filter).toHaveBeenCalledWith(expect.any(Array), 'B');
  expect(mocks.scopes).toContainEqual(['appointments', 'clinic_id', 'clinic']);
  expect(mocks.scopes).toContainEqual(['appointments', 'id', 'visit']);
  expect(mocks.scopes).toContainEqual(['clinic_procedures', 'clinic_id', 'clinic']);
});
it('excludes branch-restricted services for a genuinely branchless appointment', async () => {
  mocks.branch = null;
  expect((await fetchAppointmentServices('clinic', 'visit')).map(p => p.id)).toEqual(['all']);
});
it('never loads a catalogue for an appointment outside the current clinic', async () => {
  mocks.missing = true;
  await expect(fetchAppointmentServices('clinic', 'visit')).rejects.toThrow('Appointment unavailable');
  expect(mocks.scopes.some(([table]) => table === 'clinic_procedures')).toBe(false);
});