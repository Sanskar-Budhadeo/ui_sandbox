import { describe, it, expect, vi, beforeEach } from 'vitest';

const calls: Array<{ table: string; ops: Array<[string, unknown[]]> }> = [];
vi.mock('@/integrations/supabase/client', () => {
  const make = (table: string) => {
    const rec = { table, ops: [] as Array<[string, unknown[]]> };
    calls.push(rec);
    const b: any = new Proxy({}, {
      get(_t, k: string) {
        if (k === 'then') {
          const data = table === 'branch_booking_settings' ? { room_assignment_mode: 'auto' } : [];
          return (r: any) => r({ data, error: null });
        }
        return (...a: unknown[]) => { rec.ops.push([k, a]); return k === 'maybeSingle' ? Promise.resolve({ data: { room_assignment_mode: 'auto' }, error: null }) : b; };
      },
    });
    return b;
  };
  return { supabase: { from: make } };
});

import { resolveMissingRooms } from '@/lib/booking/resolveRooms';

const draft = [{ appointment_date: new Date().toISOString(), duration_minutes: 30 }] as any;

describe('room auto-assignment clinic isolation', () => {
  beforeEach(() => { calls.length = 0; });

  it('never lists rooms when the clinic is unknown', async () => {
    const res = await (resolveMissingRooms as any)(draft, 'branch-1', null);
    expect(res.ok).toBe(false);
    expect(calls.some((c) => c.table === 'clinic_resources')).toBe(false);
  });

  it('filters rooms by the current clinic', async () => {
    await (resolveMissingRooms as any)(draft, 'branch-1', 'clinic-A');
    const rooms = calls.find((c) => c.table === 'clinic_resources');
    expect(rooms?.ops).toContainEqual(['eq', ['clinic_id', 'clinic-A']]);
  });
});
