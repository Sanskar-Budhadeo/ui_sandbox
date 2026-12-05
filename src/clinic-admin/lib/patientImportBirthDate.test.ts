import { describe, expect, it } from 'vitest';
import { deduplicatePatientRows, type ExistingClinicPatientIndex } from './patientImportDeduplicator';

const index: ExistingClinicPatientIndex = { existingPatientIds: new Map(), existingPhones: new Map(), existingEmails: new Map() };
const classify = (birthDate?: string | null, rawBirthDate?: string | null) => deduplicatePatientRows(
  [{ index: 2, name: 'Birthday Review', phone: '9876543210', birthDate, rawBirthDate }], index, { requireBirthDate: true });

describe('Invalid Records birth dates', () => {
  it('puts missing birth dates in invalid, not ready', () => {
    const result = classify(null, '');
    expect(result.classified[0].status).toBe('invalid');
    expect(result.summary.ready).toBe(0);
    expect(result.summary.invalid).toBe(1);
  });
  it('retains wrong raw birthdays for correction and export', () => {
    const result = classify(null, '1995-15-16');
    expect(result.classified[0].status).toBe('invalid');
    expect(result.classified[0].rawBirthDate).toBe('1995-15-16');
  });
  it('rejects non-leap-year February 29', () => {
    expect(classify('2023-02-29').classified[0].status).toBe('invalid');
  });
  it('returns corrected valid birthdays to ready', () => {
    expect(classify('1995-05-16', '16/05/1995').classified[0].status).toBe('ready');
  });
  it('contact auto-fixes cannot bypass a missing birthday', () => {
    expect(classify(undefined).classified[0].action).toBe('skip');
  });
});