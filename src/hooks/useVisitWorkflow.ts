import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  BUILT_IN_DEFAULTS,
  bucketForAppointmentType,
  sortSteps,
  type WorkflowStep,
  type WorkflowStepKey,
} from '@/lib/visitWorkflow';
import { useVisitCompleteness } from '@/components/patient-profile/hooks/useVisitCompleteness';

interface Args {
  appointmentId: string | null | undefined;
  patientId: string;
  appointmentDate?: string | null;
  appointmentType?: string | null;
  clinicId?: string | null;
  /** Optional explicit clinic_procedures.id; otherwise we match by procedure_name. */
  procedureId?: string | null;
  /** Display name of the booked service (e.g. "Botox Treatment"); used to ILIKE-match clinic_procedures.procedure_name when procedureId is absent. */
  procedureName?: string | null;
}

export type StepStatus = 'done' | 'pending' | 'skipped';
export type WorkflowSource = 'procedure' | 'clinic_default' | 'built_in';

export interface ResolvedStep extends WorkflowStep {
  status: StepStatus;
  count: number;
}

export interface VisitWorkflowResult {
  steps: ResolvedStep[];
  missingMandatory: ResolvedStep[];
  canComplete: boolean;
  isLoading: boolean;
  toggleSkip: (key: WorkflowStepKey, skipped: boolean) => void;
  isMutating: boolean;
  source: WorkflowSource;
  bucket: string;
}

/** Legacy per-column skip flags, merged into `skipped_steps` as a fallback for old rows. */
const LEGACY_SKIP_COLUMN: Partial<Record<WorkflowStepKey, string>> = {
  scan: 'scan_skipped',
  prescription: 'rx_skipped',
  casesheet: 'dermasheet_skipped',
};

/**
 * Steps that must always be offered, even when a clinic/procedure-level workflow
 * was saved before they existed. They are merged in with their built-in
 * mandatory/optional flags, so `scan` stays optional and never blocks completion.
 */
const CORE_CLINICAL_STEPS: WorkflowStepKey[] = ['casesheet', 'prescription', 'counselling', 'scan'];

function mergeMissingCoreClinicalSteps(steps: WorkflowStep[], bucket: keyof typeof BUILT_IN_DEFAULTS): WorkflowStep[] {
  const existing = new Set(steps.map(s => s.key));
  const builtIn = BUILT_IN_DEFAULTS[bucket] || BUILT_IN_DEFAULTS.default;
  const missing = builtIn.filter(s => CORE_CLINICAL_STEPS.includes(s.key) && !existing.has(s.key));
  return missing.length ? sortSteps([...steps, ...missing]) : steps;
}

/** Resolve workflow definition: per-procedure override → clinic default for appointment_type → built-in default. */
function useWorkflowDefinition(
  clinicId: string | null | undefined,
  appointmentType: string | null | undefined,
  procedureId: string | null | undefined,
  procedureName: string | null | undefined,
) {
  return useQuery({
    queryKey: [
      'visit-workflow-def',
      clinicId || 'no-clinic',
      appointmentType || 'default',
      procedureId || 'no-proc',
      procedureName || 'no-name',
    ],
    enabled: true,
    queryFn: async (): Promise<{ steps: WorkflowStep[]; source: WorkflowSource; bucket: string }> => {
      const bucket = bucketForAppointmentType(appointmentType);

      if (clinicId) {
        let procRow: any = null;
        if (procedureId) {
          const { data } = await supabase
            .from('clinic_procedures')
            .select('visit_workflow_steps')
            .eq('id', procedureId)
            .maybeSingle();
          procRow = data;
        } else {
          const nameToMatch = procedureName || appointmentType;
          if (nameToMatch) {
            const { data } = await (supabase as any)
              .from('clinic_procedures')
              .select('visit_workflow_steps, procedure_name')
              .eq('clinic_id', clinicId)
              .ilike('procedure_name', nameToMatch)
              .limit(1)
              .maybeSingle();
            procRow = data;
          }
        }
        const procSteps = procRow?.visit_workflow_steps;
        if (Array.isArray(procSteps) && procSteps.length) {
          return { steps: mergeMissingCoreClinicalSteps(procSteps as WorkflowStep[], bucket), source: 'procedure', bucket };
        }
      }

      if (clinicId) {
        const { data } = await (supabase as any)
          .from('clinic_visit_workflow_defaults')
          .select('appointment_type, steps')
          .eq('clinic_id', clinicId)
          .in('appointment_type', [bucket, 'default']);
        const exact = data?.find((r: any) => r.appointment_type === bucket);
        const fallback = data?.find((r: any) => r.appointment_type === 'default');
        const picked = exact?.steps || fallback?.steps;
        if (Array.isArray(picked) && picked.length) {
          return { steps: mergeMissingCoreClinicalSteps(picked as WorkflowStep[], bucket), source: 'clinic_default', bucket };
        }
      }

      return { steps: BUILT_IN_DEFAULTS[bucket] || BUILT_IN_DEFAULTS.default, source: 'built_in', bucket };
    },
  });
}

/** Fetch skip flags for a single appointment (JSONB `skipped_steps` + legacy columns). */
function useSkipFlags(appointmentId: string | null | undefined) {
  return useQuery({
    queryKey: ['visit-skip-flags', appointmentId || 'none'],
    enabled: !!appointmentId,
    queryFn: async (): Promise<Partial<Record<WorkflowStepKey, boolean>>> => {
      const { data } = await (supabase as any)
        .from('appointments')
        .select('skipped_steps, scan_skipped, rx_skipped, dermasheet_skipped')
        .eq('id', appointmentId)
        .maybeSingle();
      if (!data) return {};
      const jsonb = (data.skipped_steps || {}) as Partial<Record<WorkflowStepKey, boolean>>;
      // Merge legacy per-column flags as a fallback for rows not yet migrated.
      return {
        scan: !!jsonb.scan || !!data.scan_skipped,
        prescription: !!jsonb.prescription || !!data.rx_skipped,
        casesheet: !!jsonb.casesheet || !!data.dermasheet_skipped,
        ...jsonb,
      };
    },
  });
}

export function useVisitWorkflow({
  appointmentId, patientId, appointmentDate, appointmentType, clinicId, procedureId, procedureName,
}: Args): VisitWorkflowResult {
  const queryClient = useQueryClient();
  const { data: definition, isLoading: defLoading } = useWorkflowDefinition(clinicId, appointmentType, procedureId, procedureName);

  const apptArr = appointmentId && appointmentDate
    ? [{ id: appointmentId, appointment_date: appointmentDate }]
    : undefined;
  const { data: completeness, isLoading: cLoading } = useVisitCompleteness(patientId, apptArr);
  const { data: skipFlags, isLoading: sLoading } = useSkipFlags(appointmentId);

  const counts = appointmentId ? completeness?.[appointmentId]?.counts : undefined;

  const skipMutation = useMutation({
    mutationFn: async ({ key, skipped }: { key: WorkflowStepKey; skipped: boolean }) => {
      if (!appointmentId) throw new Error('No appointment');

      // Read current JSONB, mutate, write back. Also keep legacy columns in sync
      // for the 3 keys that have dedicated columns so other readers stay consistent.
      const { data: row } = await (supabase as any)
        .from('appointments')
        .select('skipped_steps')
        .eq('id', appointmentId)
        .maybeSingle();
      const next = { ...((row?.skipped_steps as Record<string, boolean>) || {}) };
      if (skipped) next[key] = true;
      else delete next[key];

      const update: Record<string, any> = { skipped_steps: next };
      const legacy = LEGACY_SKIP_COLUMN[key];
      if (legacy) update[legacy] = skipped;

      const { error } = await (supabase as any)
        .from('appointments')
        .update(update)
        .eq('id', appointmentId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['visit-skip-flags', appointmentId] });
    },
  });

  const steps: ResolvedStep[] = sortSteps(definition?.steps || []).map(s => {
    const count = counts?.[s.key] || 0;
    const skipped = !!skipFlags?.[s.key];
    let status: StepStatus = 'pending';
    if (count > 0) status = 'done';
    else if (skipped) status = 'skipped';
    return { ...s, count, status };
  });

  const missingMandatory = steps.filter(s => s.mandatory && s.status === 'pending');
  return {
    steps,
    missingMandatory,
    canComplete: missingMandatory.length === 0,
    isLoading: defLoading || cLoading || sLoading,
    toggleSkip: (key, skipped) => skipMutation.mutate({ key, skipped }),
    isMutating: skipMutation.isPending,
    source: definition?.source || 'built_in',
    bucket: definition?.bucket || 'default',
  };
}
