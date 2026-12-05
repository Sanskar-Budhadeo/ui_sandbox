import { describe, expect, it } from 'vitest';
import { eligibleProcedureRooms, suggestedProcedureRoom } from '@/lib/booking/procedureRoomChoice';

const rooms = [
  { id: 'room-a', resource_name: 'A', clinic_id: 'clinic-a', branch_id: 'branch-a', is_available: true },
  { id: 'room-b', resource_name: 'B', clinic_id: 'clinic-a', branch_id: 'branch-b', is_available: true },
  { id: 'shared', resource_name: 'Shared', clinic_id: 'clinic-a', branch_id: null, is_available: true },
  { id: 'other', resource_name: 'Other', clinic_id: 'other', branch_id: null, is_available: true },
  { id: 'closed', resource_name: 'Closed', clinic_id: 'clinic-a', branch_id: null, is_available: false },
];
describe('procedure room mapping', () => {
  it('keeps branch rooms and clinic-wide rooms without leaking other clinics', () => {
    expect(eligibleProcedureRooms(rooms, 'clinic-a', 'branch-a').map(room => room.id)).toEqual(['room-a', 'shared']);
  });
  it('suggests mapped free rooms but leaves unmapped rooms available for manual changes', () => {
    const eligible = eligibleProcedureRooms(rooms, 'clinic-a', 'branch-a');
    expect(suggestedProcedureRoom(eligible, ['room-a', 'shared'], ['room-a'])?.id).toBe('shared');
    expect(eligible.map(room => room.id)).toContain('room-a');
    expect(suggestedProcedureRoom(eligible, ['room-b'], [])).toBeUndefined();
  });
});