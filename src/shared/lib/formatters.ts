import { format, isValid } from 'date-fns';

/**
 * Universal Currency Formatter
 * Defaults to Indian Rupee (INR) with English (India) numbering system (₹1,25,000).
 */
export function formatCurrency(
  amount: number | string | null | undefined,
  currency: string = 'INR',
  options?: Intl.NumberFormatOptions,
): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : Number(amount ?? 0);
  if (isNaN(num)) return '₹0';

  if (currency === 'INR') {
    return `₹${num.toLocaleString('en-IN', {
      maximumFractionDigits: 2,
      minimumFractionDigits: 0,
      ...options,
    })}`;
  }

  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
      minimumFractionDigits: 0,
      ...options,
    }).format(num);
  } catch {
    return `${currency} ${num.toLocaleString()}`;
  }
}

/**
 * High-performance Indian Rupee format shortcut.
 */
export function formatINR(amount: number | string | null | undefined): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : Number(amount ?? 0);
  if (isNaN(num)) return '₹0';
  return `₹${num.toLocaleString('en-IN')}`;
}

/** Whole-rupee summaries; presentation only, never use for payment calculations. */
export function formatRoundedINR(amount: number | null | undefined): string {
  return formatINR(Math.round(amount || 0));
}

/**
 * Compact Indian & international number format (e.g. 1.2K, 4.5L, 2.1Cr).
 */
export function formatCompactNumber(value: number | string | null | undefined): string {
  const num = typeof value === 'string' ? parseFloat(value) : Number(value ?? 0);
  if (isNaN(num)) return '0';

  if (Math.abs(num) >= 10000000) {
    return `${(num / 10000000).toFixed(1).replace(/\.0$/, '')}Cr`;
  }
  if (Math.abs(num) >= 100000) {
    return `${(num / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  }
  if (Math.abs(num) >= 1000) {
    return `${(num / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return num.toLocaleString('en-IN');
}

/**
 * Safe date formatter with fallback for null/invalid values.
 */
export function formatDate(
  date: string | number | Date | null | undefined,
  pattern: string = 'dd MMM yyyy',
): string {
  if (!date) return '—';
  try {
    const d = typeof date === 'string' || typeof date === 'number' ? new Date(date) : date;
    if (!isValid(d)) return '—';
    return format(d, pattern);
  } catch {
    return '—';
  }
}

/**
 * Safe date-time formatter.
 */
export function formatDateTime(
  date: string | number | Date | null | undefined,
  pattern: string = 'dd MMM yyyy, HH:mm',
): string {
  return formatDate(date, pattern);
}

/**
 * Formats 10-digit Indian phone or international numbers cleanly.
 */
export function formatPhoneNumber(phone: string | null | undefined): string {
  if (!phone) return '—';
  const clean = phone.replace(/[^\d+]/g, '');

  // 10 digit Indian number without country code
  if (clean.length === 10) {
    return `+91 ${clean.slice(0, 5)} ${clean.slice(5)}`;
  }

  // 12 digit with 91 prefix
  if (clean.length === 12 && clean.startsWith('91')) {
    return `+91 ${clean.slice(2, 7)} ${clean.slice(7)}`;
  }

  // +91 format
  if (clean.startsWith('+91') && clean.length === 13) {
    return `+91 ${clean.slice(3, 8)} ${clean.slice(8)}`;
  }

  return phone;
}
