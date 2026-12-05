import { format } from 'date-fns';

/**
 * Readable appointment reference for screens: branch code + visit date + time
 * (e.g. "SHV-3011-1030"). Never derived from internal record IDs.
 */
export function appointmentRef(start: Date | string | null | undefined, branchCode?: string | null): string {
  const code = (branchCode || 'APT').toUpperCase();
  if (!start) return code;
  const d = typeof start === 'string' ? new Date(start) : start;
  if (Number.isNaN(d.getTime())) return code;
  return `${code}-${format(d, 'ddMM')}-${format(d, 'HHmm')}`;
}
