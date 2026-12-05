import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { toast } from 'sonner';

export type ResetScope = 'monthly' | 'yearly' | 'daily' | 'never';

export interface PatientIdRule {
  id: string;
  clinic_id: string;
  branch_id: string | null;
  pattern: string;
  reset_scope: ResetScope;
  sequence_length: number;
  start_number: number;
  sequence_per_branch: boolean;
  is_active: boolean;
}

export interface PatientIdRuleInput {
  id?: string;
  branch_id: string | null;
  pattern: string;
  reset_scope: ResetScope;
  sequence_length: number;
  start_number: number;
  sequence_per_branch: boolean;
  is_active: boolean;
}

export const DEFAULT_RULE: Omit<PatientIdRuleInput, 'branch_id'> = {
  pattern: '{YY}{MM}{SEQ:4}',
  reset_scope: 'monthly',
  sequence_length: 4,
  start_number: 1,
  sequence_per_branch: false,
  is_active: true,
};

export const PATTERN_TOKENS: { token: string; description: string }[] = [
  { token: '{YY}', description: '2-digit year (26)' },
  { token: '{YYYY}', description: '4-digit year (2026)' },
  { token: '{MM}', description: 'Month (04)' },
  { token: '{DD}', description: 'Day (17)' },
  { token: '{CLINIC_CODE}', description: 'Clinic code' },
  { token: '{BRANCH_CODE}', description: 'Branch code' },
  { token: '{LANG}', description: 'Patient language code (M/H/E)' },
  { token: '{SEQ:4}', description: 'Running number, 4 digits' },
];

/** Client-side preview of the generated ID (mirrors next_clinic_patient_code). */
export function previewPatientId(
  rule: Pick<PatientIdRuleInput, 'pattern' | 'sequence_length' | 'start_number'>,
  ctx: { clinicCode?: string | null; branchCode?: string | null; languageCode?: string | null; nextNumber?: number },
): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const next = ctx.nextNumber ?? rule.start_number ?? 1;

  let out = rule.pattern || '';
  out = out.replace(/\{YYYY\}/g, String(now.getFullYear()));
  out = out.replace(/\{YY\}/g, String(now.getFullYear()).slice(-2));
  out = out.replace(/\{MM\}/g, pad(now.getMonth() + 1));
  out = out.replace(/\{DD\}/g, pad(now.getDate()));
  out = out.replace(/\{CLINIC_CODE\}/g, ctx.clinicCode || '');
  out = out.replace(/\{BRANCH_CODE\}/g, ctx.branchCode || '');
  out = out.replace(/\{LANG\}/g, (ctx.languageCode || '').slice(0, 1).toUpperCase());

  const seqMatch = out.match(/\{SEQ:(\d+)\}/);
  if (seqMatch) {
    const len = Math.max(parseInt(seqMatch[1], 10) || 1, 1);
    out = out.replace(/\{SEQ:\d+\}/g, String(next).padStart(len, '0'));
  } else if (out.includes('{SEQ}')) {
    out = out.replace(/\{SEQ\}/g, String(next).padStart(Math.max(rule.sequence_length, 1), '0'));
  } else {
    out = out + String(next).padStart(Math.max(rule.sequence_length, 1), '0');
  }
  return out;
}

export function useClinicPatientIdRules() {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const qc = useQueryClient();

  const rulesQuery = useQuery({
    queryKey: ['clinic-patient-id-rules', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('clinic_patient_id_rules' as any)
        .select('*')
        .eq('clinic_id', clinicId)
        .order('branch_id', { nullsFirst: true });
      if (error) throw error;
      return (data || []) as unknown as PatientIdRule[];
    },
  });

  const branchesQuery = useQuery({
    queryKey: ['clinic-branches-for-id-rules', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('id, branch_name, branch_code, is_active')
        .eq('clinic_id', clinicId)
        .order('branch_name');
      if (error) throw error;
      return data || [];
    },
  });

  const countersQuery = useQuery({
    queryKey: ['clinic-patient-id-counters', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('clinic_patient_id_sequences' as any)
        .select('branch_id, scope_key, last_number')
        .eq('clinic_id', clinicId);
      if (error) throw error;
      return (data || []) as unknown as { branch_id: string | null; scope_key: string; last_number: number }[];
    },
  });

  const saveRule = useMutation({
    mutationFn: async (input: PatientIdRuleInput) => {
      if (!clinicId) throw new Error('No clinic context');
      if (input.sequence_per_branch && !input.pattern.includes('{BRANCH_CODE}')) {
        throw new Error('Independent branch numbering requires {BRANCH_CODE} in the pattern');
      }
      const payload = {
        clinic_id: clinicId,
        branch_id: input.branch_id,
        pattern: input.pattern.trim(),
        reset_scope: input.reset_scope,
        sequence_length: input.sequence_length,
        start_number: input.start_number,
        sequence_per_branch: input.sequence_per_branch,
        is_active: input.is_active,
      };
      if (input.id) {
        const { error } = await supabase
          .from('clinic_patient_id_rules' as any)
          .update(payload)
          .eq('id', input.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('clinic_patient_id_rules' as any).insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success('Patient ID rule saved');
      qc.invalidateQueries({ queryKey: ['clinic-patient-id-rules', clinicId] });
    },
    onError: (e: any) => toast.error(e?.message || 'Could not save the rule'),
  });

  const deleteRule = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('clinic_patient_id_rules' as any).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Branch override removed');
      qc.invalidateQueries({ queryKey: ['clinic-patient-id-rules', clinicId] });
    },
    onError: (e: any) => toast.error(e?.message || 'Could not remove the override'),
  });

  const clinicRule = (rulesQuery.data || []).find((r) => !r.branch_id) || null;
  const branchRules = (rulesQuery.data || []).filter((r) => !!r.branch_id);

  return {
    clinic,
    clinicRule,
    branchRules,
    rules: rulesQuery.data || [],
    branches: branchesQuery.data || [],
    counters: countersQuery.data || [],
    isLoading: rulesQuery.isLoading || branchesQuery.isLoading,
    saveRule,
    deleteRule,
  };
}
