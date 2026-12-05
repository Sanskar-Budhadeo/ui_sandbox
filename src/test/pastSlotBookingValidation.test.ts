import { describe, it, expect } from 'vitest';
import { getClinicNow, isBlockedInternalBookingTime } from '@/lib/appointments/internalBookingTime';

describe('Internal booking past-time validation', () => {
  const now = new Date(2026, 10, 30, 11, 20);
  const today = new Date(2026, 10, 30);

  it('blocks elapsed 11:00 and earlier slots at 11:20 today', () => {
    expect(isBlockedInternalBookingTime(today, '11:00', now)).toBe(true);
    expect(['09:00', '09:15'].map(time => isBlockedInternalBookingTime(today, time, now))).toEqual([true, true]);
  });

  it('allows future slots today', () => {
    expect(isBlockedInternalBookingTime(today, '11:30', now)).toBe(false);
  });

  it('blocks yesterday even at 18:00', () => {
    expect(isBlockedInternalBookingTime(new Date(2026, 10, 29), '18:00', now)).toBe(true);
  });

  it('rejects invalid clock values', () => {
    expect(isBlockedInternalBookingTime(today, '25:00', now)).toBe(true);
  });

  it('derives clinic wall-clock time in Asia/Kolkata regardless of host timezone', () => {
    // 05:11 UTC == 10:41 IST
    const clinicNow = getClinicNow('Asia/Kolkata', new Date('2026-12-02T05:11:23.000Z'));
    expect(clinicNow.getFullYear()).toBe(2026);
    expect(clinicNow.getMonth()).toBe(11);
    expect(clinicNow.getDate()).toBe(2);
    expect(clinicNow.getHours()).toBe(10);
    expect(clinicNow.getMinutes()).toBe(41);
    expect(isBlockedInternalBookingTime(new Date(2026, 11, 2), '10:30', clinicNow)).toBe(true);
    expect(isBlockedInternalBookingTime(new Date(2026, 11, 2), '10:45', clinicNow)).toBe(false);
  });
});