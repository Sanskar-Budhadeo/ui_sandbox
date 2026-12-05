/**
 * Patient Master language short codes.
 * Clinics can extend this list via lookup_values (lookup_type = 'patient_language'),
 * but these three are the platform defaults required by clinic operations.
 */
export const PATIENT_LANGUAGES = [
  { code: 'M', label: 'Marathi' },
  { code: 'H', label: 'Hindi' },
  { code: 'E', label: 'English' },
] as const;

export type PatientLanguageCode = (typeof PATIENT_LANGUAGES)[number]['code'];

export const languageLabel = (code?: string | null): string => {
  if (!code) return '';
  const found = PATIENT_LANGUAGES.find((l) => l.code === code.toUpperCase());
  return found?.label || code;
};

/** Full language name -> short code (used when only preferred_language is stored). */
export const languageCodeFromName = (name?: string | null): string | null => {
  if (!name) return null;
  const n = name.trim().toLowerCase();
  const found = PATIENT_LANGUAGES.find((l) => l.label.toLowerCase() === n || l.code.toLowerCase() === n);
  return found?.code ?? null;
};

/** Display helper: "M" or "M · Marathi" */
export const formatLanguage = (code?: string | null, withLabel = false): string => {
  if (!code) return '';
  const c = code.toUpperCase();
  return withLabel ? `${c} · ${languageLabel(c)}` : c;
};
