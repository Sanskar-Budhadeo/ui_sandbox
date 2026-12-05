export function requiresPatientDob(settings: any): boolean {
  return Boolean(settings && typeof settings === 'object' && settings.require_patient_dob === true);
}

export function validPatientAge(value: number | string | null | undefined, minAge = 0, maxAge = 130): boolean {
  if (value == null || value === '') return false;
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= minAge && value <= maxAge;
  }
  const asNum = Number(value);
  if (Number.isFinite(asNum) && /^\d+(\.\d+)?$/.test(String(value).trim())) {
    return asNum >= minAge && asNum <= maxAge;
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  const age = (now.getTime() - d.getTime()) / (365.25 * 86400_000);
  return age >= minAge && age <= maxAge;
}
