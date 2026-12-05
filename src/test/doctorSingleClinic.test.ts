import { describe, it, expect, vi, beforeEach } from 'vitest';
const { query, from } = vi.hoisted(() => {
  const query = { select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn() };
  return { query, from: vi.fn(() => query) };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from } }));
import { doctorClinicId, NO_CLINIC_ID } from '@/lib/doctorClinic';
describe('one clinic per doctor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    query.select.mockReturnValue(query);
    query.eq.mockReturnValue(query);
  });
  it('never queries a roster without a doctor identity', async () => {
    expect(await doctorClinicId(null)).toBe(NO_CLINIC_ID);
    expect(from).not.toHaveBeenCalled();
  });
  it('uses only the assigned clinic for branch sharing', async () => {
    query.maybeSingle.mockResolvedValue({ data: { clinic_id: 'clinic-A' }, error: null });
    expect(await doctorClinicId('doctor-A')).toBe('clinic-A');
    expect(query.eq).toHaveBeenCalledWith('user_id', 'doctor-A');
  });
  it('fails closed for unassigned doctors', async () => {
    query.maybeSingle.mockResolvedValue({ data: { clinic_id: null }, error: null });
    expect(await doctorClinicId('unassigned')).toBe(NO_CLINIC_ID);
  });
  it('fails closed when unique assignment cannot be read', async () => {
    query.maybeSingle.mockResolvedValue({ data: null, error: { message: 'Multiple rows' } });
    expect(await doctorClinicId('invalid')).toBe(NO_CLINIC_ID);
  });
});