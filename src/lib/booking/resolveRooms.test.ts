import { describe, it, expect, vi } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
import { chooseRoom } from './resolveRooms';

const rooms = [{ id: 'a', name: 'Room A' }, { id: 'b', name: 'Room B' }];
const busyA = [{ roomId: 'a', start: 0, end: 30 }];

describe('chooseRoom', () => {
  it('auto picks the first free room', () => {
    expect(chooseRoom(rooms, busyA, 0, 30, 'auto', null)?.id).toBe('b');
  });
  it('fixed uses the default room when free', () => {
    expect(chooseRoom(rooms, [], 0, 30, 'fixed', 'b')?.id).toBe('b');
  });
  it('fixed falls back to a free room when the default is busy', () => {
    expect(chooseRoom(rooms, busyA, 0, 30, 'fixed', 'a')?.id).toBe('b');
  });
  it('ask never auto-picks', () => {
    expect(chooseRoom(rooms, [], 0, 30, 'ask', null)).toBeNull();
  });
  it('returns null when every room is busy', () => {
    expect(chooseRoom(rooms, [...busyA, { roomId: 'b', start: 10, end: 40 }], 0, 30, 'auto', null)).toBeNull();
  });
});
