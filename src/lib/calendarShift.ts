export interface ShiftBooking { id: string; appointment_date: string; duration_minutes: number | null; status: string; is_locked: boolean | null; doctor_id: string; resource_id: string | null }
export interface ShiftMove { appointment_id: string; expected_start: string; start_time: string; doctor_id?: string }
/** Bounded same-provider shifts. The server rechecks all doctors, hours and room reservations. */
export function planCalendarShift(source: ShiftBooking, target: Date, bookings: ShiftBooking[], closing: Date): ShiftMove[] {
  if (target.getTime() <= Date.now()) throw new Error('Choose a future slot');
  const moves: ShiftMove[] = [{ appointment_id: source.id, expected_start: source.appointment_date, start_time: target.toISOString(), doctor_id: source.doctor_id }];
  let cursor = target.getTime() + (source.duration_minutes || 30) * 60000;
  for (const b of [...bookings].filter(b => b.id !== source.id).sort((a,b) => Date.parse(a.appointment_date)-Date.parse(b.appointment_date))) {
    const start = Date.parse(b.appointment_date), end = start + (b.duration_minutes || 30) * 60000;
    if (end <= target.getTime() || start >= cursor) continue;
    if (b.doctor_id !== source.doctor_id || b.is_locked || !['booked','scheduled','tentative','confirmed'].includes(b.status)) throw new Error('Conflicting appointment needs individual review; choose a free slot');
    moves.push({appointment_id:b.id,expected_start:b.appointment_date,start_time:new Date(cursor).toISOString()});
    cursor += (b.duration_minutes || 30) * 60000;
    if (moves.length > 10) throw new Error('Too many affected appointments; choose a free slot');
  }
  if (cursor > closing.getTime()) throw new Error('Shift would exceed opening hours');
  if (moves.length === 1) throw new Error('No appointment shift needed; select a free slot');
  return moves;
}