import { describe, it, expect } from 'vitest';
import { missingReferrals } from './referralImportNotice';
describe('missingReferrals', () => {
  it('lists referrers not found in the clinic', () => {
    expect(missingReferrals({ not_found: 1, not_found_list: [{ patient: 'Asha', referrer: 'Ravi K' }] })).toEqual([{ patient: 'Asha', referrer: 'Ravi K' }]);
  });
  it('returns nothing when all referrers matched', () => {
    expect(missingReferrals({ linked: 3, not_found: 0, not_found_list: [] })).toHaveLength(0);
    expect(missingReferrals(null)).toHaveLength(0);
  });
});
