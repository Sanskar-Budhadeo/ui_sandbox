import { describe, it, expect } from 'vitest';
import { parseImportDate, uniqueExactIdentity, privateImportEmail } from '../../supabase/functions/bulk-import-patients/importSafety';

describe('Production import safeguards', () => {
  it.each([['1975-19-05','1975-05-19'],['1975-20-03','1975-03-20'],['2002-25-08','2002-08-25'],['19/05/1975','1975-05-19'],['2024-02-29','2024-02-29']])('validates or unambiguously repairs %s', (input, expected) => {
    expect(parseImportDate(input)).toBe(expected);
  });
  it.each(['1995-15-16','2023-02-29','31/04/2000'])('rejects impossible date %s before signup', input => {
    expect(parseImportDate(input)).toBeNull();
  });
  const patient = { id: 'original', full_name: 'Patient Six', phone: '+91 9000000001', birth_date: '1975-05-19' };
  it('reuses only a single exact name, normalized phone and DOB', () => {
    expect(uniqueExactIdentity([patient], ' sanjay kumbare ', '9000000001', '1975-05-19')?.id).toBe('original');
  });
  it('does not merge different names on the same phone', () => {
    expect(uniqueExactIdentity([patient], 'Family Member', '9000000001', '1975-05-19')).toBeNull();
  });
  it('does not merge different birth dates', () => {
    expect(uniqueExactIdentity([patient], patient.full_name, '9000000001', '1975-05-20')).toBeNull();
  });
  it('does not reuse a profile without birth date proof', () => {
    expect(uniqueExactIdentity([{ ...patient, birth_date: null }], patient.full_name, '9000000001', null)).toBeNull();
  });
  it('does not choose arbitrarily among duplicate exact identities', () => {
    expect(uniqueExactIdentity([patient, { ...patient, id: 'second' }], patient.full_name, '9000000001', patient.birth_date)).toBeNull();
  });
  it('generates distinct private login addresses with a valid domain', () => {
    const email = privateImportEmail();
    expect(email).toMatch(/^patient_[a-f0-9]{32}@patients\.medikno\.in$/);
    expect(privateImportEmail()).not.toBe(email);
  });
});