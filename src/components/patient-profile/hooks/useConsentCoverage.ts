import { useClinic } from '@/hooks/useClinic';
import { loadClinicConsents } from '@/lib/patients/clinicConsents';
/**
 * Consent coverage for one patient: everything the clinic expects to be signed
 * next to what has actually been signed, so pending and never-started consents
 * are visible on the Patient Profile.
 */
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export type ConsentRowStatus = 'signed' | 'pending' | 'missing' | 'withdrawn' | 'expired';

export interface ConsentCoverageRow {
  key: string;
  templateId: string | null;
  consentId: string | null;
  name: string;
  status: ConsentRowStatus;
  /** Procedure this consent belongs to, when it is procedure-specific. */
  procedureName: string | null;
  /** True when the linked procedure is already booked but nothing is signed. */
  blocksProcedure: boolean;
  signedAt: string | null;
  createdAt: string | null;
  witnessName: string | null;
  consent: any | null;
}

export interface ConsentCoverage {
  rows: ConsentCoverageRow[];
  signedCount: number;
  pendingCount: number;
  missingCount: number;
  isLoading: boolean;
  /** KAN-66: booked procedures that have no consent form at all yet. */
  uncoveredProcedures: { id: string; name: string }[];
  clinicId: string | null;
}

const statusFor = (consent: any): ConsentRowStatus => {
  const status = String(consent?.consent_status || 'pending');
  if (status === 'signed') {
    const expiry = consent?.expires_at || consent?.consent_expiry_date;
    if (expiry && new Date(expiry).getTime() < Date.now()) return 'expired';
    return 'signed';
  }
  if (status === 'withdrawn' || consent?.withdrawn_at || consent?.revoked_at) return 'withdrawn';
  if (status === 'expired') return 'expired';
  return 'pending';
};

export const useConsentCoverage = (patientId: string): ConsentCoverage => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const { data, isLoading } = useQuery({
    queryKey: ['patient-consent-coverage', patientId, clinicId],
    enabled: !!patientId && !!clinicId,
    queryFn: async () => {
      if (!clinicId) return { consents: [], templates: [], procedureNames: {}, procedureIds: [], clinicId: null };
      // 1. Consents that already exist for the patient.
      const consents = await loadClinicConsents(patientId, clinicId, '*, consent_templates(template_name, template_content, procedure_id)');

      // 2. Procedures this patient has booked or had done.
      const [{ data: bookings }, { data: appts }] = await Promise.all([
        supabase.from('procedure_bookings').select('procedure_id, booking_status, clinic_procedures!inner(clinic_id)').eq('patient_id', patientId).eq('clinic_procedures.clinic_id', clinicId),
        supabase.from('appointments').select('id').eq('patient_id', patientId).eq('clinic_id', clinicId).limit(500),
      ]);

      const apptIds = ((appts as any[]) || []).map((a) => a.id);
      let services: any[] = [];
      if (apptIds.length) {
        const { data: svc } = await supabase
          .from('appointment_services')
          .select('procedure_id')
          .in('appointment_id', apptIds);
        services = (svc as any[]) || [];
      }

      const procedureIds = Array.from(
        new Set(
          [...((bookings as any[]) || []).map((b) => b.procedure_id), ...services.map((s) => s.procedure_id)].filter(
            Boolean,
          ),
        ),
      ) as string[];

      // 4. Templates expected for this patient: the procedure-specific ones for
      //    their procedures, plus the clinic's general consents.
      let templates: any[] = [];
      if (clinicId || procedureIds.length) {
        const filters: string[] = [];
        if (clinicId) filters.push(`clinic_id.eq.${clinicId}`);
        if (procedureIds.length) filters.push(`procedure_id.in.(${procedureIds.join(',')})`);
        const { data: tpl } = await supabase
          .from('consent_templates')
          .select('id, template_name, procedure_id, is_active, clinic_id')
          .eq('is_active', true)
          .eq('clinic_id', clinicId);
        templates = ((tpl as any[]) || []).filter(
          (t) => !t.procedure_id || procedureIds.includes(t.procedure_id),
        );
      }

      // 5. Procedure names for labelling.
      let procedureNames: Record<string, string> = {};
      const tplProcedureIds = Array.from(
        new Set([...templates.map((t) => t.procedure_id), ...procedureIds].filter(Boolean)),
      ) as string[];
      if (tplProcedureIds.length) {
        const { data: procs } = await supabase
          .from('clinic_procedures')
          .select('id, procedure_name')
          .in('id', tplProcedureIds).eq('clinic_id', clinicId);
        procedureNames = Object.fromEntries(
          ((procs as any[]) || []).map((p) => [p.id, p.procedure_name]),
        );
      }

      return { consents: (consents as any[]) || [], templates, procedureNames, procedureIds, clinicId };
    },
  });

  const consents = data?.consents || [];
  const templates = data?.templates || [];
  const procedureNames = data?.procedureNames || {};

  const latestByTemplate = new Map<string, any>();
  consents.forEach((c) => {
    if (c.template_id && !latestByTemplate.has(c.template_id)) latestByTemplate.set(c.template_id, c);
  });

  const rows: ConsentCoverageRow[] = [];

  templates.forEach((t) => {
    const consent = latestByTemplate.get(t.id) || null;
    const status: ConsentRowStatus = consent ? statusFor(consent) : 'missing';
    rows.push({
      key: `tpl:${t.id}`,
      templateId: t.id,
      consentId: consent?.id ?? null,
      name: t.template_name || 'Consent form',
      status,
      procedureName: t.procedure_id ? procedureNames[t.procedure_id] ?? null : null,
      blocksProcedure: !!t.procedure_id && status !== 'signed',
      signedAt: consent?.signature_timestamp ?? null,
      createdAt: consent?.created_at ?? null,
      witnessName: consent?.witness_name ?? null,
      consent,
    });
  });

  // Consents recorded against templates that are no longer expected (older
  // versions, ad-hoc forms) stay visible.
  consents.forEach((c) => {
    if (c.template_id && templates.some((t) => t.id === c.template_id)) return;
    rows.push({
      key: `consent:${c.id}`,
      templateId: c.template_id ?? null,
      consentId: c.id,
      name: c.consent_templates?.template_name || 'Consent form',
      status: statusFor(c),
      procedureName: null,
      blocksProcedure: false,
      signedAt: c.signature_timestamp ?? null,
      createdAt: c.created_at ?? null,
      witnessName: c.witness_name ?? null,
      consent: c,
    });
  });

  const order: Record<ConsentRowStatus, number> = {
    missing: 0,
    pending: 1,
    expired: 2,
    withdrawn: 3,
    signed: 4,
  };
  rows.sort((a, b) => order[a.status] - order[b.status] || a.name.localeCompare(b.name));

  return {
    rows,
    signedCount: rows.filter((r) => r.status === 'signed').length,
    pendingCount: rows.filter((r) => r.status === 'pending').length,
    missingCount: rows.filter((r) => r.status === 'missing').length,
    isLoading,
    uncoveredProcedures: (data?.procedureIds || [])
      .filter((id) => !templates.some((t) => t.procedure_id === id))
      .map((id) => ({ id, name: procedureNames[id] || 'Procedure' })),
    clinicId: data?.clinicId ?? null,
  };
};
