import { describe, expect, it } from 'vitest';
import { generateSlots, localDateKey, toLocal } from '../../supabase/functions/_shared/appointment-slots';

describe('Same-day past slot booking support', () => {
  const branchId = 'f3a9508e-6acb-41c1-8b0b-3599de2c2177';
  const schedules = [{
    day_of_week: 1, // Monday
    start_time: '09:00:00',
    end_time: '18:00:00',
    is_active: true,
    effective_from: null,
    effective_until: null,
    branch_id: branchId,
  }];
  const businessHours = [{
    weekday: 1,
    open_time: '09:00:00',
    close_time: '18:00:00',
    is_closed: false,
  }];

  it('generates slots earlier in the day when the requested date is today', () => {
    // Current time is 15:00 (3 PM) on Monday 2026-11-16
    const now = new Date('2026-11-16T09:30:00.000Z'); // 15:00 IST
    const date = localDateKey(now); // '2026-11-16'

    const slots = generateSlots({
      date,
      durationMinutes: 30,
      stepMinutes: 30,
      branchId,
      schedules,
      exceptions: [],
      businessHours,
      holidayDates: [],
      appointments: [],
      now,
    });

    expect(slots.length).toBeGreaterThan(0);
    // 09:00 AM IST (03:30:00 UTC) is in the past relative to 15:00 IST, but on the same day
    const nineAmSlot = slots.find((s) => {
      const local = toLocal(new Date(s.start));
      return local.getUTCHours() === 9 && local.getUTCMinutes() === 0;
    });
    expect(nineAmSlot).toBeDefined();
  });

  it('filters out past slots when the requested date is yesterday', () => {
    // Current time is Monday 2026-11-16
    const now = new Date('2026-11-16T09:30:00.000Z');
    // Requested date is Sunday 2026-11-15 (yesterday)
    const yesterdayDate = '2026-11-15';

    const slots = generateSlots({
      date: yesterdayDate,
      durationMinutes: 30,
      stepMinutes: 30,
      branchId,
      schedules: [{
        ...schedules[0],
        day_of_week: 0, // Sunday
      }],
      exceptions: [],
      businessHours: [{
        ...businessHours[0],
        weekday: 0,
      }],
      holidayDates: [],
      appointments: [],
      now,
    });

    expect(slots.length).toBe(0);
  });
});

