/** Clinic formulary records are shared clinic records, not the uploading admin's personal medicines. */
export function clinicFormularyScope(clinicId: string, branchId?: string | null) {
  return { clinic_id: clinicId, doctor_id: null, branch_id: branchId ?? null };
}