import { isBlockedInternalBookingTime } from '@/lib/appointments/internalBookingTime';
import { startOfDay } from 'date-fns';

export interface RebookingSlot { time: string; available: boolean; occupied?: boolean }

export function isPastRebookingDay(date: Date, now = new Date()): boolean {
  return startOfDay(date).getTime() < startOfDay(now).getTime();
}

export function availableRebookingSlots(
  date: Date,
  slots: RebookingSlot[],
  appointments: Array<{ appointment_date: string; duration_minutes: number | null }>,
  durationMinutes: number,
  now = new Date(),
  allowElapsedToday = false,
): RebookingSlot[] {
  return slots.map(slot => {
    const [hours, minutes] = slot.time.split(':').map(Number);
    const start = new Date(date);
    start.setHours(hours, minutes, 0, 0);
    const end = start.getTime() + durationMinutes * 60_000;
    const occupied = appointments.some(appointment => {
      const existingStart = new Date(appointment.appointment_date).getTime();
      const existingEnd = existingStart + (appointment.duration_minutes || 30) * 60_000;
      return start.getTime() < existingEnd && end > existingStart;
    });
    // Future occupied slots stay selectable; the overlap is confirmed at save.
    return { ...slot, available: slot.available && !isBlockedInternalBookingTime(date, slot.time, now, allowElapsedToday), occupied };
  });
}

export function nextRebookingTime(slots: RebookingSlot[]): string {
  return (slots.find(slot => slot.available && !slot.occupied) ?? slots.find(slot => slot.available))?.time ?? '';
}