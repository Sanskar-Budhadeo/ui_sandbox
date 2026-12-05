import { describe, expect, it } from 'vitest';
import { eligibleProcedureRooms } from '@/lib/booking/procedureRoomChoice';
import { chooseRoom } from '@/lib/booking/resolveRooms';

describe('shared physical rooms', () => {
  const rooms = [{ id: 'common', resource_name: 'Consultation Room 1', clinic_id: 'clinic-a', branch_id: null, is_available: true }];
  it('offers the same physical room ID to both branches, not another clinic', () => {
    expect(eligibleProcedureRooms(rooms, 'clinic-a', 'branch-a').map(r => r.id)).toEqual(['common']);
    expect(eligibleProcedureRooms(rooms, 'clinic-a', 'branch-b').map(r => r.id)).toEqual(['common']);
    expect(eligibleProcedureRooms(rooms, 'other-clinic', 'branch-a')).toEqual([]);
  });
  it('rejects an overlapping slot on the shared room, regardless of branch', () => {
    expect(chooseRoom([{ id: 'common', name: 'Consultation Room 1' }], [{ roomId: 'common', start: 10, end: 20 }], 15, 25, 'auto', null)).toBeNull();
  });
  it('allows the next slot at the exact end of the earlier booking', () => {
    expect(chooseRoom([{ id: 'common', name: 'Consultation Room 1' }], [{ roomId: 'common', start: 10, end: 20 }], 20, 30, 'auto', null)?.id).toBe('common');
  });
});