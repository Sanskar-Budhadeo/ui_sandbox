export interface TherapistCandidate {
  user_id?: string | null;
  full_name?: string | null;
  branch_id?: string | null;
  staff_role?: string | null;
  role?: string | null;
}

export const CLINICAL_OPERATOR_ROLES = new Set([
  'therapist',
  'aesthetician',
  'technician',
  'nurse',
  'cosmetologist',
  'skin_therapist',
  'laser_technician',
  'paramedic',
]);

// A therapist picker is not the broader procedure-executor picker.
export const THERAPIST_ROLES = new Set([
  'therapist', 'aesthetician', 'cosmetologist', 'skin_therapist',
]);

export function isTherapistRole(role?: string | null) {
  return THERAPIST_ROLES.has((role ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_'));
}

export function therapistOptions(rows: TherapistCandidate[], branchId?: string, therapistsOnly = false) {
  const seen = new Set<string>();
  return rows.filter(row => {
    const rawRole = (row.staff_role ?? row.role)?.toLowerCase().trim();
    if (!rawRole) return false;
    const normalizedRole = rawRole.replace(/[\s-]+/g, '_');
    if (therapistsOnly && !isTherapistRole(rawRole)) return false;
    if (!CLINICAL_OPERATOR_ROLES.has(rawRole) && !CLINICAL_OPERATOR_ROLES.has(normalizedRole)) return false;
    if (!row.user_id) return false;
    if (branchId && branchId !== 'all' && row.branch_id && row.branch_id !== branchId) return false;
    if (seen.has(row.user_id)) return false;
    seen.add(row.user_id);
    return true;
  }).map(row => ({ id: row.user_id ?? '', full_name: row.full_name || 'Unnamed', kind: 'therapist' as const }));
}