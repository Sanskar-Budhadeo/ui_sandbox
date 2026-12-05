import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ from: vi.fn(), rows: vi.fn(), names: vi.fn(), eq: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));
vi.mock('@/lib/supabase/fetchAllRows', () => ({ fetchAllRows: mocks.rows, fetchAllRowsIn: mocks.names }));
import { loadClinicDoctors } from '@/lib/clinicDoctors';

describe('clinic doctor labels', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const query = { select: vi.fn().mockReturnThis(), eq: mocks.eq.mockReturnThis(), order: vi.fn().mockReturnThis() };
    mocks.from.mockReturnValue(query);
    mocks.rows.mockResolvedValue({ data: [{ id: 'doctor-row', user_id: 'doctor-user' }], error: null });
    mocks.names.mockResolvedValue({ data: [{ id: 'doctor-user', full_name: 'Clinic Doctor' }], error: null });
  });
  it('returns no doctors and performs no query without clinic context', async () => {
    expect(await loadClinicDoctors(undefined)).toEqual([]);
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it('filters by the current clinic and retains both identity types', async () => {
    expect(await loadClinicDoctors('clinic-A')).toEqual([{ id: 'doctor-row', user_id: 'doctor-user', full_name: 'Clinic Doctor' }]);
    expect(mocks.eq).toHaveBeenCalledWith('clinic_id', 'clinic-A');
    expect(mocks.names.mock.calls[0][1]).toEqual(['doctor-user']);
  });
  it('propagates query failures instead of silently showing an empty successful list', async () => {
    mocks.rows.mockResolvedValue({ data: null, error: new Error('Unavailable') });
    await expect(loadClinicDoctors('clinic-A')).rejects.toThrow('Unavailable');
  });
});