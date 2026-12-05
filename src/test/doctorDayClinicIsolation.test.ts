import { describe, it, expect, vi, beforeEach } from 'vitest';

const calls: Array<{ table: string; ops: Array<[string, unknown[]]> }> = [];
vi.mock('@/integrations/supabase/client', () => {
  const make = (table: string) => {
    const rec = { table, ops: [] as Array<[string, unknown[]]> };
    calls.push(rec);
    const b: any = new Proxy({}, {
      get(_t, k: string) {
        if (k === 'then') return (r: any) => r({ data: [], error: null });
        return (...a: unknown[]) => { rec.ops.push([k, a]); return k === 'maybeSingle' ? Promise.resolve({ data: null, error: null }) : b; };
      },
    });
    return b;
  };
  return { supabase: { from: make } };
});

import { fetchActivities } from '@/doctor/hooks/useDoctorAppointmentsByDate';

describe('doctor day schedule clinic isolation', () => {
  beforeEach(() => { calls.length = 0; });

  it('shows nothing when the clinic is unknown, even on All branches', async () => {
    const res = await fetchActivities('doc-1', 'all', new Date(), null);
    expect(res).toEqual([]);
    expect(calls.some((c) => c.table === 'appointments')).toBe(false);
  });

  it('limits All-branches visits to the current clinic', async () => {
    await fetchActivities('doc-1', 'all', new Date(), 'clinic-A');
    const appts = calls.find((c) => c.table === 'appointments');
    expect(appts?.ops).toContainEqual(['eq', ['clinic_id', 'clinic-A']]);
  });
});
