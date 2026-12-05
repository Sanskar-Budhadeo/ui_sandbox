import { format, isValid } from 'date-fns';

/** Keep the chosen business date; use the saved creation time, never today's time. */
export function documentDateTime(businessDate?: string | null, createdAt?: string | null): string | null {
  const day = businessDate ? new Date(businessDate) : createdAt ? new Date(createdAt) : null;
  if (!day || !isValid(day)) return null;
  const timestamp = businessDate && /[T ]\d{2}:\d{2}/.test(businessDate) ? businessDate : createdAt;
  const clock = timestamp ? new Date(timestamp) : null;
  return `${format(day, 'dd MMM yyyy')}${clock && isValid(clock) ? `, ${format(clock, 'hh:mm a')}` : ''}`;
}