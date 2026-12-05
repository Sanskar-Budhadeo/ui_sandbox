import { describe, it, expect } from 'vitest';
import { adjustedSlotHeights, savedAutoAdjustPreference } from '@/components/calendar/autoAdjustGeometry';
import { allowedAppointmentStatuses } from '@/lib/appointments/statusFlow';

describe('Restored appointment safeguards and sizing', () => {
  it('allows changing status even after a visit is marked completed, cancelled, or no-show', () => {
    for (const status of ['completed', 'cancelled', 'no_show']) {
      const next = allowedAppointmentStatuses(status);
      expect(next).toContain('booked');
      expect(next).toContain('checked_in');
      expect(next).toContain('in_progress');
      expect(next).toContain('amended');
      expect(next).not.toContain(status);
    }
  });
  it('still permits normal check-in progression', () => {
    expect(allowedAppointmentStatuses('booked')).toContain('checked_in');
  });
  it('defaults Auto Adjust on but preserves an explicit saved OFF', () => {
    expect(savedAutoAdjustPreference(undefined)).toBe(true);
    expect(savedAutoAdjustPreference(false)).toBe(false);
  });
  it.each([5, 10, 15, 20])('gives a %i-minute visit at least 85px even with legacy 28px rows', duration => {
    const starts = [660, 675, 690, 705];
    const heights = adjustedSlotHeights(starts, 15, 28, true, [{ start: 665, duration }], () => false);
    const clearance = starts.reduce((sum, start, i) => sum + Math.max(0, Math.min(start + 15, 665 + duration) - Math.max(start, 665)) / 15 * heights[i], 0);
    expect(clearance).toBeGreaterThanOrEqual(85);
  });
  it('gives three sequential ten-minute visits separate vertical clearance', () => {
    const heights = adjustedSlotHeights([660, 675], 15, 28, true, [660, 670, 680].map(start => ({ start, duration: 10 })), () => false);
    expect(heights).toEqual([128, 128]);
  });
  it('keeps empty breaks compact and honours Auto Adjust OFF', () => {
    expect(adjustedSlotHeights([660, 675], 15, 28, false, [{ start: 660, duration: 10 }], start => start === 675)).toEqual([28, 12]);
  });
});