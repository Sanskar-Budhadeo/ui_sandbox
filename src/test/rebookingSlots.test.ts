import { describe, expect, it } from 'vitest';
import { availableRebookingSlots, isPastRebookingDay, nextRebookingTime } from '@/lib/rebookingSlots';

const now = new Date(2026, 10, 3, 16, 32);
const date = new Date(2026, 10, 3);
const slots = ['16:00', '16:30', '17:00', '17:30', '18:00'].map(time => ({ time, available: true }));

describe('same-day rebooking', () => {
  it('allows an explicitly selected elapsed slot today in Rebook/Move', () => {
    expect(availableRebookingSlots(date, [{ time: '16:00', available: true }], [], 30, now, true)[0].available).toBe(true);
  });
  it('never allows yesterday even in retrospective mode', () => {
    expect(availableRebookingSlots(new Date(2026, 10, 2), [{ time: '16:00', available: true }], [], 30, now, true)[0].available).toBe(false);
  });
  it('supports 15-minute shuffle suggestions without shortening the visit', () => {
    const choices = ['16:45','17:00','17:15','17:30'].map(time => ({time, available:true}));
    const occupied = [{appointment_date:new Date(2026,10,3,17,30).toISOString(),duration_minutes:30}];
    expect(availableRebookingSlots(date, choices, occupied,45,now).filter(s=>s.available && !s.occupied).map(s=>s.time)).toEqual(['16:45']);
  });
  it('keeps future occupied slots selectable but flagged for overlap confirmation', () => {
    const date = new Date(2026,10,10); const now = new Date(2026,10,10,13,0);
    const slots = availableRebookingSlots(date, [{time:'13:30',available:true}], [{appointment_date:new Date(2026,10,10,13,30).toISOString(),duration_minutes:30}], 30, now);
    expect(slots[0]).toMatchObject({ available: true, occupied: true });
  });
  it('allows November 3 today while blocking November 2', () => {
    expect(isPastRebookingDay(date, now)).toBe(false);
    expect(isPastRebookingDay(new Date(2026, 10, 2), now)).toBe(true);
    expect(isPastRebookingDay(new Date(2026, 10, 4), now)).toBe(false);
  });
  it('selects 17:00 as the next future slot at 16:32', () => {
    const available = availableRebookingSlots(date, slots, [], 30, now);
    expect(available.filter(slot => !slot.available).map(slot => slot.time)).toEqual(['16:00', '16:30']);
    expect(nextRebookingTime(available)).toBe('17:00');
  });
  it('skips occupied slots including appointments starting between slot boundaries', () => {
    const occupied = [{ appointment_date: new Date(2026, 10, 3, 16, 45).toISOString(), duration_minutes: 45 }];
    expect(nextRebookingTime(availableRebookingSlots(date, slots, occupied, 30, now))).toBe('17:30');
  });
  it('blocks a slot when the rebooked duration overlaps the next appointment', () => {
    const occupied = [{ appointment_date: new Date(2026, 10, 3, 17, 30).toISOString(), duration_minutes: 30 }];
    expect(nextRebookingTime(availableRebookingSlots(date, slots, occupied, 60, now))).toBe('18:00');
  });
  it('leaves no selected time when the day has no future availability', () => {
    expect(nextRebookingTime(availableRebookingSlots(date, slots, [], 30, new Date(2026, 10, 3, 21)))).toBe('');
  });
  it('blocks a slot starting exactly now', () => {
    expect(availableRebookingSlots(date, [{ time: '17:00', available: true }], [], 30, new Date(2026, 10, 3, 17))[0].available).toBe(false);
  });
});