import { addDays, format } from 'date-fns';

/** "10 days" → 10, "2 weeks" → 14, "1 month" → 30; unparseable → null. */
export function durationToDays(value?: string | null): number | null {
  const m = String(value || '').toLowerCase().match(/(\d+(?:\.\d+)?)\s*(d|day|days|w|wk|week|weeks|m|mo|month|months)?\b/);
  if (!m) return null;
  const n = Number(m[1]);
  if (!n) return null;
  const u = m[2] || 'd';
  const mult = u.startsWith('w') ? 7 : u.startsWith('m') ? 30 : 1;
  return Math.round(n * mult);
}

/** Follow-up = prescription date + longest medicine duration (yyyy-MM-dd), or '' if none. */
export function autoFollowUpDate(meds: Array<{ name?: string; duration?: string }>, base: Date = new Date()): string {
  const days = meds.filter((m) => m.name?.trim()).map((m) => durationToDays(m.duration)).filter((d): d is number => !!d);
  if (!days.length) return '';
  return format(addDays(base, Math.max(...days)), 'yyyy-MM-dd');
}
