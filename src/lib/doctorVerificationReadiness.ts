/**
 * Single source of truth for "is this doctor complete enough to be verified?".
 * Used by both the platform-admin verification queue and the clinic-admin
 * doctors tab so a half-filled doctor can never be marked Verified.
 */
export interface DoctorVerificationInput {
  full_name?: string | null;
  email?: string | null;
  phone?: string | null;
  medical_license_number?: string | null;
  specialization?: string[] | string | null;
}

export interface DoctorVerificationReadiness {
  ready: boolean;
  missing: string[];
}

const hasText = (value?: string | null) => !!value && value.trim().length > 0;

export function getDoctorVerificationReadiness(
  doctor: DoctorVerificationInput,
): DoctorVerificationReadiness {
  const missing: string[] = [];

  if (!hasText(doctor.full_name)) missing.push('Full name');
  if (!hasText(doctor.email)) missing.push('Email');
  if (!hasText(doctor.phone)) missing.push('Phone number');
  if (!hasText(doctor.medical_license_number)) missing.push('Medical licence number');

  const specialization = doctor.specialization;
  const hasSpecialization = Array.isArray(specialization)
    ? specialization.some((s) => hasText(s))
    : hasText(specialization as string | null | undefined);
  if (!hasSpecialization) missing.push('Specialisation');

  return { ready: missing.length === 0, missing };
}
