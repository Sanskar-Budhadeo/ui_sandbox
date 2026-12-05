const DEFAULT_CLINIC_TIMEZONE = 'Asia/Kolkata';

/** Current wall-clock date/time in the clinic's timezone (Asia/Kolkata by default). */
export function getClinicNow(timezone = DEFAULT_CLINIC_TIMEZONE, instant = new Date()): Date {
  let zone = DEFAULT_CLINIC_TIMEZONE;
  try {
    new Intl.DateTimeFormat('en', { timeZone: timezone }).format();
    zone = timezone;
  } catch {
    zone = DEFAULT_CLINIC_TIMEZONE;
  }
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(instant);
  const part = (type: string) => Number(parts.find(p => p.type === type)?.value ?? 0);
  const hour = part('hour') === 24 ? 0 : part('hour');
  return new Date(part('year'), part('month') - 1, part('day'), hour, part('minute'), part('second'), 0);
}

/** Bookings are only allowed for current/future clinic times, never past times or earlier dates. */
export function isBlockedInternalBookingTime(date: Date, time: string, now = getClinicNow(), allowElapsedToday = false): boolean {
  if (!Number.isFinite(date.getTime()) || !/^\d{2}:\d{2}$/.test(time)) return true;
  const [hours, minutes] = time.split(':').map(Number);
  if (hours > 23 || minutes > 59) return true;
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (day < today) return true;
  if (allowElapsedToday) return false;
  const start = new Date(date);
  start.setHours(hours, minutes, 0, 0);
  return start.getTime() <= now.getTime();
}