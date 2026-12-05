import { describe, expect, it } from 'vitest';
import { patientEditError } from '../lib/patients/patientEditValidation';
describe('Patient contact editing', () => {
  it('accepts international contacts without truncation', () => {
    expect(patientEditError('Patient', '+14155552671', '')).toBeNull();
  });
  it('rejects malformed email with a valid phone', () => {
    expect(patientEditError('Patient', '9876543210', 'broken')).toBe('Enter a valid email address');
  });
  it('does not accept an internal login address as a contact', () => {
    expect(patientEditError('Patient', '', 'patient_123@example.com')).toBe('Either email or phone number is required');
  });
});