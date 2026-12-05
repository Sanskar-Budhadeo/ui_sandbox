/**
 * Helpers for synchronizing prescription medicine durations from the first
 * medicine row while preserving individual manual overrides on other rows.
 */

export interface MedicationWithDuration {
  duration?: string;
}

/**
 * Updates `medications[index].duration` to `nextDuration`.
 * When the first medicine (`index === 0`) changes, any subsequent medicine
 * whose duration is empty or still matches the first medicine's previous
 * duration is updated automatically; rows with a different (manually
 * customized) duration are left untouched.
 */
export function applyMedicationDuration<T extends MedicationWithDuration>(
  medications: T[],
  index: number,
  nextDuration: string,
): T[] {
  if (index < 0 || index >= medications.length) return medications;

  if (index !== 0) {
    return medications.map((med, i) =>
      i === index ? { ...med, duration: nextDuration } : med,
    );
  }

  const prevFirstDuration = medications[0]?.duration ?? '';
  return medications.map((med, i) => {
    if (i === 0) return { ...med, duration: nextDuration };
    const current = med?.duration ?? '';
    if (!current.trim() || current === prevFirstDuration) {
      return { ...med, duration: nextDuration };
    }
    return med;
  });
}

/**
 * Returns the duration to pre-fill on a newly added medicine row:
 * inherits the first medicine's duration when present, otherwise `fallback`.
 */
export function getNewMedicationDuration<T extends MedicationWithDuration>(
  medications: T[],
  fallback = '7 days',
): string {
  const firstDuration = medications[0]?.duration?.trim();
  return firstDuration || fallback;
}
