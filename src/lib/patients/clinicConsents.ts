import { supabase } from '@/integrations/supabase/client';
import { fetchAllRows } from '@/lib/supabase/fetchAllRows';

/** Consent ownership follows its visit/session; templates own only standalone forms. */
export async function loadClinicConsents(patientId: string, clinicId: string | null | undefined, select = '*') {
  if (!clinicId) return [];
  const db = supabase as any;
  const [appointments, sessions, templates] = await Promise.all([
    fetchAllRows(db.from('appointments').select('id').eq('patient_id', patientId).eq('clinic_id', clinicId).order('id')),
    fetchAllRows(db.from('procedure_sessions').select('id, procedure_bookings!inner(patient_id, clinic_procedures!inner(clinic_id))')
      .eq('procedure_bookings.patient_id', patientId).eq('procedure_bookings.clinic_procedures.clinic_id', clinicId).order('id')),
    fetchAllRows(db.from('consent_templates').select('id').eq('clinic_id', clinicId).order('id')),
  ]);
  for (const result of [appointments, sessions, templates]) if (result.error) throw result.error;
  const rows = new Map<string, any>();
  for (const [column, result] of [['appointment_id', appointments], ['procedure_session_id', sessions], ['template_id', templates]] as const) {
    const ids = (result.data || []).map((row: any) => row.id);
    for (let offset = 0; offset < ids.length; offset += 100) {
      let query = db.from('patient_consents').select(select).eq('patient_id', patientId).in(column, ids.slice(offset, offset + 100));
      if (column !== 'appointment_id') query = query.is('appointment_id', null);
      if (column === 'template_id') query = query.is('procedure_session_id', null);
      const { data, error } = await fetchAllRows(query.order('created_at', { ascending: false }).order('id'));
      if (error) throw error;
      for (const row of data || []) rows.set(row.id, row);
    }
  }
  return [...rows.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));
}