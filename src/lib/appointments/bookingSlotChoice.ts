/** Internal new bookings may request an occupied time, then confirm the clash at save. */
export function isInternalBookingSlotDisabled(input: {
  past: boolean;
  outsideBusinessHours: boolean;
  status: 'available' | 'booked' | 'past' | 'outside';
}): boolean {
  return input.past || input.outsideBusinessHours || input.status === 'past' || input.status === 'outside';
}