import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ from: vi.fn(), insert: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));
import { MASTER_IMPORTERS } from './masterImporters';

const importer = MASTER_IMPORTERS.patient_opening_balance;
const row = {
  'Patient Phone': '9876543210',
  'Package Name': 'PRP',
  'Sessions Remaining': 4,
  'Doctor Email': 'doctor@clinic.test',
};

beforeEach(() => {
  mocks.from.mockReset();
  mocks.insert.mockReset().mockResolvedValue({ error: null });
  mocks.from.mockImplementation((table: string) => {
    const data = table === 'clinic_patient_relationships' ? [{ patient_id: 'patient-a' }]
      : table === 'doctor_profiles' ? [{ user_id: 'doctor-user-a' }]
      : table === 'treatment_packages' ? [{ id: 'package-a', package_name: 'PRP', total_sessions: 8, validity_days: 365 }]
      : [];
    const query = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockResolvedValue({ data, error: null }),
      in: vi.fn((_key: string, ids: string[]) => Promise.resolve({ data: ids.includes('doctor-user-a')
        ? [{ id: 'doctor-user-a', full_name: 'Doctor A', email: 'doctor@clinic.test' }]
        : [{ id: 'patient-a', phone: '9876543210' }], error: null })),
      insert: vi.fn((payload: unknown) => mocks.insert(table, payload)),
      then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data, error: null }).then(resolve),
    };
    return query;
  });
});

describe('opening-balance package sessions', () => {
  it('carries over four sessions with the selected clinic doctor user ID, not the uploader', async () => {
    expect(await importer.importData([row], { clinicId: 'clinic-a', doctorId: 'uploader' })).toEqual({ success: 1, failed: 0 });
    expect(mocks.insert).toHaveBeenCalledWith('patient_packages', expect.objectContaining({
      clinic_id: 'clinic-a', patient_id: 'patient-a', doctor_id: 'doctor-user-a',
      package_id: 'package-a', total_sessions: 4, sessions_used: 0, purchase_price: 0,
    }));
  });

  it('requires a doctor only for package carry-over', () => {
    expect(importer.validateRow({ ...row, 'Doctor Email': '' }, 0).status).toBe('error');
    expect(importer.validateRow({ 'Patient Phone': '9876543210', 'Outstanding Due': 100 }, 0).status).toBe('valid');
  });

  it.each(['', 'other-clinic@clinic.test'])('rejects missing or unknown doctor %s before writing balances', async (email) => {
    expect(await importer.importData([{ ...row, 'Doctor Email': email, 'Outstanding Due': 100, 'Advance Credit': 50 }], { clinicId: 'clinic-a' })).toEqual({ success: 0, failed: 1 });
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it('rejects an unknown package before writing balances', async () => {
    expect(await importer.importData([{ ...row, 'Package Name': 'Unknown', 'Outstanding Due': 100 }], { clinicId: 'clinic-a' })).toEqual({ success: 0, failed: 1 });
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it('still imports due-only balances without a doctor', async () => {
    expect(await importer.importData([{ 'Patient Phone': '9876543210', 'Outstanding Due': 100 }], { clinicId: 'clinic-a' })).toEqual({ success: 1, failed: 0 });
    expect(mocks.insert).toHaveBeenCalledWith('invoices', expect.objectContaining({ total_amount: 100, invoice_type: 'opening_balance' }));
    expect(mocks.from).not.toHaveBeenCalledWith('doctor_profiles');
  });

  it('refuses an unscoped import before accessing clinic records', async () => {
    await expect(importer.importData([row], {})).rejects.toThrow('Select a clinic');
    expect(mocks.from).not.toHaveBeenCalled();
  });
});