import { parsePhoneNumberFromString } from 'libphonenumber-js';

export interface ClinicProfileInput {
  clinicName: string;
  phone: string;
  email: string;
}

export interface ClinicProfileErrors {
  clinicName?: string;
  phone?: string;
  email?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates Clinic & Team -> Profile & Logo fields before saving.
 * Returns normalized values and per-field errors (empty object when valid).
 */
export function validateClinicProfile(input: ClinicProfileInput): {
  valid: boolean;
  errors: ClinicProfileErrors;
  firstError?: string;
  normalized: {
    clinicName: string;
    phone: string | null;
    email: string | null;
  };
} {
  const errors: ClinicProfileErrors = {};
  const clinicName = input.clinicName.trim();
  const phone = input.phone.trim();
  const email = input.email.trim();

  if (!clinicName) {
    errors.clinicName = 'Clinic name cannot be blank';
  }

  if (phone) {
    const parsed = parsePhoneNumberFromString(phone, 'IN');
    if (!parsed || !parsed.isValid()) {
      errors.phone = 'Enter a valid phone number';
    }
  }

  if (email && !EMAIL_RE.test(email)) {
    errors.email = 'Enter a valid email address';
  }

  const firstError = errors.clinicName || errors.phone || errors.email;
  return {
    valid: !firstError,
    errors,
    firstError,
    normalized: {
      clinicName,
      phone: phone || null,
      email: email || null,
    },
  };
}
