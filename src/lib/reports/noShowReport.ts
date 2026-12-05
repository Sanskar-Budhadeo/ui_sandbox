import { istWallTimeToUtc, istReminderDay, formatReminderIST } from '@/lib/reminderTime';

export const NO_SHOW_STATUSES = ['no_show', 'noshow', 'no-show'];

export function noShowDateRange(from: string, to: string) {
  if (from > to) throw new Error('From date must not be after To date');
  return { from: istWallTimeToUtc(from, '00:00').toISOString(), until: istReminderDay(to, 1, '00:00').toISOString() };
}

export interface NoShowExportRow {
  date: string; name: string; phone: string; doctor: string; branch: string; status: string; type: string; repeat: number;
}

export function noShowCsv(rows: NoShowExportRow[]) {
  const escape = (value: unknown) => {
    const text = String(value ?? '');
    const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  return [
    ['Date & Time (IST)', 'Patient Name', 'Phone', 'Consulting Doctor', 'Branch', 'Service Type', 'Status', 'Missed Count'],
    ...rows.map(r => [formatReminderIST(r.date), r.name, r.phone, r.doctor, r.branch, r.type, r.status, r.repeat]),
  ].map(cells => cells.map(escape).join(',')).join('\n');
}