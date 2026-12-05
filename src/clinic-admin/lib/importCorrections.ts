import type { ClassifiedPatientRow } from './patientImportDeduplicator';
import { importRowErrors } from '@/lib/supabase-shared/importSafety';
import { normalizePhone, validatePhone } from '@/lib/phone';
import type { Json } from '@/integrations/supabase/types';

export type CorrectionInput = { clinic_patient_id: string; full_name: string; birth_date: string; phone?: string; email?: string; overwrite_reviewed?: boolean; expected?: { [key: string]: Json } };
export type CorrectionResult = { clinic_patient_id: string; patient_id?: string; full_name?: string; before?: { [key: string]: Json }; changes?: { [key: string]: Json }; status: 'review' | 'updated' | 'unchanged' | 'error'; error?: string };

export function correctionInputs(rows: ClassifiedPatientRow[]): CorrectionInput[] {
  const counts = new Map<string, number>();
  for (const r of rows) {
    const id = r.clinicPatientId?.trim().toLowerCase();
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return rows.filter(r => r.clinicPatientId?.trim() && counts.get(r.clinicPatientId.trim().toLowerCase()) === 1
    && r.status !== 'invalid' && !importRowErrors({ name: r.name, phone: r.phone, email: r.email, birthDate: r.birthDate }, validatePhone(r.phone ?? '').valid, { requireBirthDate: true }).length)
    .map(r => ({ clinic_patient_id: r.clinicPatientId?.trim() ?? '', full_name: r.name, birth_date: r.birthDate ?? '', phone: normalizePhone(r.phone ?? '') || undefined, email: r.email?.trim() || undefined }));
}