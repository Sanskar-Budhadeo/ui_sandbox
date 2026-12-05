/**
 * Phone is a contact, not an identity: families share one number.
 * Classify an existing record against the person being registered.
 */
export type MatchLevel = 'same_person' | 'probably_same' | 'family_member';

const norm = (s?: string | null) =>
  (s || '').toLowerCase().replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();

function lev(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/** Tolerates small spelling differences and initials ("A. Sharma" ~ "Aarav Sharma"). */
export function namesSimilar(a?: string | null, b?: string | null): boolean {
  const x = norm(a), y = norm(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const xs = x.split(' '), ys = y.split(' ');
  if (xs.length === ys.length && xs.every((t, i) => {
    const u = ys[i];
    if (t.length === 1 || u.length === 1) return t[0] === u[0];
    return lev(t, u) <= (Math.max(t.length, u.length) > 5 ? 2 : 1);
  })) return true;
  return lev(x, y) <= 2;
}

export function ageFromDob(dob?: string | null, today = new Date()): number | null {
  if (!dob) return null;
  const d = new Date(dob);
  if (isNaN(d.getTime())) return null;
  let age = today.getFullYear() - d.getFullYear();
  const m = today.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age--;
  return age;
}

export function classifyMatch(
  input: { name?: string | null; birthDate?: string | null; age?: number | null },
  existing: { full_name?: string | null; birth_date?: string | null; age?: number | null },
  today = new Date(),
): MatchLevel {
  if (!namesSimilar(input.name, existing.full_name)) return 'family_member';
  if (input.birthDate && existing.birth_date) {
    return input.birthDate === existing.birth_date ? 'same_person' : 'family_member';
  }
  const a = input.age ?? ageFromDob(input.birthDate, today);
  const b = existing.age ?? ageFromDob(existing.birth_date, today);
  if (a != null && b != null) return Math.abs(a - b) <= 1 ? 'same_person' : 'family_member';
  return 'probably_same';
}
