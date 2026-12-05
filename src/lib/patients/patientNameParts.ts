export interface PatientNameParts {
  firstName: string;
  middleName: string;
  lastName: string;
}

/** Combine First, optional Middle, and Last name parts into a single trimmed full name. */
export function composePatientFullName(parts: {
  firstName?: string | null;
  middleName?: string | null;
  lastName?: string | null;
}): string {
  return [parts.firstName, parts.middleName, parts.lastName]
    .map((v) => String(v ?? '').trim())
    .filter(Boolean)
    .join(' ');
}

/**
 * Split a full name string into First, optional Middle, and Last name parts.
 * - 1 word  -> { firstName: 'A', middleName: '', lastName: '' }
 * - 2 words -> { firstName: 'A', middleName: '', lastName: 'B' }
 * - 3+ words -> { firstName: 'A', middleName: 'B ...', lastName: 'Z' }
 */
export function splitPatientFullName(fullName?: string | null): PatientNameParts {
  const tokens = String(fullName ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (tokens.length === 0) return { firstName: '', middleName: '', lastName: '' };
  if (tokens.length === 1) return { firstName: tokens[0], middleName: '', lastName: '' };
  if (tokens.length === 2) return { firstName: tokens[0], middleName: '', lastName: tokens[1] };

  return {
    firstName: tokens[0],
    middleName: tokens.slice(1, -1).join(' '),
    lastName: tokens[tokens.length - 1],
  };
}
