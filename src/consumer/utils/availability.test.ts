import { describe, expect, it } from 'vitest';
import { computeDayAvailability, type DoctorScheduleRow } from './availability';

const monday = new Date(2026, 8, 7, 0, 0, 0);
const schedule: DoctorScheduleRow[] = [{
  day_of_week: 1,
  start_time: '08:00:00',
  end_time: '20:00:00',
  is_active: true,
  branch_id: 'branch-1',
}];

describe('computeDayAvailability', () => {
  it('intersects doctor roster with clinic hours', () => {
    const result = computeDayAvailability({
      schedules: schedule,
      exceptions: [],
      appointments: [],
      businessHours: [{ weekday: 1, open_time: '10:00:00', close_time: '17:00:00', is_closed: false }],
      holidays: [],
      date: monday,
      branchId: 'branch-1',
      slotMinutes: 60,
      now: new Date(2026, 8, 6),
    });
    expect(result.window?.start.getHours()).toBe(10);
    expect(result.window?.end.getHours()).toBe(17);
    expect(result.slots).toHaveLength(7);
  });

  it('returns no slots on a clinic holiday', () => {
    const result = computeDayAvailability({
      schedules: schedule,
      exceptions: [],
      appointments: [],
      businessHours: [{ weekday: 1, open_time: '09:00:00', close_time: '18:00:00', is_closed: false }],
      holidays: [{ holiday_date: '2026-09-07', label: 'Clinic holiday' }],
      date: monday,
      branchId: 'branch-1',
    });
    expect(result.dayOff).toBe(true);
    expect(result.reason).toBe('Clinic holiday');
    expect(result.slots).toEqual([]);
  });

  it('does not create a slot that ends after closing time', () => {
    const result = computeDayAvailability({
      schedules: schedule,
      exceptions: [],
      appointments: [],
      businessHours: [{ weekday: 1, open_time: '09:00:00', close_time: '10:15:00', is_closed: false }],
      holidays: [],
      date: monday,
      branchId: 'branch-1',
      slotMinutes: 60,
      now: new Date(2026, 8, 6),
    });
    expect(result.slots.map((slot) => slot.start.getHours())).toEqual([9]);
  });

  it('falls back to open clinic business hours when doctor has no branch-specific schedule', () => {
    const result = computeDayAvailability({
      schedules: [], // No schedule rows for this branch
      exceptions: [],
      appointments: [],
      businessHours: [{ weekday: 1, open_time: '09:00:00', close_time: '18:00:00', is_closed: false }],
      holidays: [],
      date: monday,
      branchId: 'branch-1',
      slotMinutes: 60,
      now: new Date(2026, 8, 6),
    });
    expect(result.dayOff).toBe(false);
    expect(result.window?.start.getHours()).toBe(9);
    expect(result.window?.end.getHours()).toBe(18);
    expect(result.slots.length).toBeGreaterThan(0);
  });

  it('falls back to default open operating hours when branch business hours are unconfigured (empty)', () => {
    const result = computeDayAvailability({
      schedules: [], // No schedule rows configured
      exceptions: [],
      appointments: [],
      businessHours: [], // No branch_business_hours rows for this branch
      holidays: [],
      date: monday,
      branchId: 'branch-1',
      slotMinutes: 60,
      now: new Date(2026, 8, 6),
    });
    expect(result.dayOff).toBe(false);
    expect(result.window?.start.getHours()).toBe(9);
    expect(result.window?.end.getHours()).toBe(23);
    expect(result.slots.length).toBeGreaterThan(0);
  });

  it('expands window when doctor has an early morning scheduled appointment', () => {
    const result = computeDayAvailability({
      schedules: [{
        day_of_week: 1,
        start_time: '14:00:00',
        end_time: '19:00:00',
        is_active: true,
        branch_id: 'branch-1',
      }],
      exceptions: [],
      appointments: [{
        id: 'appt-1',
        appointment_date: new Date(2026, 8, 7, 10, 0, 0).toISOString(),
        duration_minutes: 30,
        status: 'confirmed',
      }],
      businessHours: [{ weekday: 1, open_time: '09:00:00', close_time: '21:00:00', is_closed: false }],
      holidays: [],
      date: monday,
      branchId: 'branch-1',
      slotMinutes: 30,
      now: new Date(2026, 8, 6),
    });
    expect(result.dayOff).toBe(false);
    // Window start accommodates the 10:00 AM appointment
    expect(result.window?.start.getHours()).toBeLessThanOrEqual(10);
    // Slot 10:00 is marked booked
    const slot10 = result.slots.find((s) => s.start.getHours() === 10 && s.start.getMinutes() === 0);
    expect(slot10?.status).toBe('booked');
    // Slot 10:30 or 11:30 is marked available
    const slot1130 = result.slots.find((s) => s.start.getHours() === 11 && s.start.getMinutes() === 30);
    expect(slot1130?.status).toBe('available');
  });

  it('supports full Sunday clinic hours through 23:00 (11:00 PM) for slots (Issue 99)', () => {
    const sunday = new Date(2026, 8, 13, 0, 0, 0); // Sunday, 13 Sep 2026
    const result = computeDayAvailability({
      schedules: [{
        day_of_week: 0,
        start_time: '09:00:00',
        end_time: '18:00:00', // Doctor schedule originally had 18:00
        is_active: true,
        branch_id: 'branch-1',
      }],
      exceptions: [],
      appointments: [],
      businessHours: [{ weekday: 0, open_time: '09:00:00', close_time: '23:00:00', is_closed: false }],
      holidays: [],
      date: sunday,
      branchId: 'branch-1',
      slotMinutes: 60,
      now: new Date(2026, 8, 12),
    });
    expect(result.dayOff).toBe(false);
    expect(result.window?.start.getHours()).toBe(9);
    expect(result.window?.end.getHours()).toBe(23);
    // Slots must include 19:00, 20:00, 21:00, 22:00
    const slot21 = result.slots.find((s) => s.start.getHours() === 21);
    expect(slot21).toBeDefined();
    expect(slot21?.status).toBe('available');
    const slot22 = result.slots.find((s) => s.start.getHours() === 22);
    expect(slot22).toBeDefined();
    expect(slot22?.status).toBe('available');
  });

  it('strictly caps slots at early clinic closing time (e.g. 15:00 on Sunday)', () => {
    const sunday = new Date(2026, 8, 13, 0, 0, 0); // Sunday, 13 Sep 2026
    const result = computeDayAvailability({
      schedules: [{
        day_of_week: 0,
        start_time: '09:00:00',
        end_time: '21:00:00', // Doctor scheduled till 21:00
        is_active: true,
        branch_id: 'branch-1',
      }],
      exceptions: [],
      appointments: [],
      businessHours: [{ weekday: 0, open_time: '09:00:00', close_time: '15:00:00', is_closed: false }],
      holidays: [],
      date: sunday,
      branchId: 'branch-1',
      slotMinutes: 60,
      now: new Date(2026, 8, 12),
    });
    expect(result.dayOff).toBe(false);
    expect(result.window?.start.getHours()).toBe(9);
    expect(result.window?.end.getHours()).toBe(15);
    // No slots after 15:00
    const eveningSlots = result.slots.filter((s) => s.start.getHours() >= 15);
    expect(eveningSlots).toHaveLength(0);
  });

  it('marks only finished slots as past and keeps the in-progress slot bookable', () => {
    const today = new Date(2026, 8, 10, 0, 0, 0); // Thursday, 10 Sep 2026
    const currentTime = new Date(2026, 8, 10, 12, 14, 0); // 12:14 PM

    const result = computeDayAvailability({
      schedules: [{
        day_of_week: 4, // Thursday
        start_time: '09:00:00',
        end_time: '18:00:00',
        is_active: true,
        branch_id: 'branch-1',
      }],
      exceptions: [],
      appointments: [],
      businessHours: [{ weekday: 4, open_time: '09:00:00', close_time: '18:00:00', is_closed: false }],
      holidays: [],
      date: today,
      branchId: 'branch-1',
      slotMinutes: 30,
      now: currentTime,
    });

    // Slots that already ended (09:00 .. 11:30) must be 'past'
    const finishedSlots = result.slots.filter((s) => s.end.getTime() <= currentTime.getTime());
    expect(finishedSlots.length).toBeGreaterThan(0);
    finishedSlots.forEach((s) => {
      expect(s.status).toBe('past');
    });

    // Slot at 12:00 is still running at 12:14 -> must remain bookable
    const slot1200 = result.slots.find((s) => s.start.getHours() === 12 && s.start.getMinutes() === 0);
    expect(slot1200?.status).toBe('available');

    // Slot at 12:30 is in the future -> must be available
    const slot1230 = result.slots.find((s) => s.start.getHours() === 12 && s.start.getMinutes() === 30);
    expect(slot1230?.status).toBe('available');

    // Slot at 13:00 is in the future -> must be available
    const slot1300 = result.slots.find((s) => s.start.getHours() === 13 && s.start.getMinutes() === 0);
    expect(slot1300?.status).toBe('available');
  });

  it('marks doctor as dayOff when scheduled off for that day', () => {
    const result = computeDayAvailability({
      schedules: [{
        day_of_week: 1, // Monday
        start_time: '09:00:00',
        end_time: '18:00:00',
        is_active: false, // Day toggled OFF
        branch_id: 'branch-1',
      }],
      exceptions: [],
      appointments: [],
      businessHours: [{ weekday: 1, open_time: '09:00:00', close_time: '18:00:00', is_closed: false }],
      holidays: [],
      date: monday,
      branchId: 'branch-1',
      slotMinutes: 30,
      now: new Date(2026, 8, 6),
    });
    expect(result.dayOff).toBe(true);
    expect(result.reason).toBe('Doctor is not scheduled on this day');
    expect(result.slots).toHaveLength(0);
  });

  it('marks doctor as dayOff when not scheduled for this branch', () => {
    const result = computeDayAvailability({
      schedules: [{
        day_of_week: 1,
        start_time: '09:00:00',
        end_time: '18:00:00',
        is_active: true,
        branch_id: 'branch-other',
      }],
      exceptions: [],
      appointments: [],
      businessHours: [{ weekday: 1, open_time: '09:00:00', close_time: '18:00:00', is_closed: false }],
      holidays: [],
      date: monday,
      branchId: 'branch-1',
      slotMinutes: 30,
      now: new Date(2026, 8, 6),
    });
    expect(result.dayOff).toBe(true);
    expect(result.reason).toBe('Doctor is not scheduled at this branch');
    expect(result.slots).toHaveLength(0);
  });
});
import { computeDayAvailability as cda } from './availability';
describe('split shifts', () => {
  it('blocks booking slots during the break between morning and evening shift', () => {
    const date = new Date(2030, 0, 7); // Monday
    const r = cda({
      schedules: [], exceptions: [], appointments: [], date, slotMinutes: 30,
      now: new Date(2029, 0, 1),
      businessHours: [{ weekday: 1, open_time: '09:00:00', close_time: '13:30:00', is_closed: false,
        operating_mode: 'shifts', shift2_open_time: '16:30:00', shift2_close_time: '21:00:00' }],
    });
    const times = r.slots.map((s) => `${s.start.getHours()}:${s.start.getMinutes()}`);
    expect(times).toContain('13:0');
    expect(times).not.toContain('13:30');
    expect(times).not.toContain('15:0');
    expect(times).toContain('16:30');
    expect(times).toContain('20:30');
  });
});
