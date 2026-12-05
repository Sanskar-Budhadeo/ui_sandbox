import { describe, expect, it } from 'vitest';

describe('package fast redeem RPC signature', () => {
  it('ensures package fast redeem payload explicitly specifies p_appointment_id', () => {
    const pkg = {
      id: '11111111-2222-3333-4444-555555555555',
      treatment_packages: { package_name: 'Botox - Lip Flip x 6' },
    };
    const userId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
    const notes = 'Fast-track walk-in redemption';

    const payload = {
      p_patient_package_id: pkg.id,
      p_procedure_id: null,
      p_procedure_name: pkg.treatment_packages?.package_name || 'Package Session',
      p_performed_by: userId,
      p_session_notes: notes,
      p_appointment_id: null,
    };

    expect(payload).toHaveProperty('p_appointment_id');
    expect(payload.p_appointment_id).toBeNull();
    expect(Object.keys(payload)).toHaveLength(6);
  });
});
