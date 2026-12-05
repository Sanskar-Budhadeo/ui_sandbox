import { describe, it, expect } from 'vitest';
import { planSequentialSlots, slotsNeedingRoom, resolveRoomBookings } from '@/lib/booking/serviceRoomBooking';

const prp = { procedureId: 'prp', name: 'PRP', durationMinutes: 60, price: 5000 };
const peel = { procedureId: 'peel', name: 'Peel', durationMinutes: 30, price: 2000 };

describe('added services room booking', () => {
  it('books PRP for its own 60 minutes right after a 15 min consultation', () => {
    const consultEnd = new Date('2026-10-31T10:15:00');
    const [slot] = planSequentialSlots([prp], consultEnd, { prp: 'room-prp' });
    expect(slot.start.toISOString()).toBe(consultEnd.toISOString());
    expect((slot.end.getTime() - slot.start.getTime()) / 60000).toBe(60);
    expect(slot.mappedRoomId).toBe('room-prp');
  });

  it('chains multiple added services one after another', () => {
    const slots = planSequentialSlots([prp, peel], new Date('2026-10-31T10:15:00'), {});
    expect(slots[1].start.getTime()).toBe(slots[0].end.getTime());
  });

  it('asks for a room when a service has no mapped room or its room is busy', () => {
    const slots = planSequentialSlots([prp, peel], new Date('2026-10-31T10:15:00'), { prp: 'room-prp', peel: null });
    expect(slotsNeedingRoom(slots, new Set()).map((s) => s.service.procedureId)).toEqual(['peel']);
    expect(slotsNeedingRoom(slots, new Set(['room-prp'])).map((s) => s.service.procedureId)).toEqual(['prp', 'peel']);
  });

  it('correctly resolves room bookings with user choices, fallback mapped rooms, and explicit skips', () => {
    const slots = planSequentialSlots([prp, peel], new Date('2026-10-31T10:15:00'), { prp: 'room-prp', peel: null });

    // 1. User picks an alternative room for peel, keeps mapped room for prp
    const res1 = resolveRoomBookings(slots, { peel: 'room-peel-2' });
    expect(res1.map(r => ({ proc: r.slot.service.procedureId, room: r.roomId }))).toEqual([
      { proc: 'prp', room: 'room-prp' },
      { proc: 'peel', room: 'room-peel-2' },
    ]);

    // 2. User explicitly skips room for PRP (e.g. mapped room was busy and user clicked Skip room)
    const res2 = resolveRoomBookings(slots, { prp: null, peel: 'room-peel-2' });
    expect(res2.map(r => ({ proc: r.slot.service.procedureId, room: r.roomId }))).toEqual([
      { proc: 'peel', room: 'room-peel-2' },
    ]);

    // 3. User skips all rooms
    const res3 = resolveRoomBookings(slots, { prp: null, peel: null });
    expect(res3).toEqual([]);
  });
});
