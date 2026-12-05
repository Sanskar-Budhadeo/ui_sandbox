import type { PrescriptionData } from '@/doctor/hooks/useVoicePrescription';

/**
 * Prescription `warnings` arrive in two shapes:
 *  - `string[]` from the voice-scribe / AI parser path
 *  - a plain string (or null) from `prescriptions.prescription_metadata` on saved rows
 *
 * Editors render warnings with `.join('\n')`, so an unnormalised string blows up with
 * "warnings.join is not a function". Always run incoming data through this helper.
 */
export const normalizeWarnings = (raw: unknown): string[] => {
  if (Array.isArray(raw)) {
    return raw.map((w) => String(w ?? '').trim()).filter(Boolean);
  }
  if (typeof raw === 'string') {
    return raw
      .split('\n')
      .map((w) => w.trim())
      .filter(Boolean);
  }
  return [];
};

/** Coerce a prescription payload from any source into the shape the editors expect. */
export const normalizePrescriptionData = (raw: any): PrescriptionData => ({
  ...(raw || {}),
  medications: Array.isArray(raw?.medications) ? raw.medications : [],
  procedures: Array.isArray(raw?.procedures) ? raw.procedures : [],
  diagnosis: typeof raw?.diagnosis === 'string' ? raw.diagnosis : '',
  instructions: typeof raw?.instructions === 'string' ? raw.instructions : '',
  warnings: normalizeWarnings(raw?.warnings),
  followUp: typeof raw?.followUp === 'string' ? raw.followUp : (typeof raw?.follow_up === 'string' ? raw.follow_up : ''),
  notes: typeof raw?.notes === 'string' ? raw.notes : '',
});
