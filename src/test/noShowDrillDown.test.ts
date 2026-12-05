import { beforeEach, describe, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ calls: [] as { table: string; ops: [string, unknown[]][] }[] }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: (table: string) => {
  const call = { table, ops: [] as [string, unknown[]][] }; state.calls.push(call);
  const q: any = new Proxy({}, { get: (_, method: string) => {
    if (method === 'then') return (resolve: (value: unknown) => unknown) => {
      let data: any[] = table === 'appointments' ? [
        { id: 'missed', patient_id: 'patient', doctor_id: 'doctor', branch_id: 'branch', status: 'no_show', appointment_date: '2026-11-30T17:30:00Z' },
        { id: 'scheduled', patient_id: 'patient', status: 'scheduled' },
      ] : table === 'clinic_branches' ? [{ id: 'branch', branch_name: 'Baner' }] : [{ id: 'patient', full_name: 'Patient' }, { id: 'doctor', full_name: 'Doctor' }];
      const statuses = call.ops.find(([m, args]) => m === 'in' && args[0] === 'status')?.[1][1] as string[] | undefined;
      if (statuses) data = data.filter(row => statuses.includes(row.status));
      return Promise.resolve({ data, error: null }).then(resolve);
    };
    return (...args: unknown[]) => { call.ops.push([method, args]); return q; };
  } }); return q;
} } }));
import { fetchDrillData } from '@/clinic-admin/components/reports/drillDownFetchers';
beforeEach(() => { state.calls = []; });

describe('KAN-206 no-show drill-down', () => {
  it('excludes scheduled appointments and retains selected clinic, branch and date range', async () => {
    const result = await fetchDrillData('appointments', { clinicId: 'clinic', branchId: 'branch', dateFrom: '2026-11-01', dateTo: '2026-11-30', status: 'no_show' });
    expect(result.rows.map(row => row.id)).toEqual(['missed']);
    const query = state.calls.find(call => call.table === 'appointments');
    expect(query?.ops).toContainEqual(['eq', ['clinic_id', 'clinic']]);
    expect(query?.ops).toContainEqual(['eq', ['branch_id', 'branch']]);
    expect(query?.ops).toContainEqual(['gte', ['appointment_date', '2026-10-31T18:30:00.000Z']]);
    expect(query?.ops).toContainEqual(['lt', ['appointment_date', '2026-11-30T18:30:00.000Z']]);
    expect(result.rows[0]?.meta?.find(meta => meta.label === 'Branch')?.value).toBe('Baner');
  });
});