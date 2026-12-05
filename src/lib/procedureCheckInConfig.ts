import { supabase } from "@/integrations/supabase/client";

export type CheckInStepKey = "safety" | "contraindications" | "verify" | "vitals" | "otp" | "therapist" | "room" | "payment" | "consent" | "scan" | "signoff" | "aftercare_rx";

export interface ProcedureCheckInConfig {
  steps: Record<CheckInStepKey, boolean>;
  block_without_consent: boolean;
  /** When true, staff can skip the vitals step instead of being forced to record it. */
  vitals_optional?: boolean;
}

export const CHECKIN_STEP_LABELS: Record<CheckInStepKey, { label: string; hint: string }> = {
  safety: { label: "Safety check", hint: "Precautions and T&C explained" },
  contraindications: { label: "Contraindication & allergy re-check", hint: "Sun exposure, retinoids, pregnancy, allergies" },
  verify: { label: "Verify session", hint: "Confirm patient and session details" },
  vitals: { label: "Pre-procedure vitals", hint: "BP, pulse, temperature, SpO2, weight" },
  otp: { label: "OTP verification", hint: "Code via Firebase, birth year as exception" },
  therapist: { label: "Therapist", hint: "Confirm or change the booked therapist" },
  room: { label: "Room", hint: "Confirm or change the booked room" },
  payment: { label: "Payment check", hint: "Extra services or overdue installments must be settled" },
  consent: { label: "Patient consent", hint: "Sign on screen or by QR code" },
  scan: { label: "Scan", hint: "Face or hair scan after consent" },
  signoff: { label: "Therapist sign-off", hint: "Signature and Complete procedure" },
  aftercare_rx: { label: "Post-procedure Rx", hint: "Prescription with aftercare on Finish Procedure" },
};

export const DEFAULT_CHECKIN_CONFIG: ProcedureCheckInConfig = {
  steps: {
    safety: true, contraindications: true, verify: true, vitals: true, otp: true, therapist: true, room: true,
    payment: true, consent: true, scan: true, signoff: true, aftercare_rx: true,
  },
  block_without_consent: false,
  vitals_optional: false,
};

export const CHECKIN_ROW_TYPE = "procedure_checkin";

export function resolveCheckInConfig(base: ProcedureCheckInConfig, override?: Partial<ProcedureCheckInConfig> | null): ProcedureCheckInConfig {
  const cfg = { ...base, ...override, steps: { ...base.steps, ...override?.steps } };
  if (!cfg.steps.consent) cfg.block_without_consent = false;
  return cfg;
}

export function checkInPageEnabled(cfg: ProcedureCheckInConfig, page: number) {
  if (page === 1) return cfg.steps.safety || cfg.steps.contraindications;
  if (page === 2) return cfg.steps.verify || cfg.steps.vitals;
  const keys: Record<number, CheckInStepKey> = { 3: 'otp', 4: 'therapist', 5: 'room', 7: 'consent', 8: 'scan', 9: 'signoff' };
  const key = keys[page];
  return key ? cfg.steps[key] : page === 6 || page === 10;
}

export async function loadCheckInConfig(clinicId: string | null | undefined, procedureId?: string): Promise<ProcedureCheckInConfig> {
  if (!clinicId) return DEFAULT_CHECKIN_CONFIG;
  const { data, error } = await (supabase as any)
    .from("clinic_visit_workflow_defaults")
    .select("steps")
    .eq("clinic_id", clinicId)
    .eq("appointment_type", CHECKIN_ROW_TYPE)
    .maybeSingle();
  if (error) throw error;
  const s = data?.steps || {};
  const base = {
    steps: { ...DEFAULT_CHECKIN_CONFIG.steps, ...(s.steps || {}) },
    block_without_consent: !!s.block_without_consent,
    vitals_optional: !!s.vitals_optional,
  };
  if (!procedureId) return base;
  const { data: procedure, error: procedureError } = await supabase.from('clinic_procedures')
    .select('checkin_steps_override').eq('clinic_id', clinicId).eq('id', procedureId).single();
  if (procedureError) throw procedureError;
  return resolveCheckInConfig(base, procedure.checkin_steps_override as unknown as Partial<ProcedureCheckInConfig> | null);
}

export async function saveCheckInConfig(clinicId: string, cfg: ProcedureCheckInConfig) {
  const { error } = await (supabase as any)
    .from("clinic_visit_workflow_defaults")
    .upsert({ clinic_id: clinicId, appointment_type: CHECKIN_ROW_TYPE, steps: cfg }, { onConflict: "clinic_id,appointment_type" });
  if (error) throw error;
}
