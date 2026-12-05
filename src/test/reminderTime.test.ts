import { describe, it, expect } from 'vitest';
import { istReminderDay, istWallTimeToUtc, formatReminderIST } from '@/lib/reminderTime';

describe('browser reminder scheduling uses clinic IST, not device timezone', () => {
  it('stores 9 AM IST care reminders as 03:30 UTC', () => {
    expect(istReminderDay('2026-11-23', 1).toISOString()).toBe('2026-11-24T03:30:00.000Z');
  });
  it('stores 6 PM IST bookings as 12:30 UTC', () => {
    expect(istWallTimeToUtc('2026-11-23', '18:00').toISOString()).toBe('2026-11-23T12:30:00.000Z');
  });
  it('shows patients the booked 6 PM time, not 12:30 PM', () => {
    expect(formatReminderIST('2026-11-23T12:30:00Z')).toBe('23 Nov 2026, 6:00 PM IST');
  });
});