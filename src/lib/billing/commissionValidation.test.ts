import { describe, expect, it } from 'vitest';
import { commissionSplitError } from './commissionValidation';

describe('commission split validation', () => {
  it('rejects negative and over-100 shares even when their total is 100', () => {
    expect(commissionSplitError([{ staff_id: 'a', share_percent: -10 }, { staff_id: 'b', share_percent: 110 }])).toBe('Each share must be between 0% and 100%');
  });
  it('requires exactly 100% to paise precision', () => {
    expect(commissionSplitError([{ staff_id: 'a', share_percent: 60 }, { staff_id: 'b', share_percent: 30 }])).toBe('Share percentages must total 100%');
    expect(commissionSplitError([{ staff_id: 'a', share_percent: 33.33 }, { staff_id: 'b', share_percent: 66.67 }])).toBeNull();
  });
  it('rejects duplicate recipients', () => {
    expect(commissionSplitError([{ staff_id: 'a', share_percent: 50 }, { staff_id: 'a', share_percent: 50 }])).toBe('Each staff member can appear only once');
  });
});