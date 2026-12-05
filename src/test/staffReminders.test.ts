import { describe, it, expect } from 'vitest';
import { computeRemindAt } from '@/lib/staffReminders';

const now = new Date('2026-10-31T06:00:00Z');
describe('booking reminder time', () => {
  it('1 day before a visit two days away', () => {
    expect(computeRemindAt('2026-11-02T10:00:00Z', '1d_before', '', now)?.toISOString()).toBe('2026-11-01T10:00:00.000Z');
  });
  it('2 hours before', () => {
    expect(computeRemindAt('2026-11-02T10:00:00Z', '2h_before', '', now)?.toISOString()).toBe('2026-11-02T08:00:00.000Z');
  });
  it('same-day booking with "1 day before" reminds right away', () => {
    expect(computeRemindAt('2026-10-31T09:00:00Z', '1d_before', '', now)?.toISOString()).toBe(now.toISOString());
  });
  it('custom time without a value is not saved', () => {
    expect(computeRemindAt('2026-11-02T10:00:00Z', 'custom', '', now)).toBeNull();
  });
});
