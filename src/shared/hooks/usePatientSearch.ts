import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface PatientMatch {
  id: string;
  full_name: string | null;
  phone: string | null;
  patient_code?: string | null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLS = 'id, full_name, phone';

/** Resolves the signed-in user's clinic (doctor profile → clinic admin → staff fallback). */
export async function resolveClinicId(uid: string): Promise<string | null> {
  const { data: dp } = await supabase.from('doctor_profiles').select('clinic_id').eq('user_id', uid).maybeSingle();
  if ((dp as any)?.clinic_id) return (dp as any).clinic_id;
  const { data: ca } = await supabase.from('clinic_admins').select('clinic_id').eq('user_id', uid).limit(1).maybeSingle();
  if ((ca as any)?.clinic_id) return (ca as any).clinic_id;
  // Branch staff (receptionists, lab technicians, therapists…) live in branch_staff.
  const { data: st } = await (supabase as any).from('branch_staff')
    .select('clinic_id, branch:clinic_branches(clinic_id)')
    .eq('user_id', uid).eq('is_active', true).limit(1).maybeSingle();
  if (st?.clinic_id ?? st?.branch?.clinic_id) return st?.clinic_id ?? st?.branch?.clinic_id;

  // Check staff_members for receptionist, therapist, nurse
  const { data: sm } = await supabase.from('staff_members')
    .select('clinic_id')
    .eq('user_id', uid).limit(1).maybeSingle();
  if ((sm as any)?.clinic_id) return (sm as any).clinic_id;

  // Check profiles table
  const { data: pr } = await supabase.from('profiles')
    .select('clinic_id')
    .eq('id', uid).maybeSingle();
  if ((pr as any)?.clinic_id) return (pr as any).clinic_id;

  // Session / local storage fallback
  if (typeof window !== 'undefined') {
    const cached = sessionStorage.getItem('staff_clinic_id') || localStorage.getItem('currentClinicId') || localStorage.getItem('medikno_clinic_id');
    if (cached) {
      const { data: allowed } = await supabase.rpc("is_clinic_member", { _clinic_id: cached });
      if (allowed) return cached;
    }
  }

  return null;
}

/**
 * One-shot version of the shared patient search for screens with a Search button.
 * Resolves the signed-in user's clinic when none is given.
 */
export async function searchPatients(
  term: string,
  opts: { uid?: string | null; clinicId?: string | null; limit?: number; withEmail?: boolean } = {},
): Promise<(PatientMatch & { email?: string | null })[]> {
  const q = term.trim();
  if (q.length < 2) return [];
  const limit = opts.limit ?? 10;
  let uid = opts.uid ?? null;
  if (!uid) { const { data } = await supabase.auth.getUser(); uid = data.user?.id ?? null; }
  let clinicId = opts.clinicId ?? null;
  if (!clinicId && uid) clinicId = await resolveClinicId(uid);
  const COLS = opts.withEmail ? 'id, full_name, phone, email' : 'id, full_name, phone';
  const safe = q.replace(/[%,()*]/g, '');
  const isId = UUID_RE.test(safe);
  const filter = isId ? `id.eq.${safe}` : `full_name.ilike.%${safe}%,phone.ilike.%${safe}%`;
  const reqs: PromiseLike<any>[] = [];
  if (clinicId) {
    reqs.push(supabase.from('clinic_patient_relationships')
      .select(`patient_code, clinic_patient_id, patient:profiles!clinic_patient_relationships_patient_id_fkey!inner(${COLS})`)
      .eq('clinic_id', clinicId).is('deleted_at', null)
      .or(filter, { referencedTable: 'patient' }).limit(limit));
    if (!isId) {
      reqs.push(supabase.from('clinic_patient_relationships')
    .select(`patient_code, clinic_patient_id, patient:profiles!clinic_patient_relationships_patient_id_fkey(${COLS})`)
    .eq('clinic_id', clinicId).is('deleted_at', null)
    .or(`patient_code.ilike.%${safe}%,clinic_patient_id.ilike.%${safe}%`).limit(limit));
    }
  }
  const settled = await Promise.all(reqs.map(r => Promise.resolve(r).catch(() => ({ data: [] }))));
  const map = new Map<string, PatientMatch>();
  for (const res of settled) {
    for (const row of (res?.data || [])) {
      const p = row.patient;
      if (!p?.id) continue;
      const prev = map.get(p.id);
      const code = row.clinic_patient_id?.trim() || row.patient_code || null;
      map.set(p.id, { ...p, patient_code: prev?.patient_code || code });
    }
  }
  return Array.from(map.values()).slice(0, limit);
}

/**
 * The single patient search used by every portal: name, phone, Patient ID or
 * internal id, scoped to the user's clinic and own patients.
 */
export function usePatientSearch(term: string, opts: { clinicId?: string | null; limit?: number } = {}) {
  const limit = opts.limit ?? 8;
  const [uid, setUid] = useState<string | null>(null);
  const [clinicId, setClinicId] = useState<string | null>(opts.clinicId ?? null);
  const [results, setResults] = useState<PatientMatch[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getUser();
      const id = data.user?.id ?? null;
      if (cancelled) return;
      setUid(id);
      if (!opts.clinicId && id) {
        const cid = await resolveClinicId(id);
        if (!cancelled) setClinicId(cid);
      }
    })();
    return () => { cancelled = true; };
  }, [opts.clinicId]);

  useEffect(() => { if (opts.clinicId) setClinicId(opts.clinicId); }, [opts.clinicId]);

  useEffect(() => {
    const q = term.trim();
    if (q.length < 2) { setResults([]); setLoading(false); return; }
    setLoading(true);
    const t = setTimeout(async () => {
      const list = await searchPatients(q, { uid, clinicId, limit });
      setResults(list);
      setLoading(false);
    }, 250);
    return () => clearTimeout(t);
  }, [term, clinicId, uid, limit]);

  return { results, loading, clinicId };
}
