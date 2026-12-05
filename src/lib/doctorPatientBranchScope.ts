/** Direct doctor relationships have no branch; use clinic membership for a selected branch. */
export function scopeDoctorPatientRelationships<T extends { patient?: { id?: string } }>(
  direct: T[], clinic: T[], branchId: string,
): T[] {
  return branchId && branchId !== 'all' ? clinic : [...direct, ...clinic];
}