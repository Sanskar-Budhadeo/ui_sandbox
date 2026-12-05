import { describe, expect, it } from 'vitest';
import { importRowErrors } from '../../supabase/functions/bulk-import-patients/importSafety';

describe('importRowErrors date of birth rules', () => {
  it('accepts a row with only name and phone by default', () => {
    expect(importRowErrors({ name: 'Asha Patil', phone: '+919876543210', birthDate: '' }, true)).toEqual([]);
  });

  it('still rejects a supplied but invalid date of birth', () => {
    expect(importRowErrors({ name: 'Asha Patil', phone: '+919876543210', birthDate: '1995-15-16' }, true))
      .toEqual(['Invalid date of birth: 1995-15-16']);
  });

  it('requires a date of birth when the caller opts in', () => {
    expect(importRowErrors({ name: 'Asha Patil', phone: '+919876543210' }, true, { requireBirthDate: true }))
      .toEqual(['Date of birth is missing']);
  });
});
