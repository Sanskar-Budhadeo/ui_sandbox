import { patientProfileBase } from '@/lib/patientProfilePath';
import type { CompletenessKey } from '@/components/patient-profile/hooks/useVisitCompleteness';

export type WorkflowStepKey = CompletenessKey;

/** Where the "Do it" button takes the user. */
export type WorkflowTarget =
  | 'dermasheet'
  | 'patient_vitals'
  | 'patient_consent'
  | 'patient_scan'
  | 'patient_prescription'
  | 'patient_procedure'
  | 'patient_treatment_plan'
  | 'patient_invoice'
  | 'patient_payment'
  | 'patient_feedback'
  | 'patient_service'
  | 'patient_consumable'
  | 'patient_casesheet'
  | 'patient_counselling';

export interface WorkflowStep {
  key: WorkflowStepKey;
  label: string;
  mandatory: boolean;
  skippable: boolean;
  order: number;
  target: WorkflowTarget;
  hint?: string;
}

/** Dropdown options exposed in the settings UI. */
/** Staff/therapists open clinical screens inside their own portal (doctor-only paths bounced them to the calendar). */
const clinicalBase = () => (typeof window !== 'undefined' && window.location.pathname.startsWith('/staff') ? '/staff' : '/doctor');

export const TARGET_OPTIONS: { value: WorkflowTarget; label: string; route: (ctx: { patientId: string; appointmentId?: string | null }) => string }[] = [
  { value: 'dermasheet',            label: 'DermaSheet',            route: ({ appointmentId, patientId }) => appointmentId ? `${clinicalBase()}/case-sheet/${patientId}?appointmentId=${appointmentId}` : `${clinicalBase()}/case-sheet/${patientId}` },
  { value: 'patient_vitals',        label: 'Vitals',                route: ({ appointmentId, patientId }) => appointmentId ? `${clinicalBase()}/case-sheet/${patientId}?appointmentId=${appointmentId}&focus=vitals` : `${clinicalBase()}/case-sheet/${patientId}?focus=vitals` },
  { value: 'patient_consent',       label: 'Consent Forms',         route: ({ patientId, appointmentId }) => `${patientProfileBase()}/${patientId}?tab=consents${appointmentId ? `&appointmentId=${appointmentId}` : ''}` },
  { value: 'patient_scan',          label: 'AI Scan',               route: ({ patientId, appointmentId }) => `${clinicalBase()}/scan?patientId=${patientId}${appointmentId ? `&appointmentId=${appointmentId}` : ''}` },
  { value: 'patient_prescription',  label: 'Prescription',          route: ({ appointmentId, patientId }) => appointmentId ? `${clinicalBase()}/case-sheet/${patientId}?appointmentId=${appointmentId}&focus=prescription` : `${patientProfileBase()}/${patientId}?tab=prescriptions` },
  { value: 'patient_procedure',     label: 'Procedure Booking',     route: ({ patientId, appointmentId }) => `/doctor/procedures/book?patientId=${patientId}${appointmentId ? `&appointmentId=${appointmentId}` : ''}` },
  { value: 'patient_treatment_plan',label: 'Treatment Plan',        route: ({ patientId, appointmentId }) => `${patientProfileBase()}/${patientId}?tab=treatmentplans${appointmentId ? `&appointmentId=${appointmentId}` : ''}` },
  { value: 'patient_invoice',       label: 'Invoice / POS',         route: ({ patientId }) => `/doctor/patient/${patientId}/billing?tab=invoices` },
  { value: 'patient_payment',       label: 'Payment',               route: ({ patientId }) => `/doctor/patient/${patientId}/billing?tab=payments` },
  { value: 'patient_feedback',      label: 'Feedback',               route: ({ patientId, appointmentId }) => `${patientProfileBase()}/${patientId}?tab=appointments${appointmentId ? `&appointmentId=${appointmentId}` : ''}` },
  { value: 'patient_service',       label: 'Services',              route: ({ patientId }) => `/doctor/patient/${patientId}/billing?tab=services` },
  { value: 'patient_consumable',    label: 'Consumables',           route: ({ patientId }) => `/doctor/patient/${patientId}/billing?tab=services` },
  { value: 'patient_casesheet',     label: 'Case Sheet',            route: ({ appointmentId, patientId }) => appointmentId ? `${clinicalBase()}/case-sheet/${patientId}?appointmentId=${appointmentId}` : `${clinicalBase()}/case-sheet/${patientId}` },
  { value: 'patient_counselling',   label: 'Counselling',           route: ({ patientId, appointmentId }) => `${patientProfileBase()}/${patientId}?tab=counselling${appointmentId ? `&appointmentId=${appointmentId}` : ''}` },
];

const step = (
  key: WorkflowStepKey,
  label: string,
  target: WorkflowTarget,
  mandatory: boolean,
  order: number,
  skippable = true,
): WorkflowStep => ({ key, label, target, mandatory, skippable, order });

/** Built-in default workflows, used when no clinic/procedure config exists. */
export const BUILT_IN_DEFAULTS: Record<string, WorkflowStep[]> = {
  consultation: [
    step('vitals',         'Record Vitals',          'patient_vitals',        true,  10),
    step('scan',           'AI Scan / Photos',       'patient_scan',          false, 15, true),
    step('casesheet',      'Case Sheet / SOAP',      'patient_casesheet',     true,  20),
    step('prescription',   'Prescription',           'patient_prescription',  true,  30),
    step('service',        'Add Services',           'patient_service',       true,  40),
    step('invoice',        'Generate Invoice',       'patient_invoice',       true,  50),
    step('payment',        'Collect Payment',        'patient_payment',       true,  60),
    step('consent',        'Consent',                'patient_consent',       false, 70, true),
    step('counselling',    'Counselling',            'patient_counselling',   false, 75, true),
    step('feedback',       'Patient Feedback',       'patient_feedback',      false, 80, true),
  ],
  procedure: [
    step('vitals',         'Record Vitals',          'patient_vitals',        false, 10, true),
    step('consent',        'Procedure Consent',      'patient_consent',       true,  20),
    step('scan',           'AI Scan / Photos',       'patient_scan',          true,  30),
    step('casesheet',      'Case Sheet / SOAP',      'patient_casesheet',     false, 35, true),
    step('prescription',   'Prescription',           'patient_prescription',  false, 38, true),
    step('service',        'Add Services',           'patient_service',       true,  40),
    step('consumable',     'Log Consumables',        'patient_consumable',    true,  50),
    step('procedure',      'Procedure Booking',      'patient_procedure',     true,  60),
    step('treatment_plan', 'Treatment Plan',         'patient_treatment_plan',true,  70),
    step('counselling',    'Counselling',            'patient_counselling',   false, 75, true),
    step('invoice',        'Generate Invoice',       'patient_invoice',       true,  80),
    step('payment',        'Collect Payment',        'patient_payment',       true,  90),
    step('feedback',       'Patient Feedback',       'patient_feedback',      false, 100, true),
  ],
  follow_up: [
    step('vitals',         'Record Vitals',          'patient_vitals',        true,  10),
    step('scan',           'AI Scan / Photos',       'patient_scan',          false, 15, true),
    step('casesheet',      'Case Sheet / SOAP',      'patient_casesheet',     true,  20),
    step('prescription',   'Prescription',           'patient_prescription',  false, 30, true),
    step('counselling',    'Counselling',            'patient_counselling',   false, 35, true),
    step('feedback',       'Patient Feedback',       'patient_feedback',      false, 40, true),
  ],
  default: [
    step('vitals',         'Record Vitals',          'patient_vitals',        true,  10),
    step('scan',           'AI Scan / Photos',       'patient_scan',          false, 15, true),
    step('casesheet',      'Case Sheet',             'patient_casesheet',     true,  20),
    step('prescription',   'Prescription',           'patient_prescription',  false, 25, true),
    step('service',        'Add Services',           'patient_service',       true,  30),
    step('invoice',        'Generate Invoice',       'patient_invoice',       true,  40),
    step('payment',        'Collect Payment',        'patient_payment',       true,  50),
    step('feedback',       'Feedback',               'patient_feedback',      false, 60, true),
  ],
};

/** Map an appointment_type string onto one of the default buckets. */
export function bucketForAppointmentType(t: string | null | undefined): keyof typeof BUILT_IN_DEFAULTS {
  if (!t) return 'default';
  const lc = t.toLowerCase();
  if (lc.includes('consult')) return 'consultation';
  if (lc.includes('follow')) return 'follow_up';
  if (lc.includes('procedure') || lc.includes('peel') || lc.includes('facial') || lc.includes('treatment') || lc.includes('walk_in')) return 'procedure';
  return 'default';
}

export function targetRoute(target: WorkflowTarget, ctx: { patientId: string; appointmentId?: string | null }): string {
  return TARGET_OPTIONS.find(o => o.value === target)?.route(ctx) || `${patientProfileBase()}/${ctx.patientId}`;
}

export function sortSteps(steps: WorkflowStep[]): WorkflowStep[] {
  return [...steps].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}
