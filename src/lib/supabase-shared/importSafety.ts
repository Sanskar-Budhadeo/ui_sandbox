export function parseImportDate(raw: unknown): string | null {
  if (raw == null || raw === '') return null;
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return raw.toISOString().slice(0, 10);
  }
  const s = String(raw).trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const [, d, m, y] = dmy;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
}

export function importRowErrors(
  row: { name?: string; phone?: string; email?: string; birthDate?: string | null },
  phoneValid: boolean,
  opts?: { requireBirthDate?: boolean },
): string[] {
  const errs: string[] = [];
  if (!row.name || !row.name.trim()) errs.push('Name is required');
  if (row.phone && !phoneValid) errs.push('Invalid phone number');
  if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email.trim())) errs.push('Invalid email');
  if (opts?.requireBirthDate && !parseImportDate(row.birthDate)) errs.push('Valid date of birth is required');
  return errs;
}
