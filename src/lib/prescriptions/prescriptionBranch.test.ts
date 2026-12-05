import { describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ eq: vi.fn(), letterhead: vi.fn(), selects: [] as string[] }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  from: (table: string) => {
    const query = {
      select: (fields: string) => {
        mocks.selects.push(`${table}:${fields}`);
        if (table === 'prescriptions' && fields.split(',').some(f => f.trim() === 'branch_id')) throw new Error('column prescriptions.branch_id does not exist');
        return query;
      },
      eq: (key: string, value: string) => { mocks.eq(table, key, value); return query; },
      maybeSingle: async () => ({ data: table === 'prescriptions'
        ? { id: 'rx', patient_id: 'patient', clinic_id: 'clinic', appointment_id: 'visit', medications: [] }
        : table === 'appointments' ? { branch_id: 'branch' } : { full_name: 'Patient' }, error: null }),
    };
    return query;
  },
} }));
vi.mock('@/utils/clinicLetterhead', () => ({
  fetchActiveLetterhead: mocks.letterhead,
  fetchClinicHeaderBranding: async () => null,
  buildClinicHeaderHtml: () => '',
  wrapHtmlWithLetterhead: (html: string) => html,
}));
import { buildPrescriptionDocument } from './prescriptionTemplate';
describe('prescription visit stationery', () => {
  it('resolves the branch via a same-clinic appointment without querying the missing prescription field', async () => {
    mocks.letterhead.mockResolvedValue({ url: null, margins: {} });
    await buildPrescriptionDocument('rx');
    expect(mocks.eq).toHaveBeenCalledWith('appointments', 'id', 'visit');
    expect(mocks.eq).toHaveBeenCalledWith('appointments', 'clinic_id', 'clinic');
    expect(mocks.letterhead).toHaveBeenCalledWith('clinic', 'branch');
  });
});