import React from 'react';
import type { WorkflowStepKey, WorkflowTarget } from '@/lib/visitWorkflow';

export interface StepModalProps {
  open: boolean;
  onClose: () => void;
  patientId: string;
  appointmentId: string;
  /** Invalidate completeness queries so the drawer ticks to "done". */
  onCompleted: () => void;
  /** Mark this step skipped (shown only when the step can be skipped). */
  onSkip?: () => void;
  clinicId?: string | null;
}

export type StepModalComponent = React.ComponentType<StepModalProps>;

/**
 * Build a lazy loader that wraps `RouteFrameStepModal` with a fixed target+label
 * so we can register a popup for any workflow key that doesn't have a bespoke modal.
 */
const routeFrameLoader = (target: WorkflowTarget, label: string) => async () => {
  const mod = await import('@/components/visit-workflow/steps/RouteFrameStepModal');
  const Inner = mod.default;
  const Wrapped: StepModalComponent = (props) =>
    React.createElement(Inner, { ...props, target, label });
  return { default: Wrapped };
};

/**
 * Registry of inline step modals.
 *
 * Bespoke modals exist for vitals / consent / feedback. Every other step
 * (except `scan`, which opens in a new tab) uses `RouteFrameStepModal` to
 * render the exact existing page inside a popup.
 */
const registry: Partial<Record<WorkflowStepKey, () => Promise<{ default: StepModalComponent }>>> = {
  vitals:         () => import('@/components/visit-workflow/steps/VitalsStepModal'),
  feedback:       () => import('@/components/visit-workflow/steps/FeedbackStepModal'),
  consent:        () => import('@/components/visit-workflow/steps/ConsentStepModal'),
  prescription:   () => import('@/components/visit-workflow/steps/PrescriptionStepModal'),
  procedure:      () => import('@/components/visit-workflow/steps/ProcedureStepModal'),
  treatment_plan: () => import('@/components/visit-workflow/steps/TreatmentPlanStepModal'),
  counselling:    () => import('@/components/visit-workflow/steps/CounsellingStepModal'),
  invoice:        () => import('@/components/visit-workflow/steps/InvoiceStepModal'),
  payment:        () => import('@/components/visit-workflow/steps/PaymentStepModal'),
  service:        () => import('@/components/visit-workflow/steps/ServiceStepModal'),
  consumable:     () => import('@/components/visit-workflow/steps/ConsumableStepModal'),
  casesheet:      routeFrameLoader('patient_casesheet',      'Case Sheet'),
  scan:           () => import('@/components/visit-workflow/steps/ScanStepModal'),
};

export function getStepModalLoader(key: WorkflowStepKey) {
  return registry[key] || null;
}

export function hasInlineStepModal(key: WorkflowStepKey): boolean {
  return !!registry[key];
}
