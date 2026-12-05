import { format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';

/**
 * Adding services to an existing appointment: each service gets its own room
 * slot (resource_bookings row linked to the same appointment), so one visit can
 * appear in several room columns — e.g. Consultation room 15 min, then PRP room.
 */
export interface ServiceToAdd {
  procedureId: string;
  name: string;
  category?: string | null;
  durationMinutes: number;
  price: number;
}

export interface RoomOption { id: string; name: string }

export interface AppointmentRoomContext {
  id: string;
  clinicId: string;
  branchId: string | null;
  patientId: string | null;
  appointmentDate: string; // ISO
  durationMinutes: number;
  resourceId: string | null;
}

export interface PlannedSlot {
  service: ServiceToAdd;
  mappedRoomId: string | null;
  start: Date;
  end: Date;
}

const sb: any = supabase;

/** Pure: lay services one after another from `from`. */
export function planSequentialSlots(
  services: ServiceToAdd[],
  from: Date,
  mapped: Record<string, string | null>,
): PlannedSlot[] {
  let cursor = from.getTime();
  return services.map((service) => {
    const start = new Date(cursor);
    const end = new Date(cursor + Math.max(5, service.durationMinutes || 30) * 60000);
    cursor = end.getTime();
    return { service, mappedRoomId: mapped[service.procedureId] ?? null, start, end };
  });
}

/** Pure: services whose room must be asked (no mapping, or mapped room busy). */
export function slotsNeedingRoom(slots: PlannedSlot[], busyRoomIds: Set<string>): PlannedSlot[] {
  return slots.filter((s) => !s.mappedRoomId || busyRoomIds.has(s.mappedRoomId));
}

export async function loadAppointmentRoomContext(appointmentId: string): Promise<AppointmentRoomContext> {
  const { data, error } = await sb
    .from('appointments')
    .select('id, clinic_id, branch_id, patient_id, appointment_date, duration_minutes, resource_id')
    .eq('id', appointmentId)
    .single();
  if (error || !data) throw error || new Error('Appointment not found');
  return {
    id: data.id,
    clinicId: data.clinic_id,
    branchId: data.branch_id,
    patientId: data.patient_id,
    appointmentDate: data.appointment_date,
    durationMinutes: data.duration_minutes || 30,
    resourceId: data.resource_id,
  };
}

export async function loadBranchRooms(clinicId: string, branchId: string | null): Promise<RoomOption[]> {
  if (!clinicId) return [];
  let q = sb
    .from('clinic_resources')
    .select('id, resource_name')
    .eq('clinic_id', clinicId)
    .eq('resource_type', 'room')
    .eq('is_available', true)
    .eq('is_active', true)
    .is('deleted_at', null)
    .order('resource_name');
  if (branchId) q = q.or(`branch_id.eq.${branchId},branch_id.is.null`);
  const { data, error } = await q;
  if (error) throw error;
  return (data || []).map((r: any) => ({ id: r.id, name: r.resource_name }));
}

/** procedure → mapped room (from procedure_resources), limited to rooms of this branch. */
export async function loadMappedRooms(procedureIds: string[], rooms: RoomOption[]): Promise<Record<string, string | null>> {
  const result: Record<string, string | null> = {};
  procedureIds.forEach((id) => { result[id] = null; });
  if (!procedureIds.length) return result;
  const roomIds = new Set(rooms.map((r) => r.id));
  const { data } = await sb
    .from('procedure_resources')
    .select('procedure_id, resource_id, is_required')
    .in('procedure_id', procedureIds);
  (data || [])
    .sort((a: any, b: any) => Number(b.is_required) - Number(a.is_required))
    .forEach((row: any) => {
      if (!result[row.procedure_id] && roomIds.has(row.resource_id)) result[row.procedure_id] = row.resource_id;
    });
  return result;
}

/** Where the next added service should start: after the visit and any room slots already added. */
export async function nextServiceStart(ctx: AppointmentRoomContext): Promise<Date> {
  const apptEnd = new Date(new Date(ctx.appointmentDate).getTime() + ctx.durationMinutes * 60000);
  const { data } = await sb
    .from('resource_bookings')
    .select('booking_date, end_time')
    .eq('appointment_id', ctx.id)
    .neq('status', 'cancelled');
  let latest = apptEnd.getTime();
  (data || []).forEach((b: any) => {
    const t = new Date(`${b.booking_date}T${b.end_time}`).getTime();
    if (t > latest) latest = t;
  });
  return new Date(latest);
}

/** Rooms that already have another booking overlapping any of the slots. */
export async function findBusyRooms(ctx: AppointmentRoomContext, slots: PlannedSlot[]): Promise<Set<string>> {
  const busy = new Set<string>();
  if (!slots.length) return busy;
  const day = format(slots[0].start, 'yyyy-MM-dd');
  const { data } = await sb
    .from('resource_bookings')
    .select('resource_id, start_time, end_time, appointment_id')
    .eq('clinic_id', ctx.clinicId)
    .eq('booking_date', day)
    .neq('status', 'cancelled');
  (data || []).forEach((b: any) => {
    if (b.appointment_id === ctx.id) return;
    const bs = new Date(`${day}T${b.start_time}`).getTime();
    const be = new Date(`${day}T${b.end_time}`).getTime();
    if (slots.some((s) => s.start.getTime() < be && s.end.getTime() > bs)) busy.add(b.resource_id);
  });
  return busy;
}

/** Pure: resolves which room each slot gets, respecting user overrides and explicit skips. */
export function resolveRoomBookings(
  slots: PlannedSlot[],
  roomFor: Record<string, string | null>,
): { slot: PlannedSlot; roomId: string }[] {
  return slots
    .map((s) => {
      const chosen = roomFor[s.service.procedureId];
      const room = chosen !== undefined ? chosen : s.mappedRoomId;
      return { slot: s, roomId: room };
    })
    .filter((x): x is { slot: PlannedSlot; roomId: string } => !!x.roomId);
}

/** Saves services onto the appointment and books each one's room for its own duration. */
export async function saveServicesWithRooms(
  ctx: AppointmentRoomContext,
  slots: PlannedSlot[],
  roomFor: Record<string, string | null>,
): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();

  // Make sure the original visit also holds its own room so it shows in that column.
  if (ctx.resourceId) {
    const { count } = await sb
      .from('resource_bookings')
      .select('id', { count: 'exact', head: true })
      .eq('appointment_id', ctx.id)
      .eq('resource_id', ctx.resourceId);
    if (!count) {
      const s = new Date(ctx.appointmentDate);
      const e = new Date(s.getTime() + ctx.durationMinutes * 60000);
      await sb.from('resource_bookings').insert({
        resource_id: ctx.resourceId, clinic_id: ctx.clinicId, branch_id: ctx.branchId,
        patient_id: ctx.patientId, appointment_id: ctx.id,
        booking_date: format(s, 'yyyy-MM-dd'), start_time: format(s, 'HH:mm:ss'), end_time: format(e, 'HH:mm:ss'),
        notes: 'Main visit', created_by: user?.id || null, allow_overlap: true,
      });
    }
  }

  const { error: svcErr } = await sb.from('appointment_services').insert(
    slots.map((s) => ({
      appointment_id: ctx.id,
      procedure_id: s.service.procedureId,
      service_name: s.service.name,
      service_category: s.service.category || null,
      duration_minutes: s.service.durationMinutes,
      price: s.service.price || 0,
    })),
  );
  if (svcErr) throw svcErr;

  const bookings = resolveRoomBookings(slots, roomFor).map(({ slot: s, roomId: room }) => ({
    resource_id: room,
    clinic_id: ctx.clinicId,
    branch_id: ctx.branchId,
    patient_id: ctx.patientId,
    appointment_id: ctx.id,
    procedure_id: s.service.procedureId,
    booking_date: format(s.start, 'yyyy-MM-dd'),
    start_time: format(s.start, 'HH:mm:ss'),
    end_time: format(s.end, 'HH:mm:ss'),
    notes: s.service.name,
    created_by: user?.id || null,
    // Staff picked this room from the chooser (busy rooms are labelled), so sharing is confirmed.
    allow_overlap: true,
  }));
  if (bookings.length) {
    const { error } = await sb.from('resource_bookings').insert(bookings);
    if (error) throw new Error(`Services added, but room booking failed: ${error.message}`);
  }
}
