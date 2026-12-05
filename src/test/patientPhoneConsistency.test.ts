import { describe, expect, it } from 'vitest';
import { normalizePatientPhone, uniqueRegistrationIdentity } from '../../supabase/functions/_shared/patient-phone';
import { validatePhone } from '@/lib/phone';
import { uniqueExactIdentity } from '../../supabase/functions/bulk-import-patients/importSafety';

describe('shared registration phone identity', () => {
  it.each(['+65 8123 4567', '+44 7911 123456', '+1 415 555 2671', '0044 7911 123456', '+91 98765 43210'])
    ('uses identical server and form storage for %s', phone => {
      expect(normalizePatientPhone(phone)).toBe(validatePhone(phone).normalized);
      expect(validatePhone(phone).valid).toBe(true);
    });
  it('never reuses a family member solely because their phone is shared', () => {
    const patient = { id: 'parent', full_name: 'Parent', phone: '+6581234567', birth_date: '1980-01-01' };
    expect(uniqueRegistrationIdentity([patient], 'Child', patient.phone, '2010-01-01')).toBeNull();
    expect(uniqueRegistrationIdentity([patient], 'Parent', patient.phone, null)).toBeNull();
  });
  it('silently reuses only one complete exact identity', () => {
    const patient = { id: 'existing', full_name: 'QA Patient', phone: '+6581234567', birth_date: '1990-01-01' };
    expect(uniqueRegistrationIdentity([patient], 'qa patient', patient.phone, patient.birth_date)?.id).toBe('existing');
    expect(uniqueRegistrationIdentity([patient, { ...patient, id: 'other' }], 'qa patient', patient.phone, patient.birth_date)).toBeNull();
  });
  it('keeps country codes in import identity matching', () => {
    const patient = { id: 'existing', full_name: 'QA Patient', phone: '+447911123456', birth_date: '1990-01-01' };
    expect(uniqueExactIdentity([patient], patient.full_name, '+447911123456', patient.birth_date)?.id).toBe('existing');
    expect(uniqueExactIdentity([patient], patient.full_name, '7911123456', patient.birth_date)).toBeNull();
  });
  it('rejects malformed overseas or overlong Indian phone numbers on the server', () => {
    expect(normalizePatientPhone('+9999876543210')).toBeNull();
    expect(normalizePatientPhone('1239876543210')).toBeNull();
  });
});