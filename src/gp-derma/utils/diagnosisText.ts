/**
 * AI results sometimes store `diagnosis` as an object
 * (e.g. { icd10, primary, rationale, confidence, differentials }).
 * Always render through this helper so React never receives an object child.
 */
export function diagnosisText(value: unknown): string | undefined {
  if (value == null) return undefined;
  if (typeof value === 'string') return value.trim() || undefined;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) {
    const parts = value.map(diagnosisText).filter(Boolean) as string[];
    return parts.length ? parts.join(', ') : undefined;
  }
  if (typeof value === 'object') {
    const o = value as Record<string, unknown>;
    for (const key of ['primary', 'diagnosis', 'name', 'label', 'condition', 'summary', 'title']) {
      const v = o[key];
      if (typeof v === 'string' && v.trim()) return v.trim();
    }
    const icd = typeof o.icd10 === 'string' ? o.icd10.trim() : '';
    return icd || undefined;
  }
  return undefined;
}

export function diagnosisRationale(value: unknown): string | undefined {
  if (typeof value === 'string') return value.trim() || undefined;
  if (value && typeof value === 'object') {
    const v = (value as Record<string, unknown>).rationale;
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return undefined;
}
