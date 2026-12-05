import { describe, it, expect } from 'vitest';
import { pickSafeNewIds, type ExistingClinicPatientIndex } from './patientImportDeduplicator';
const idx = (ids: string[]): ExistingClinicPatientIndex => ({ existingPatientIds: new Map(ids.map((i) => [i, { profileId: i, name: 'x' }] as any)), existingPhones: new Map(), existingEmails: new Map() });
describe('pickSafeNewIds', () => {
  it('never reuses a clinic ID or any sheet ID', () => {
    const ids = pickSafeNewIds(3, ['26100010', '26100012'], idx(['26100009', '26100011']));
    expect(ids).toEqual(['26100013A', '26100014A', '26100015A']);
  });
  it('does not reuse temporary IDs already in the clinic or spreadsheet', () => {
    expect(pickSafeNewIds(2, ['26100013A', '26100012'], idx(['26100014A']))).toEqual(['26100015A', '26100016A']);
  });
});
