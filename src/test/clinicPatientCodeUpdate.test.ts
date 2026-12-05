import { expect, it, vi } from 'vitest';
const { from, update, eq, single } = vi.hoisted(() => ({ from: vi.fn(), update: vi.fn(), eq: vi.fn(), single: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from } }));
import { updateClinicPatientCode } from '@/lib/patients/updateClinicPatientCode';

it('changes only the selected clinic relationship and writes the ID to both clinic ID fields', async () => {
  const q: any = { update, eq, select: () => q, single, neq: () => q, or: () => q, limit: async () => ({ data: [], error: null }) };
  from.mockReturnValue(q); update.mockReturnValue(q); eq.mockReturnValue(q);
  single.mockResolvedValue({ data: { id: 'relationship' }, error: null });
  await updateClinicPatientCode('clinic-A', 'relationship', ' A501 ');
  expect(from.mock.calls.every(([t]) => t === 'clinic_patient_relationships')).toBe(true);
  expect(update).toHaveBeenCalledWith({ patient_code: 'A501', clinic_patient_id: 'A501' });
});
