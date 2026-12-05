import { beforeEach, describe, expect, it, vi } from 'vitest';
const { insert } = vi.hoisted(() => ({ insert: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ insert }) } }));
import { activateSoldPackages } from './activateSoldPackages';
const doctorId = '11111111-1111-4111-8111-111111111111';
const opts = { packages: [{ id: 'pkg', selling_price: 100, total_sessions: 3 }], patientId: 'patient', clinicId: 'clinic', invoiceId: 'invoice', doctorId };
beforeEach(() => { insert.mockReset(); insert.mockResolvedValue({ error: null }); });
describe('invoice package activation', () => {
  it('persists the selected doctor and original invoice', async () => {
    await activateSoldPackages(opts);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ doctor_id: doctorId, invoice_id: 'invoice', clinic_id: 'clinic', total_sessions: 3 }));
  });
  it('rejects missing doctor before writing anything', async () => {
    await expect(activateSoldPackages({ ...opts, doctorId: null })).rejects.toThrow();
    expect(insert).not.toHaveBeenCalled();
  });
  it('reports failures without retrying an unlinked package', async () => {
    insert.mockResolvedValue({ error: { message: 'Doctor belongs to another clinic' } });
    await expect(activateSoldPackages(opts)).rejects.toThrow('another clinic');
    expect(insert).toHaveBeenCalledTimes(1);
  });
});