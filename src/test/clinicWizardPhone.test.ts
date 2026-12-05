import { describe, expect, it } from 'vitest';
import { validateWizardStep } from '@/admin/components/wizard/stepValidation';
import type { ClinicWizardData } from '@/admin/components/wizard/types';

const doctor = {
  full_name: 'Setup Doctor',
  email: 'setup@example.com',
  phone: '',
  medical_license_number: 'TEST-123',
  specialization: 'Dermatology',
};

const data = (phone: string): ClinicWizardData => ({
  clinic_name: 'Setup Test Clinic',
  phone,
  branch_name: 'Main Branch',
  branch_phone: phone,
  branch_doctor_mode: 'create',
  branch_new_doctor: { ...doctor, phone },
  additional_branches: [],
  owner_mode: 'create',
  new_doctor: { ...doctor, phone },
} as ClinicWizardData);

describe('Clinic setup phone validation', () => {
  it.each(['+91 9876543210', '+91 98765 43210', '919876543210', '09876543210', '9876543210']) (
    'accepts %s at the clinic, branch and new-doctor steps',
    (phone) => {
      expect(validateWizardStep(1, data(phone)).valid).toBe(true);
      expect(validateWizardStep(3, data(phone)).valid).toBe(true);
      expect(validateWizardStep(4, data(phone)).valid).toBe(true);
    },
  );

  it('accepts a valid overseas number without removing its country code', () => {
    const input = data('+44 7911 123456');
    expect(validateWizardStep(1, input).valid).toBe(true);
    expect(validateWizardStep(3, input).valid).toBe(true);
    expect(validateWizardStep(4, input).valid).toBe(true);
    expect(input.phone).toBe('+44 7911 123456');
  });

  it.each(['12345', '+91 987654321099', '+91 1234567890']) (
    'rejects invalid or excessive digits in %s without truncation',
    (phone) => {
      expect(validateWizardStep(1, data(phone)).fieldErrors.phone).toBeDefined();
      const branch = validateWizardStep(3, data(phone));
      expect(branch.fieldErrors.branch_phone).toBeDefined();
      expect(branch.fieldErrors['branch_new_doctor.phone']).toBeDefined();
      expect(validateWizardStep(4, data(phone)).fieldErrors['new_doctor.phone']).toBeDefined();
    },
  );

  it('keeps clinic and branch phones optional but requires new-doctor phones', () => {
    expect(validateWizardStep(1, data('')).valid).toBe(true);
    const branch = validateWizardStep(3, data(''));
    expect(branch.fieldErrors.branch_phone).toBeUndefined();
    expect(branch.fieldErrors['branch_new_doctor.phone']).toBeDefined();
    expect(validateWizardStep(4, data('')).fieldErrors['new_doctor.phone']).toBeDefined();
  });
});