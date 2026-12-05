import { describe, expect, it, vi, beforeEach } from 'vitest';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
import { searchClinicPatients } from './searchClinicPatients';

describe('server-side clinic patient search', () => {
  beforeEach(() => vi.clearAllMocks());
  it('asks the database for matches scoped to the clinic instead of downloading every patient', async () => {
    rpc.mockResolvedValue({ data: [{ id: 'p1', full_name: 'Vaishali', phone: '9000000000', email: null, clinic_patient_id: '26090001', patient_code: 'OLD-22' }], error: null });
    const found = await searchClinicPatients('clinic-1', ' 26090001 ');
    expect(rpc).toHaveBeenCalledWith('search_clinic_patients', { p_clinic_id: 'clinic-1', p_query: '26090001', p_limit: 50 });
    expect(found[0].clinic_patient_id).toBe('26090001');
  });
  it('surfaces authorization errors', async () => {
    rpc.mockResolvedValue({ data: null, error: new Error('Not authorized for this clinic') });
    await expect(searchClinicPatients('clinic-2', 'x')).rejects.toThrow('Not authorized');
  });
});
