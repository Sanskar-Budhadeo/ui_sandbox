import { describe, expect, it } from 'vitest';
import { markSlots } from '@/consumer/utils/availability';
import { isBlockedInternalBookingTime } from '@/lib/appointments/internalBookingTime';
import { isInternalBookingSlotDisabled } from '@/lib/appointments/bookingSlotChoice';

describe('staff booking of an earlier time today', () => {
  it('blocks an elapsed 10:00 slot at 12:37 the same day', () => {
    const now = new Date(2026, 10, 30, 12, 37);
    const [slot] = markSlots([{ start: new Date(2026, 10, 30, 10, 0), end: new Date(2026, 10, 30, 10, 15), status: 'available' }], [], undefined, 15, now);
    const past = isBlockedInternalBookingTime(new Date(2026, 10, 30), '10:00', now);
    expect(isInternalBookingSlotDisabled({ past, outsideBusinessHours: false, status: slot.status })).toBe(true);
  });
  it('still blocks an earlier date', () => {
    expect(isBlockedInternalBookingTime(new Date(2026, 10, 29), '10:00', new Date(2026, 10, 30, 12, 37))).toBe(true);
  });
});
