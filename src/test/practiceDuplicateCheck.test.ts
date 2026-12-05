import { describe, it, expect, vi } from 'vitest';
import { checkPracticeDuplicates } from '../../supabase/functions/invite-patient/duplicateCheck';

describe('practice duplicate lookup', () => {
  it('sends the selected clinic to the scoped lookup and never uses the global RPC', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: [{ id: 'clinic-patient' }], error: null });
    expect(await checkPracticeDuplicates({ rpc }, { patientName: 'QA Patient', phone: '9000000000', clinicId: 'clinic-A' })).toEqual([{ id: 'clinic-patient' }]);
    expect(rpc).toHaveBeenCalledExactlyOnceWith('check_practice_patient_duplicate', {
      p_name: 'QA Patient', p_phone: '9000000000', p_birth_date: null, p_clinic_id: 'clinic-A', p_doctor_id: null,
    });
  });
  it('does not report a failed lookup as no duplicates', async () => {
    await expect(checkPracticeDuplicates({ rpc: vi.fn().mockResolvedValue({ error: { message: 'denied' } }) }, {
      patientName: 'QA Patient', clinicId: 'clinic-A',
    })).rejects.toThrow('Unable to check practice patients');
  });
});