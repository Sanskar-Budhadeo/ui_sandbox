import { describe, expect, it } from 'vitest';
import { deduplicatePatientRows, ExistingClinicPatientIndex, ClinicPatientCandidate } from './patientImportDeduplicator';

const existing: ClinicPatientCandidate = {
  profileId: 'p1', name: 'Asha Patel', phone: '9876543210', birthDate: '1990-08-15', patientCode: 'A100',
};
const index = (): ExistingClinicPatientIndex => ({
  existingPatientIds: new Map([['a100', existing]]),
  existingPhones: new Map([['9876543210', [existing]]]),
  existingEmails: new Map(),
});

describe('patient import duplicate rules', () => {
  it('skips a row with the same name, phone and date of birth', () => {
    const { classified } = deduplicatePatientRows(
      [{ index: 2, name: 'Asha Patel', phone: '9876543210', birthDate: '1990-08-15' }], index());
    expect(classified[0].status).toBe('duplicate');
    expect(classified[0].action).toBe('skip');
  });
  it('sends same phone but different name to family review', () => {
    const { classified } = deduplicatePatientRows(
      [{ index: 2, name: 'Ravi Patel', phone: '9876543210', birthDate: '2015-01-01' }], index());
    expect(classified[0].status).toBe('needs_review');
  });
  it('sends same name and phone but different date of birth to review, not skip', () => {
    const { classified } = deduplicatePatientRows(
      [{ index: 2, name: 'Asha Patel', phone: '9876543210', birthDate: '2001-02-03' }], index());
    expect(classified[0].status).toBe('needs_review');
  });
  it('skips same name and phone when age matches and DOB is missing in the sheet', () => {
    const age = new Date().getFullYear() - 1990 - 1;
    const { classified } = deduplicatePatientRows(
      [{ index: 2, name: 'Asha Patel', phone: '9876543210', age }], index());
    expect(classified[0].status).toBe('duplicate');
  });
});
