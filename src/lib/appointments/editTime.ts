/** Build a start time from a date (yyyy-MM-dd) and a free-typed HH:mm. Returns null if invalid or in the past. */
export function buildEditedStart(date: string, time: string, now: Date = new Date()): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  if (hh > 23 || mm > 59) return null;
  const start = new Date(y, m - 1, d, hh, mm, 0, 0);
  return start.getTime() < now.getTime() ? null : start;
}
