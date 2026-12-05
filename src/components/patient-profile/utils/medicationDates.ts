import { addDays, addMonths, addWeeks, addYears, format, isAfter, isBefore, parseISO } from 'date-fns';

export interface MedicationDateInfo {
  startDate: Date | null;
  endDate: Date | null;
  isOngoing: boolean;
  isActive: boolean;
}

/**
 * Parse a free-text duration into days/weeks/months/years offset.
 * Returns null when the text cannot be interpreted (treat as ongoing).
 * For ranges like "6-12 months", the upper bound is used.
 */
export function applyDurationToDate(start: Date, duration?: string | null): Date | null {
  if (!duration) return null;
  const d = String(duration).toLowerCase().trim();
  if (!d || /(ongoing|until advised|continuous|maintenance|as needed|sos|prn|long[\s-]?term|indefinite)/i.test(d)) {
    return null;
  }
  // Pick the largest number (handles ranges "6-12 months")
  const nums = Array.from(d.matchAll(/(\d+(?:\.\d+)?)/g)).map(m => parseFloat(m[1]));
  if (!nums.length) return null;
  const n = Math.max(...nums);
  if (/year/.test(d)) return addYears(start, Math.round(n));
  if (/month/.test(d)) return addMonths(start, Math.round(n));
  if (/week/.test(d)) return addWeeks(start, Math.round(n));
  if (/day/.test(d)) return addDays(start, Math.round(n));
  return null;
}

function toDate(value: any): Date | null {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  try {
    const d = typeof value === 'string' ? parseISO(value) : new Date(value);
    return isNaN(d.getTime()) ? null : d;
  } catch { return null; }
}

export function deriveMedicationDates(med: any, prescriptionCreatedAt?: string | Date | null): MedicationDateInfo {
  const startDate = toDate(med?.start_date) ?? toDate(prescriptionCreatedAt);
  let endDate = toDate(med?.end_date);
  if (!endDate && startDate) {
    endDate = applyDurationToDate(startDate, med?.duration);
  }
  const isOngoing = !!startDate && !endDate;
  const today = new Date();
  const isActive = !!startDate && !isAfter(startDate, today) && (isOngoing || (!!endDate && !isBefore(endDate, today)));
  return { startDate, endDate, isOngoing, isActive };
}

export function formatDateShort(d: Date | null): string {
  return d ? format(d, 'dd MMM yyyy') : '—';
}
