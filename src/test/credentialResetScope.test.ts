import { describe, expect, it } from 'vitest';
import { canResetClinicCredentials } from '../../supabase/functions/_shared/credentialResetScope';

describe('clinic credential reset permission', () => {
  it('rejects unrelated accounts even for clinic administrators', () => {
    expect(canResetClinicCredentials(true, null, false)).toBe(false);
  });
  it('allows clinic administrators to reset their own clinic members', () => {
    expect(canResetClinicCredentials(true, null, true)).toBe(true);
  });
  it('allows deployment officers only for verified clinic members', () => {
    expect(canResetClinicCredentials(false, 'deployment_officer', true)).toBe(true);
    expect(canResetClinicCredentials(false, 'deployment_officer', false)).toBe(false);
  });
  it('rejects ordinary staff resetting another member', () => {
    expect(canResetClinicCredentials(false, 'receptionist', true)).toBe(false);
  });
});