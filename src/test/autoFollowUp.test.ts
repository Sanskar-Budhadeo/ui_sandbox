import { describe, it, expect } from 'vitest';
import { autoFollowUpDate } from '@/lib/prescriptions/autoFollowUp';

describe('auto follow-up date', () => {
  it('sets follow-up 10 days after the prescription date for a 10-day course', () => {
    expect(autoFollowUpDate([{ name: 'Oil', duration: '10 days' }], new Date(2026, 10, 27))).toBe('2026-12-07');
  });
  it('uses the longest medicine duration', () => {
    expect(autoFollowUpDate([{ name: 'A', duration: '5 days' }, { name: 'B', duration: '2 weeks' }], new Date(2026, 10, 1))).toBe('2026-11-15');
  });
});
