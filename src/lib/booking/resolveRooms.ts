import { supabase } from '@/integrations/supabase/client';
import { soleChoice } from './quickBookChoice';

export type RoomMode = 'auto' | 'fixed' | 'ask';
export interface Interval { roomId: string; start: number; end: number }
export interface Room { id: string; name: string }

/** Pure: pick a room for [start,end) given mode, default room and busy intervals. */
export function chooseRoom(
  rooms: Room[],
  busy: Interval[],
  start: number,
  end: number,
  mode: RoomMode,
  defaultRoomId: string | null,
): Room | null {
  if (mode === 'ask') return null;
  const free = (r: Room) => !busy.some((b) => b.roomId === r.id && start < b.end && end > b.start);
  if (mode === 'fixed' && defaultRoomId) {
    const fixed = rooms.find((r) => r.id === defaultRoomId);
    if (fixed && free(fixed)) return fixed;
  }
  return rooms.find(free) || null;
}

/** Fills resource_id on appointment drafts that have none, using the branch room setting. */
export async function resolveMissingRooms(
  drafts: Array<{ resource_id?: string | null; appointment_date: string; duration_minutes?: number }>,
  branchId: string | null,
  clinicId: string | null,
  onlyUnique = false,
): Promise<{ ok: true; picked: string[] } | { ok: false; message: string }> {
  if (!branchId) return { ok: false, message: 'Select a branch so a room can be assigned.' };

  const { data: setting } = await supabase
    .from('branch_booking_settings')
    .select('room_assignment_mode, default_room_id')
    .eq('branch_id', branchId)
    .maybeSingle();
  const mode = (((setting as any)?.room_assignment_mode as RoomMode) || 'auto');
  const defaultRoomId = (setting as any)?.default_room_id || null;
  if (mode === 'ask') return { ok: false, message: 'Please select a room for this booking.' };

  if (!clinicId) return { ok: false, message: 'Clinic not identified — cannot assign a room.' };
  let q = supabase
    .from('clinic_resources')
    .select('id, resource_name')
    .or(`branch_id.eq.${branchId},branch_id.is.null`)
    .eq('resource_type', 'room')
    .eq('is_active', true)
    .is('deleted_at', null)
    .eq('is_available', true)
    .order('resource_name');
  q = q.eq('clinic_id', clinicId);
  const { data: roomRows, error: roomError } = await q;
  if (roomError) return { ok: false, message: 'Rooms could not be checked. Please retry.' };
  const rooms: Room[] = (roomRows || []).map((r: any) => ({ id: r.id, name: r.resource_name }));
  if (!rooms.length) return { ok: false, message: 'This branch has no rooms set up. Add a room in Settings first.' };

  const busy: Interval[] = [];
  const picked: string[] = [];
  for (const d of drafts) {
    if (d.resource_id) continue;
    const start = new Date(d.appointment_date).getTime();
    const end = start + (d.duration_minutes || 30) * 60000;
    const dayStart = new Date(start); dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(start); dayEnd.setHours(23, 59, 59, 999);
    const { data: appts, error: bookingError } = await supabase
      .from('appointments')
      .select('resource_id, appointment_date, duration_minutes')
      .eq('clinic_id', clinicId)
      .in('resource_id', rooms.map((r) => r.id))
      .gte('appointment_date', dayStart.toISOString())
      .lte('appointment_date', dayEnd.toISOString())
      .is('deleted_at', null)
      .not('status', 'in', '("cancelled","no_show","rescheduled")');
    if (bookingError) return { ok: false, message: 'Room availability could not be checked. Please retry.' };
    const dayBusy: Interval[] = (appts || []).map((a: any) => {
      const s = new Date(a.appointment_date).getTime();
      return { roomId: a.resource_id, start: s, end: s + (a.duration_minutes || 30) * 60000 };
    });
    const occupied = [...dayBusy, ...busy];
    const room = onlyUnique && mode === 'auto'
      ? soleChoice(rooms.filter(room => !occupied.some(slot => slot.roomId === room.id && start < slot.end && end > slot.start)))
      : chooseRoom(rooms, occupied, start, end, mode, defaultRoomId);
    if (!room && onlyUnique && mode === 'auto') continue;
    if (!room) return { ok: false, message: 'No room free at this time — pick a room or another time.' };
    d.resource_id = room.id;
    busy.push({ roomId: room.id, start, end });
    picked.push(room.name);
  }
  return { ok: true, picked: Array.from(new Set(picked)) };
}
