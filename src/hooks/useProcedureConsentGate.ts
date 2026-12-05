import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { reusableCommonConsent } from '@/lib/consent/commonCareConsent';

export interface ConsentGateResult {
  ok: boolean;
  missing: { templateId: string; templateName: string; reason: 'no_record' | 'unsigned_patient' | 'unsigned_provider' }[];
}

/**
 * Returns whether a procedure can be started — all linked consent templates
 * must have a corresponding patient_consents row with consent_status='signed'
 * AND a provider co-signature.
 */
export async function canStartProcedure(
  procedureId: string | null | undefined,
  patientId: string,
  procedureSessionId?: string | null,
  appointmentId?: string | null,
  procedureName?: string | null,
): Promise<ConsentGateResult> {
  let commonTemplateId: string | null = null;
  let commonDays = 0;
  if (procedureSessionId) {
    const { error } = await supabase.rpc('ensure_common_care_consent', { p_session: procedureSessionId });
    if (error) throw error;
  }
  const { data: visit } = appointmentId ? await supabase.from('appointments').select('clinic_id').eq('id', appointmentId).eq('patient_id', patientId).maybeSingle() : { data: null };
  const { data: procedure } = procedureId ? await supabase.from('clinic_procedures').select('clinic_id').eq('id', procedureId).maybeSingle() : { data: null };
  const clinicId = visit?.clinic_id || procedure?.clinic_id;
  if (clinicId) {
    const { data: care, error } = await supabase.from('clinic_care_settings').select('common_consent_template_id,common_consent_days').eq('clinic_id', clinicId).maybeSingle();
    if (error) throw error;
    if (care?.common_consent_template_id) {
      const { data: template } = await supabase.from('consent_templates').select('id').eq('id', care.common_consent_template_id).eq('clinic_id', clinicId).eq('is_active', true).is('procedure_id', null).maybeSingle();
      commonTemplateId = template?.id || null;
      commonDays = care.common_consent_days;
    }
  }
  // 1. Fetch any templates linked specifically to this procedure
  let procedureTemplates: { id: string; template_name: string }[] = [];
  if (procedureId) {
    const { data: pt, error: tErr } = await supabase
      .from('consent_templates')
      .select('id, template_name')
      .eq('procedure_id', procedureId)
      .eq('is_active', true);
    if (tErr) throw tErr;
    procedureTemplates = pt || [];
  }

  // If no templates matched by procedure_id, search by procedureName
  if (procedureName && procedureTemplates.length === 0) {
    const { data: namePt, error: nErr } = await supabase
      .from('consent_templates')
      .select('id, template_name')
      .ilike('template_name', `%${procedureName.trim()}%`)
      .eq('is_active', true);
    if (!nErr && namePt) {
      procedureTemplates = namePt;
    }
  }

  // 2. Fetch existing consent records for this patient
  const { data: records, error: rErr } = await supabase
    .from('patient_consents')
    .select('id, template_id, consent_status, signature_data, signature_timestamp, provider_signature_data, procedure_session_id, appointment_id, created_at, expires_at, withdrawn_at, revoked_at, template:consent_templates(template_name)')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false });
  if (rErr) throw rErr;

  const byTemplate = new Map<string, any>();
  (records || []).forEach((r: any) => {
    if (r.withdrawn_at || r.revoked_at || (r.expires_at && new Date(r.expires_at).getTime() <= Date.now())) return;
    const existing = byTemplate.get(r.template_id);
    if (!existing) {
      byTemplate.set(r.template_id, r);
    } else {
      const existingMatchesSession = procedureSessionId && existing.procedure_session_id === procedureSessionId;
      const currentMatchesSession = procedureSessionId && r.procedure_session_id === procedureSessionId;
      if (!existingMatchesSession && currentMatchesSession) {
        byTemplate.set(r.template_id, r);
      } else if (existing.consent_status !== 'signed' && r.consent_status === 'signed') {
        byTemplate.set(r.template_id, r);
      }
    }
  });

  const missing: ConsentGateResult['missing'] = [];
  const commonSigned = commonTemplateId && (records || []).some(r => reusableCommonConsent(r, commonTemplateId, commonDays));

  // Check required procedure templates
  for (const t of procedureTemplates) {
    const rec = byTemplate.get(t.id);
    if (!rec) {
      missing.push({ templateId: t.id, templateName: t.template_name, reason: 'no_record' });
    } else if (rec.consent_status !== 'signed') {
      missing.push({ templateId: t.id, templateName: t.template_name, reason: 'unsigned_patient' });
    } else if (!rec.provider_signature_data) {
      missing.push({ templateId: t.id, templateName: t.template_name, reason: 'unsigned_provider' });
    }
  }

  // Check any additional consents generated for this session or appointment (or pending on patient)
  const checkedTemplateIds = new Set(procedureTemplates.map((t) => t.id));
  for (const rec of (records || [])) {
    if (commonSigned && rec.template_id === commonTemplateId) continue;
    if (rec.withdrawn_at || rec.revoked_at || (rec.expires_at && new Date(rec.expires_at).getTime() <= Date.now())) continue;
    const matchesSession = procedureSessionId && rec.procedure_session_id === procedureSessionId;
    const matchesAppt = appointmentId && rec.appointment_id === appointmentId;
    if (!matchesSession && !matchesAppt) continue;
    if (checkedTemplateIds.has(rec.template_id)) continue;
    checkedTemplateIds.add(rec.template_id);

    const templateName = rec.template?.template_name || 'Consent Form';
    if (rec.consent_status !== 'signed') {
      missing.push({ templateId: rec.template_id, templateName, reason: 'unsigned_patient' });
    } else if (!rec.provider_signature_data) {
      missing.push({ templateId: rec.template_id, templateName, reason: 'unsigned_provider' });
    }
  }

  return { ok: missing.length === 0, missing };
}

/**
 * Hard consent gate. Returns true only when every consent template attached to
 * the procedure or created for the session has a signed patient + provider signature.
 *
 * On failure: shows a toast and (unless `silent`) opens the Consent tab in a
 * new tab so the user can collect the missing signatures. Callers MUST NOT
 * proceed with starting the procedure when this returns false.
 */
export async function ensureConsentBeforeProcedure(opts: {
  procedureId: string | null | undefined;
  patientId: string;
  procedureSessionId?: string | null;
  appointmentId?: string | null;
  procedureName?: string | null;
  /** Skip opening the Consent tab automatically. */
  silent?: boolean;
}): Promise<boolean> {
  try {
    const gate = await canStartProcedure(
      opts.procedureId,
      opts.patientId,
      opts.procedureSessionId,
      opts.appointmentId,
      opts.procedureName
    );
    if (gate.ok) return true;
    toast.error('Consent required', {
      description: `${gate.missing.length} consent form(s) pending signature. Procedure cannot start until all consents are signed.`,
    });
    if (!opts.silent) {
      const url = `/doctor/case-sheet/${opts.patientId}?${opts.procedureSessionId ? `procedureSessionId=${opts.procedureSessionId}&` : ''}tab=consent`;
      window.open(url, '_blank', 'noopener,noreferrer');
    }
    return false;
  } catch (err: any) {
    toast.error('Consent check failed', { description: err?.message ?? 'Unknown error' });
    return false;
  }
}
