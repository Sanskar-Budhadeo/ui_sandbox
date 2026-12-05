import { describe, expect, it } from 'vitest';
import { requiresPatientDob, validPatientAge } from '../../supabase/functions/_shared/patient-dob-policy';
import { importRowErrors } from '../../supabase/functions/bulk-import-patients/importSafety';
import { newPatientSchema } from '../components/appointments/appointmentSchema';
import { deduplicatePatientRows } from '../clinic-admin/lib/patientImportDeduplicator';

describe('clinic birth information policy', () => {
  it('allows the shared booking schema to omit DOB and age', () => {
    expect(newPatientSchema.safeParse({ full_name: 'Asha Patil', phone: '9876543210', gender: 'female' }).success).toBe(true);
  });
  it('preview accepts missing DOB by default and age under mandatory policy', () => {
    const index = { existingPatientIds: new Map(), existingPhones: new Map(), existingEmails: new Map() };
    const row = { index: 1, name: 'Asha', phone: '9876543210' };
    expect(deduplicatePatientRows([row], index).classified[0].status).toBe('ready');
    expect(deduplicatePatientRows([{ ...row, age: 32 }], index, { requireBirthDate: true }).classified[0].status).toBe('ready');
    expect(deduplicatePatientRows([row], index, { requireBirthDate: true }).classified[0].status).toBe('invalid');
  });
  it('defaults to optional and requires an explicit clinic opt-in', () => {
    expect(requiresPatientDob(null)).toBe(false);
    expect(requiresPatientDob({})).toBe(false);
    expect(requiresPatientDob({ require_patient_dob: false })).toBe(false);
    expect(requiresPatientDob({ require_patient_dob: true })).toBe(true);
    expect(requiresPatientDob({ require_patient_dob: 'true' })).toBe(false);
  });
  it('accepts a missing DOB in optional clinics', () => {
    expect(importRowErrors({ name: 'Asha', phone: '9876543210' }, true, { requireBirthDate: requiresPatientDob({}) })).toEqual([]);
  });
  it('accepts valid age instead of DOB in required clinics', () => {
    expect(importRowErrors({ name: 'Asha', phone: '9876543210', age: 32 }, true, { requireBirthDate: true })).toEqual([]);
    expect(validPatientAge(0)).toBe(true);
    expect(validPatientAge(120)).toBe(true);
    expect(validPatientAge(121)).toBe(false);
    expect(validPatientAge('')).toBe(false);
  });
  it('rejects invalid supplied birth dates even when optional', () => {
    expect(importRowErrors({ name: 'Asha', phone: '9876543210', birthDate: 'not-a-date' }, true)).toEqual(['Invalid date of birth: not-a-date']);
  });
});