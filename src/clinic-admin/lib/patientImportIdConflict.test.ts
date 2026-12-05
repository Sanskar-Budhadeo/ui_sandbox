import { describe, it, expect } from 'vitest';
import { deduplicatePatientRows, checkReplacementId, ExistingClinicPatientIndex } from './patientImportDeduplicator';

const index = (): ExistingClinicPatientIndex => ({
  existingPatientIds: new Map([['26100009', { profileId: 'p1', name: 'Patient Four', phone: '9000000001' }]]),
  existingPhones: new Map(),
  existingEmails: new Map(),
});

describe('import ID conflicts', () => {
  it('flags a different person holding the same ID instead of skipping', () => {
    const { classified, summary } = deduplicatePatientRows(
      [{ index: 2, clinicPatientId: '26100009', name: 'Patient Five', phone: '9000000001' }], index());
    expect(classified[0].status).toBe('id_conflict');
    expect(classified[0].action).toBe('review');
    expect(summary.idConflicts).toBe(1);
    expect(summary.duplicates).toBe(0);
  });

  it('still skips the same person as a duplicate', () => {
    const { classified } = deduplicatePatientRows(
      [{ index: 2, clinicPatientId: '26100009', name: 'Renuka  Gaikwad', phone: '9000000001' }], index());
    expect(classified[0].status).toBe('duplicate');
  });

  it('rejects a typed ID already used in the clinic or sheet', () => {
    expect(checkReplacementId('26100009', 2, [], index())).toMatch(/Renuka/);
    expect(checkReplacementId('X1', 2, [{ index: 3, clinicPatientId: 'x1', action: 'create' }], index())).toMatch(/row 3/);
    expect(checkReplacementId('26109999', 2, [], index())).toBeNull();
  });
});
