import { describe, expect, it } from 'vitest';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';

describe('patient contact email', () => {
  it('hides private imported account addresses', () => {
    expect(patientContactEmail('patient_0123456789abcdef@patients.sandbox.local')).toBe('');
    expect(patientContactEmail('PATIENT_ABCD@PATIENTS.SANDBOX.LOCAL')).toBe('');
  });
  it('hides legacy generated patient addresses', () => {
    expect(patientContactEmail('demo123456@sandbox.local')).toBe('');
  });
  it('hides temporary registration addresses', () => {
    expect(patientContactEmail('patient_1730000000_ab12cd34e@medikno-temp.local')).toBe('');
  });
  it('preserves real addresses, including explicit plus aliases', () => {
    expect(patientContactEmail(' patient+family@example.com ')).toBe('patient+family@example.com');
    expect(patientContactEmail('care@example.com')).toBe('care@example.com');
  });
  it('does not manufacture a missing address', () => {
    expect(patientContactEmail(null)).toBe('');
    expect(patientContactEmail(undefined)).toBe('');
  });
});