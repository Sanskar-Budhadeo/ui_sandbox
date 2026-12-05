import { supabase } from '@/integrations/supabase/client';

export interface ReferralValue {
  referredByPatientId: string | null;
  referredByPatientName: string | null;
  referredByDoctorId: string | null;
  externalDoctorName: string | null;
}

export const emptyReferral: ReferralValue = {
  referredByPatientId: null,
  referredByPatientName: null,
  referredByDoctorId: null,
  externalDoctorName: null,
};

export const hasReferral = (v: ReferralValue) =>
  !!(v.referredByPatientId || v.referredByDoctorId || v.externalDoctorName?.trim());

/** Saves/updates the clinic-scoped referral of a patient. Same-clinic and no-self rules are enforced by the database. */
export async function saveClinicPatientReferral(params: {
  clinicId: string;
  patientId: string;
  value: ReferralValue;
  leadSource?: string | null;
}) {
  const { clinicId, patientId, value, leadSource } = params;
  if (value.referredByPatientId === patientId) throw new Error('A patient cannot refer themselves');
  const payload = {
    clinic_id: clinicId,
    patient_id: patientId,
    source_type: value.referredByPatientId ? 'patient_referral' : (value.referredByDoctorId || value.externalDoctorName) ? 'doctor_referral' : 'other',
    source_name: leadSource || value.referredByPatientName || value.externalDoctorName || null,
    credited_to_patient_id: value.referredByPatientId,
    referred_by_name: value.referredByPatientName,
    referred_by_doctor_id: value.referredByDoctorId,
    external_doctor_name: value.referredByDoctorId ? null : (value.externalDoctorName?.trim() || null),
    match_status: 'manual',
  };
  const { data: existing } = await supabase.from('patient_referral_sources')
    .select('id').eq('clinic_id', clinicId).eq('patient_id', patientId)
    .order('created_at', { ascending: false }).limit(1).maybeSingle();
  const q = existing?.id
    ? supabase.from('patient_referral_sources').update(payload as any).eq('id', existing.id)
    : supabase.from('patient_referral_sources').insert(payload as any);
  const { error } = await q;
  if (error) throw error;
}

export interface ReferralInfo {
  patientName: string | null;
  patientCode: string | null;
  doctorName: string | null;
  matchStatus: string | null;
  rawName: string | null;
}

export async function fetchClinicPatientReferral(clinicId: string, patientId: string): Promise<ReferralInfo | null> {
  const { data } = await supabase.from('patient_referral_sources')
    .select('credited_to_patient_id, referred_by_doctor_id, external_doctor_name, referred_by_name, match_status, description')
    .eq('clinic_id', clinicId).eq('patient_id', patientId)
    .order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (!data) return null;
  const d = data as any;
  const ids = [d.credited_to_patient_id, d.referred_by_doctor_id].filter(Boolean);
  const names: Record<string, string> = {};
  if (ids.length) {
    const { data: profs } = await supabase.from('profiles').select('id, full_name').in('id', ids);
    for (const p of profs || []) names[p.id] = p.full_name;
  }
  let patientCode: string | null = null;
  if (d.credited_to_patient_id) {
    const { data: rel } = await supabase.from('clinic_patient_relationships')
      .select('clinic_patient_id, patient_code').eq('clinic_id', clinicId)
      .eq('patient_id', d.credited_to_patient_id).is('deleted_at', null).limit(1).maybeSingle();
    patientCode = rel?.clinic_patient_id || rel?.patient_code || null;
  }
  const info: ReferralInfo = {
    patientName: d.credited_to_patient_id ? names[d.credited_to_patient_id] || null : null,
    patientCode,
    doctorName: d.referred_by_doctor_id ? names[d.referred_by_doctor_id] || null : d.external_doctor_name || null,
    matchStatus: d.match_status,
    rawName: d.referred_by_name || null,
  };
  if (!info.patientName && !info.doctorName && !info.rawName) return null;
  return info;
}
