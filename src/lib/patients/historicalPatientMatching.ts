import { supabase } from '@/integrations/supabase/client';

export interface HistoricalPatientOption {
  id: string;
  name: string;
  clinicPatientId: string;
  patientCode: string;
}

export const normalizeHistoricalCode = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9]/g, '');

export function parseHistoricalFilename(name: string) {
  const base = name.replace(/\.[^/.]+$/, '').trim();
  const date = base.match(/\d{4}-\d{2}-\d{2}$/);
  return {
    patientIdCode: date ? base.slice(0, date.index).replace(/[\s_-]+$/, '') : base,
    dateIso: date?.[0],
  };
}

export function matchHistoricalPatient(code: string, patients: HistoricalPatientOption[]) {
  const key = normalizeHistoricalCode(code);
  if (!key) return null;
  // IDs can collide after punctuation normalization. Never pick the first patient.
  const exact = patients.filter(p => p.clinicPatientId === code || p.patientCode === code);
  const matches = exact.length ? exact : patients.filter(p =>
    normalizeHistoricalCode(p.clinicPatientId) === key || normalizeHistoricalCode(p.patientCode) === key);
  const unique = new Map(matches.map(p => [p.id, p]));
  return unique.size === 1 ? [...unique.values()][0] : null;
}

/** Ask the database for only the patients whose IDs match the given file-name codes.
 *  Codes are sent in chunks so very large batches (thousands of files) never overflow one request. */
export async function loadHistoricalCandidates(clinicId: string, codes: string[]): Promise<HistoricalPatientOption[]> {
  const unique = [...new Set(codes.map(c => c.trim()).filter(Boolean))];
  if (!unique.length) return [];
  const out: HistoricalPatientOption[] = [];
  for (let i = 0; i < unique.length; i += 200) {
    const { data, error } = await (supabase.rpc as any)('match_historical_patient_codes', {
      p_clinic_id: clinicId, p_codes: unique.slice(i, i + 200),
    });
    if (error) throw error;
    for (const r of (data as any[]) || []) out.push({
      id: r.id, name: r.name || 'Unnamed Patient',
      clinicPatientId: r.clinic_patient_id || '', patientCode: r.patient_code || '',
    });
  }
  return out;
}
