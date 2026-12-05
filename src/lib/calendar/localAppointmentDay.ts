import { addDays, format, parseISO, startOfDay } from 'date-fns';

/** Convert timestamp instants to the same local day used by the calendar. */
export function localAppointmentDay(timestamp: string): string {
  return format(parseISO(timestamp), 'yyyy-MM-dd');
}

export function appointmentRangeBounds(from: Date, to: Date = from) {
  return { from: startOfDay(from).toISOString(), until: startOfDay(addDays(to, 1)).toISOString() };
}