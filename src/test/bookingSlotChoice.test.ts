import { describe, expect, it } from 'vitest';
import { isInternalBookingSlotDisabled } from '@/lib/appointments/bookingSlotChoice';

describe('internal booking slot choices', () => {
  it('offers an occupied 10:30 slot at 10:20 for explicit overlap confirmation', () => {
    const now = new Date('2026-11-05T10:20:00+05:30');
    const slot = new Date('2026-11-05T10:30:00+05:30');
    expect(isInternalBookingSlotDisabled({ past: slot < now, outsideBusinessHours: false, status: 'booked' })).toBe(false);
  });
  it('does not offer an elapsed 10:15 slot at 10:20', () => {
    const now = new Date('2026-11-05T10:20:00+05:30');
    const slot = new Date('2026-11-05T10:15:00+05:30');
    expect(isInternalBookingSlotDisabled({ past: slot < now, outsideBusinessHours: false, status: 'booked' })).toBe(true);
  });
  it('keeps out-of-schedule occupied times unavailable', () => {
    expect(isInternalBookingSlotDisabled({ past: false, outsideBusinessHours: true, status: 'booked' })).toBe(true);
    expect(isInternalBookingSlotDisabled({ past: false, outsideBusinessHours: false, status: 'outside' })).toBe(true);
  });
});