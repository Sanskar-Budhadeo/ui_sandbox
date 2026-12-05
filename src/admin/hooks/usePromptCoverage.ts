import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export type CoverageStatus =
  | 'ok'
  | 'missing'
  | 'inactive'
  | 'empty'
  | 'missing_schema'
  | 'missing_template';

export type CoverageRow = {
  portal: string;
  report_type: string;
  prompt_key: string;
  category: string;
  prompt_category: string | null;
  edge_function: string;
  requires_schema: boolean;
  requires_user_template: boolean;
  status: CoverageStatus;
  version: number | null;
  /** true when the key is expected by a dynamic family but has no registry row */
  unregistered?: boolean;
};

/** Master data types the admin UI can request from ai-generate-master-data. */
const MASTER_DATA_TYPES = [
  'appointment_template', 'assessment_type', 'automated_reminder', 'brand', 'broadcast_message',
  'commission_rule', 'consent_template', 'department', 'device', 'equipment_calibration',
  'equipment_maintenance', 'insurance_provider', 'intake_form_template', 'inventory_item', 'lab',
  'lab_test', 'medicine', 'membership_program', 'message_template', 'post_care_protocol',
  'practitioner', 'prescription_template', 'pricing_tier', 'procedure', 'procedure_type',
  'product', 'promo_code', 'resource', 'service_area', 'storage_location', 'treatment_category',
  'vendor',
];

async function fetchCoverage(): Promise<CoverageRow[]> {
  const [coverage, assessmentTypes, prompts] = await Promise.all([
    (supabase.rpc as any)('get_prompt_coverage'),
    supabase
      .from('digital_twin_assessment_types')
      .select('type_key, kind, is_active')
      .eq('is_active', true),
    supabase.from('ai_prompts').select('prompt_key, is_active'),
  ]);

  if (coverage.error) throw coverage.error;

  const rows = ((coverage.data ?? []) as CoverageRow[]).slice();
  const known = new Set(rows.map((r) => r.prompt_key));
  const activePrompts = new Set(
    ((prompts.data ?? []) as { prompt_key: string; is_active: boolean | null }[])
      .filter((p) => p.is_active)
      .map((p) => p.prompt_key),
  );

  // Dynamic families: derive expected keys from their source of truth so new
  // types are audited automatically even before a registry row is added.
  const expected: { key: string; portal: string; reportType: string; fn: string }[] = [
    ...((assessmentTypes.data ?? []) as { type_key: string; kind: string | null }[])
      .filter((t) => (t.kind ?? 'assessment') === 'assessment')
      .map((t) => ({
        key: `aesthetics_${t.type_key}`,
        portal: 'doctor',
        reportType: 'aesthetics',
        fn: 'analyze-aesthetics',
      })),
    ...MASTER_DATA_TYPES.map((t) => ({
      key: `master_data_${t}`,
      portal: 'clinic',
      reportType: 'master_data',
      fn: 'ai-generate-master-data',
    })),
  ];

  for (const e of expected) {
    if (known.has(e.key)) continue;
    rows.push({
      portal: e.portal,
      report_type: e.reportType,
      prompt_key: e.key,
      category: 'general',
      prompt_category: null,
      edge_function: e.fn,
      requires_schema: false,
      requires_user_template: false,
      status: activePrompts.has(e.key) ? 'ok' : 'missing',
      version: null,
      unregistered: true,
    });
  }

  return rows;
}

export function usePromptCoverage() {
  return useQuery({
    queryKey: ['prompt-coverage'],
    queryFn: fetchCoverage,
    staleTime: 60_000,
  });
}
