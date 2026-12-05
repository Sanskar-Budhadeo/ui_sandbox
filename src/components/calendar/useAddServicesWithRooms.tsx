import { useRef, useState } from 'react';
import {
  findBusyRooms, loadAppointmentRoomContext, loadBranchRooms, loadMappedRooms, nextServiceStart,
  planSequentialSlots, saveServicesWithRooms, slotsNeedingRoom,
  type PlannedSlot, type RoomOption, type ServiceToAdd,
} from '@/lib/booking/serviceRoomBooking';
import { ServiceRoomPickerDialog } from './ServiceRoomPickerDialog';

/** Shared flow for every "add service to this appointment" screen. */
export function useAddServicesWithRooms() {
  const [pending, setPending] = useState<{ slots: PlannedSlot[]; rooms: RoomOption[]; busy: Set<string> } | null>(null);
  const resolver = useRef<((c: Record<string, string | null> | null) => void) | null>(null);

  const addServices = async (appointmentId: string, services: ServiceToAdd[]) => {
    const ctx = await loadAppointmentRoomContext(appointmentId);
    const rooms = await loadBranchRooms(ctx.clinicId, ctx.branchId);
    const mapped = await loadMappedRooms(services.map((s) => s.procedureId), rooms);
    const start = await nextServiceStart(ctx);
    const slots = planSequentialSlots(services, start, mapped);
    const busy = await findBusyRooms(ctx, slots);
    const ask = rooms.length ? slotsNeedingRoom(slots, busy) : [];

    let choice: Record<string, string | null> = {};
    if (ask.length) {
      const picked = await new Promise<Record<string, string | null> | null>((resolve) => {
        resolver.current = resolve;
        setPending({ slots: ask, rooms, busy });
      });
      setPending(null);
      if (picked === null) return { cancelled: true as const };
      choice = picked;
      // "Skip room" on a busy mapped room should not still book that busy room.
      ask.forEach((s) => { if (!choice[s.service.procedureId]) choice[s.service.procedureId] = null; });
    }
    await saveServicesWithRooms(ctx, slots, choice);
    return { cancelled: false as const };
  };

  const dialog = (
    <ServiceRoomPickerDialog
      open={!!pending}
      slots={pending?.slots || []}
      rooms={pending?.rooms || []}
      busyRoomIds={pending?.busy || new Set()}
      onCancel={() => resolver.current?.(null)}
      onConfirm={(c) => resolver.current?.(c)}
    />
  );
  return { addServices, roomDialog: dialog, roomPickerOpen: !!pending };
}
