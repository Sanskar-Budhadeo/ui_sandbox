interface MappedTemplate {
  is_default_for_condition?: boolean;
  default_condition_name?: string | null;
  condition_keywords?: string[] | null;
}
const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');

export function diagnosisMatches(t: MappedTemplate, diagnosis: string, code = ''): boolean {
  const keys = [diagnosis, code].map(normalize).filter(Boolean);
  return [t.default_condition_name || '', ...(t.condition_keywords || [])].some(value => keys.includes(normalize(value)));
}

/** Only explicit, unambiguous mappings may automatically populate a regimen. */
export function findMappedDiagnosisTemplate<T extends MappedTemplate>(templates: T[], diagnosis: string, code = ''): T | undefined {
  const key = normalize(diagnosis);
  if (!key) return undefined;
  const matches = templates.filter(t => t.is_default_for_condition && diagnosisMatches(t, diagnosis, code));
  return matches.length === 1 ? matches[0] : undefined;
}