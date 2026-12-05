export function permitsDoctorBranchOverlap(
  allowOrSettings: any,
  clinicId?: string | null,
  branchId?: string | null,
  appointment?: any,
): boolean {
  if (typeof allowOrSettings === 'boolean') {
    if (!allowOrSettings) return false;
    if (!appointment || !clinicId || !branchId) return true;
    if (appointment.clinic_id && appointment.clinic_id !== clinicId) return false;
    return Boolean(appointment.branch_id && appointment.branch_id !== branchId);
  }
  if (!allowOrSettings || typeof allowOrSettings !== 'object') return false;
  const settings = allowOrSettings.settings && typeof allowOrSettings.settings === 'object'
    ? allowOrSettings.settings
    : allowOrSettings;
  return Boolean(settings.allow_doctor_branch_overlap);
}
