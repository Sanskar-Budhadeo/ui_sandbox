import { describe, expect, it } from 'vitest';
import { computeDayAvailability } from '@/consumer/utils/availability';

// KAN-197: a doctor switched off for the whole week at a branch must show no slots there.
const monday = new Date(2026, 8, 7, 0, 0, 0);
const hours = [{ weekday: 1, open_time: '09:00:00', close_time: '18:00:00', is_closed: false }];

describe('weekly schedule off days', () => {
  it('doctor off all week at Hadapsar but working elsewhere has no Hadapsar slots', () => {
    const result = computeDayAvailability({
      schedules: [
        { day_of_week: 1, start_time: '09:00:00', end_time: '18:00:00', is_active: false, branch_id: 'hadapsar' },
        { day_of_week: 1, start_time: '09:00:00', end_time: '18:00:00', is_active: true, branch_id: 'baner' },
      ],
      exceptions: [], appointments: [], businessHours: hours, holidays: [],
      date: monday, branchId: 'hadapsar', now: new Date(2026, 8, 6),
    });
    expect(result.dayOff).toBe(true);
    expect(result.slots).toHaveLength(0);
  });

  it('doctor with no schedule saved still falls back to clinic hours', () => {
    const result = computeDayAvailability({
      schedules: [], exceptions: [], appointments: [], businessHours: hours, holidays: [],
      date: monday, branchId: 'hadapsar', now: new Date(2026, 8, 6),
    });
    expect(result.dayOff).toBe(false);
  });
});
