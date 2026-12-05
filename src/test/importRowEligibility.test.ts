import { describe, expect, it } from 'vitest';
import { importRowErrors } from '../../supabase/functions/bulk-import-patients/importSafety';
import { isImportEligible } from '../clinic-admin/lib/patientImportEligibility';

const valid = { name: 'Valid Patient', phone: '9876543210', email: '', birthDate: '1990-05-16' };
describe('KAN-192 pre-write import validation', () => {
  it('rejects missing DOB before import only for clinics requiring it', () => {
    expect(importRowErrors({ ...valid, birthDate: '' }, true, { requireBirthDate: true })).toContain('Date of birth is missing');
  });
  it('rejects impossible DOB', () => {
    expect(importRowErrors({ ...valid, birthDate: '2023-02-29' }, true)).toContain('Invalid date of birth: 2023-02-29');
  });
  it('rejects an invalid supplied phone even with a real email', () => {
    expect(importRowErrors({ ...valid, phone: '123', email: 'real@example.com' }, false)).toContain('Invalid phone number with country code');
  });
  it('rejects a malformed supplied email', () => {
    expect(importRowErrors({ ...valid, email: 'broken' }, true)).toContain('Invalid email address format');
  });
  it('allows phone-only registration without requiring an email or supplied patient ID', () => {
    expect(importRowErrors(valid, true)).toEqual([]);
  });
  it('does not submit invalid rows carrying a stale create action', () => {
    expect(isImportEligible({ status: 'invalid', action: 'create' })).toBe(false);
  });
  it('does not submit duplicates carrying a stale family action', () => {
    expect(isImportEligible({ status: 'duplicate', action: 'create_family' })).toBe(false);
  });
  it('returns a corrected row to the import payload', () => {
    expect(importRowErrors({ ...valid, birthDate: '16/05/1990' }, true)).toEqual([]);
    expect(isImportEligible({ status: 'ready', action: 'create' })).toBe(true);
  });
  it('never resubmits successfully imported rows', () => {
    expect(isImportEligible({ status: 'ready', action: 'create', result: 'success' })).toBe(false);
  });
});