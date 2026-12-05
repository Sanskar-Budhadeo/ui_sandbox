const IST_OFFSET_MS = 330 * 60_000;

export function istWallTimeToUtc(dateStr: string, timeStr = '09:00'): Date {
  const datePart = String(dateStr).slice(0, 10);
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = String(timeStr).split(':').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1, hh || 0, mm || 0) - IST_OFFSET_MS);
}

export function istReminderDay(date: Date | string, offsetDays = 0, timeStr = '09:00'): Date {
  let ymd: string;
  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
    ymd = date.trim();
  } else {
    const dt = typeof date === 'string' ? new Date(date) : date;
    const ist = new Date(dt.getTime() + IST_OFFSET_MS);
    ymd = ist.toISOString().slice(0, 10);
  }
  const [y, m, d] = ymd.split('-').map(Number);
  const shifted = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + offsetDays));
  return istWallTimeToUtc(shifted.toISOString().slice(0, 10), timeStr);
}

export function formatReminderIST(date: Date | string): string {
  const dt = typeof date === 'string' ? new Date(date) : date;
  const formatted = dt.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
  return `${formatted.replace(/\b(am|pm)\b/i, (m) => m.toUpperCase())} IST`;
}
