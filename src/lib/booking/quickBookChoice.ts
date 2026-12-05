import type { AvailabilityResult } from '@/hooks/useAppointmentAvailability';

export function soleChoice<T>(choices: T[]): T | undefined {
  return choices.length === 1 ? choices[0] : undefined;
}

export function doctorFitsSlot(availability: Pick<AvailabilityResult, 'isLoading' | 'isFetching' | 'dayOff' | 'window' | 'slots'> & { hasError?: boolean }, date: Date, time: string, duration: number): boolean {
  if (availability.hasError || availability.isLoading || availability.isFetching || availability.dayOff || !availability.window || !time) return false;
  const [hour, minute] = time.split(':').map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59 || duration <= 0 || !Number.isFinite(duration)) return false;
  const start = new Date(date); start.setHours(hour, minute, 0, 0);
  const end = new Date(start.getTime() + duration * 60000);
  return start >= availability.window.start && end <= availability.window.end
    && !availability.slots.some(slot => slot.status === 'booked' && start < slot.end && end > slot.start);
}