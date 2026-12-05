import { describe, expect, it } from 'vitest';
import { doctorFitsSlot, soleChoice } from '@/lib/booking/quickBookChoice';
const date = new Date(2026, 10, 20);
const at = (hour: number, minute = 0) => new Date(2026, 10, 20, hour, minute);
const availability = { isLoading: false, isFetching: false, dayOff: false, window: { start: at(9), end: at(18) }, slots: [] };
describe('Quick Book unique choices', () => {
  it('selects only one eligible doctor or room, never guesses among several', () => {
    expect(soleChoice(['doctor-a'])).toBe('doctor-a');
    expect(soleChoice(['room-a'])).toBe('room-a');
    expect(soleChoice(['doctor-a', 'doctor-b'])).toBeUndefined();
    expect(soleChoice([])).toBeUndefined();
  });
  it('requires loaded availability inside working hours', () => {
    expect(doctorFitsSlot(availability, date, '10:00', 30)).toBe(true);
    expect(doctorFitsSlot({ ...availability, isLoading: true }, date, '10:00', 30)).toBe(false);
    expect(doctorFitsSlot({ ...availability, dayOff: true }, date, '10:00', 30)).toBe(false);
    expect(doctorFitsSlot(availability, date, '17:45', 30)).toBe(false);
  });
  it('never auto-selects when availability failed or the slot is invalid', () => {
    expect(doctorFitsSlot({ ...availability, hasError: true }, date, '10:00', 30)).toBe(false);
    expect(doctorFitsSlot(availability, date, '25:00', 30)).toBe(false);
    expect(doctorFitsSlot(availability, date, '10:00', 0)).toBe(false);
  });
  it('does not auto-select a doctor with an overlapping visit', () => {
    const busy = { ...availability, slots: [{ start: at(10), end: at(10, 30), status: 'booked' as const }] };
    expect(doctorFitsSlot(busy, date, '10:15', 30)).toBe(false);
    expect(doctorFitsSlot(busy, date, '10:30', 30)).toBe(true);
  });
});