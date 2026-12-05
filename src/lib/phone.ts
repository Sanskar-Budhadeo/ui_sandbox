import { parsePhoneNumberFromString } from 'libphonenumber-js';

const canonicalInput = (input: string) => input.trim().replace(/^00/, '+');
const parsePhone = (input: string) => parsePhoneNumberFromString(canonicalInput(input), 'IN');

export const INDIAN_MOBILE_RE = /^[6-9]\d{9}$/;

export function isInternationalPhone(input?: string | null): boolean {
  const phone = parsePhone(input || '');
  return !!phone && phone.countryCallingCode !== '91' && phone.isPossible();
}

/** Keep Indian storage compatible; overseas numbers retain their full country code. Never truncate. */
export function normalizePhone(input?: string | null): string {
  if (!input) return '';
  const raw = canonicalInput(input);
  const digits = raw.replace(/\D/g, '');
  // Legacy Indian storage accepts an explicit 91 prefix without +.
  const candidate = !raw.startsWith('+') && digits.length === 12 && digits.startsWith('91') ? `+${digits}` : raw;
  const phone = parsePhone(candidate);
  if (phone?.isPossible()) return phone.countryCallingCode === '91' ? phone.nationalNumber : phone.number;
  return raw.startsWith('+') ? `+${digits}` : digits;
}

export function formatPhoneDisplay(input?: string | null): string {
  if (!input) return '';
  const normalized = normalizePhone(input);
  const raw = canonicalInput(input);
  if (!normalized || /^\+(9|91)?$/.test(raw)) return '';
  if (normalized.startsWith('+') && !raw.startsWith('+91')) return normalized;
  // Display incomplete India input without duplicating the displayed prefix while typing.
  const local = raw.startsWith('+91') ? raw.slice(3).replace(/\D/g, '') : normalized;
  if (!local) return '';
  return `+91 ${local.slice(0, 5)}${local.length > 5 ? ` ${local.slice(5)}` : ''}`;
}

export function validatePhone(input?: string | null): { valid: boolean; error?: string; normalized: string } {
  const normalized = normalizePhone(input);
  if (!normalized) return { valid: false, error: 'Phone number is required', normalized };
  const phone = parsePhone(normalized);
  if (!phone?.isValid() || (phone.countryCallingCode === '91' && !INDIAN_MOBILE_RE.test(phone.nationalNumber))) {
    return { valid: false, error: 'Enter a valid phone number with country code', normalized };
  }
  return { valid: true, normalized };
}

/** Preserve a country prefix and every typed digit; validation rejects excessive lengths. */
export function sanitizePhoneInput(input?: string | null): string {
  if (!input) return '';
  const raw = canonicalInput(input);
  return `${raw.startsWith('+') ? '+' : ''}${raw.replace(/\D/g, '')}`;
}
