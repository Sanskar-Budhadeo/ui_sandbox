/**
 * Helpers for persisting and re-applying the last prescribed medication settings
 * (Dosage, Frequency, When, Duration, Where, Instructions).
 */

export interface LastMedicationSettingsRow {
  clinic_id: string;
  medicine_key: string;
  medicine_name: string;
  default_dosage: string | null;
  default_frequency: string | null;
  default_timing: string | null;
  default_duration: string | null;
  default_instructions: string | null;
  default_application_method: string | null;
  default_precautions: string | null;
  default_frequency_label?: string | null;
}

const cleanStr = (v: unknown): string | null => {
  const s = String(v ?? '').trim();
  return s ? s : null;
};

/**
 * Extracts normalized `clinic_medication_defaults` upsert rows from the
 * prescription's medication list. Deduplicates by `medicine_key` (last row wins).
 */
export function buildLastMedicationSettingsRows(
  medications: any[],
  clinicId: string,
): LastMedicationSettingsRow[] {
  if (!clinicId || !Array.isArray(medications)) return [];

  const byKey = new Map<string, LastMedicationSettingsRow>();
  for (const m of medications) {
    if (!m || typeof m !== 'object') continue;
    const name = cleanStr(m.name || m.brand_name || m.medicine_name);
    if (!name) continue;

    const row: LastMedicationSettingsRow = {
      clinic_id: clinicId,
      medicine_key: name.toLowerCase(),
      medicine_name: name,
      default_dosage: cleanStr(m.dosage),
      default_frequency: cleanStr(m.frequency),
      default_frequency_label: cleanStr(m.frequency_label),
      default_timing: cleanStr(m.timing),
      default_duration: cleanStr(m.duration),
      default_instructions: cleanStr(m.instructions),
      default_application_method: cleanStr(m.application_method),
      default_precautions: cleanStr(m.precautions),
    };

    const hasAny =
      row.default_dosage ||
      row.default_frequency ||
      row.default_timing ||
      row.default_duration ||
      row.default_instructions ||
      row.default_application_method ||
      row.default_precautions;

    if (!hasAny) continue;
    byKey.set(row.medicine_key, row);
  }

  return Array.from(byKey.values());
}

/**
 * Merges newly prescribed medication settings with any existing
 * `clinic_medication_defaults` row. The 6 editable prescription fields always
 * reflect the latest prescribed values so updates (including clearing a field)
 * are persisted, while non-row metadata (precautions, category) is preserved
 * when not overridden.
 */
export function mergeWithExistingClinicDefaults(
  rows: LastMedicationSettingsRow[],
  existingByKey: Map<string, any>,
): Array<Record<string, any>> {
  return rows.map((r) => {
    const ex = existingByKey.get(r.medicine_key);
    return {
      clinic_id: r.clinic_id,
      medicine_key: r.medicine_key,
      medicine_name: r.medicine_name || ex?.medicine_name,
      default_dosage: r.default_dosage,
      default_frequency: r.default_frequency,
      default_timing: r.default_timing,
      default_duration: r.default_duration,
      default_instructions: r.default_instructions,
      default_application_method: r.default_application_method,
      default_precautions: r.default_precautions ?? ex?.default_precautions ?? null,
    };
  });
}

/**
 * Overlays saved `clinic_medication_defaults` (last prescribed settings) onto a
 * medication suggestion. Saved last-prescribed values take precedence over
 * older catalogue/favourite defaults.
 */
export function applyClinicDefaultsToSuggestion<T extends Record<string, any>>(
  suggestion: T,
  clinicDefaultsMap: Map<string, any>,
): T {
  const brandKey = String(suggestion.brand_name || '').trim().toLowerCase();
  const genericKey = String(suggestion.generic_name || '').trim().toLowerCase();
  const d = clinicDefaultsMap.get(brandKey) || (genericKey ? clinicDefaultsMap.get(genericKey) : undefined);
  if (!d) return suggestion;

  const nonEmpty = (v: any) => (typeof v === 'string' ? v.trim() : v) ? v : null;
  return {
    ...suggestion,
    default_dosage: nonEmpty(d.default_dosage) ?? nonEmpty(suggestion.default_dosage),
    default_frequency: nonEmpty(d.default_frequency) ?? nonEmpty(suggestion.default_frequency),
    default_timing: nonEmpty(d.default_timing) ?? nonEmpty(suggestion.default_timing),
    default_duration: nonEmpty(d.default_duration) ?? nonEmpty(suggestion.default_duration),
    default_instructions:
      nonEmpty(d.default_instructions) ?? nonEmpty(d.description) ?? nonEmpty(suggestion.default_instructions),
    default_application_method:
      nonEmpty(d.default_application_method) ?? nonEmpty(suggestion.default_application_method),
    default_precautions: nonEmpty(d.default_precautions) ?? nonEmpty(suggestion.default_precautions),
    category: nonEmpty(suggestion.category) ?? d.category ?? null,
  };
}
