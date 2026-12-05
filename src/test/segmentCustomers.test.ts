import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mocks.rpc } }));
import { fetchSegmentCount, fetchSegmentCustomers } from '@/hooks/useSegmentCustomerCount';

describe('clinic segment queries', () => {
  beforeEach(() => vi.clearAllMocks());
  it('fails closed without a clinic', async () => {
    expect(await fetchSegmentCount('', {})).toBe(0);
    expect(await fetchSegmentCustomers('', {})).toEqual([]);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it('counts within the requested clinic using the same filters as the list', async () => {
    mocks.rpc.mockResolvedValue({ data: { total: 14, rows: [] }, error: null });
    expect(await fetchSegmentCount('clinic-A', { gender: 'female' })).toBe(14);
    expect(mocks.rpc).toHaveBeenCalledWith('get_clinic_segment_customers', { p_clinic_id: 'clinic-A', p_filter: { gender: 'female' }, p_limit: 0, p_offset: 0 });
  });
  it('reads subsequent pages instead of truncating the clinic list', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: { total: 501, rows: Array.from({ length: 500 }, (_, id) => ({ id })) }, error: null })
      .mockResolvedValueOnce({ data: { total: 501, rows: [{ id: 500 }] }, error: null });
    expect(await fetchSegmentCustomers('clinic-A', {})).toHaveLength(501);
    expect(mocks.rpc.mock.calls[1][1].p_offset).toBe(500);
  });
});