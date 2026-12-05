/**
 * Clinic labels never alter the global patient UUID or another clinic's label.
 * The clinic's own assigned ID (clinic_patient_id, set by imports / ID remediation)
 * wins over the auto-generated patient_code, matching the patient profile screen.
 */
export function clinicPatientDisplayId(row: {
  patient_code?: string | null;
  clinic_patient_id?: string | null;
  profile_clinic_patient_id?: string | null;
}): string {
  return row.clinic_patient_id?.trim() || row.patient_code?.trim() || row.profile_clinic_patient_id?.trim() || '';
}
