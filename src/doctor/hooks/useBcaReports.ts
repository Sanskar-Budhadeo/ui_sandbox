import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface BcaMetrics {
  weight_kg?: number | null;
  height_cm?: number | null;
  bmi?: number | null;
  body_fat_pct?: number | null;
  body_fat_mass_kg?: number | null;
  muscle_mass_kg?: number | null;
  skeletal_muscle_kg?: number | null;
  body_water_pct?: number | null;
  body_water_kg?: number | null;
  visceral_fat_level?: number | null;
  bone_mass_kg?: number | null;
  protein_kg?: number | null;
  minerals_kg?: number | null;
  bmr_kcal?: number | null;
  metabolic_age?: number | null;
  waist_hip_ratio?: number | null;
  obesity_degree_pct?: number | null;
}

export interface BcaReportRow {
  id: string;
  patient_id: string;
  doctor_id: string | null;
  clinic_id: string | null;
  case_sheet_id: string | null;
  session_id: string | null;
  document_id: string | null;
  source_file_url: string;
  source_file_type: 'image' | 'pdf';
  measurement_date: string | null;
  machine_brand: string | null;
  patient_name_on_report: string | null;
  metrics: BcaMetrics;
  raw_text: string | null;
  notes: string | null;
  extracted_at: string | null;
  extraction_status: 'pending' | 'processing' | 'completed' | 'failed' | 'manual';
  extraction_error: string | null;
  synced_to_vitals: boolean;
  created_at: string;
  updated_at: string;
}

export const bcaQueryKeys = {
  byPatient: (patientId: string) => ['bca_reports', 'patient', patientId] as const,
  byCaseSheet: (caseSheetId: string) => ['bca_reports', 'case_sheet', caseSheetId] as const,
};

export function useBcaReportsByPatient(patientId?: string | null) {
  return useQuery({
    queryKey: bcaQueryKeys.byPatient(patientId || ''),
    enabled: !!patientId,
    queryFn: async (): Promise<BcaReportRow[]> => {
      const { data, error } = await supabase
        .from('bca_reports' as any)
        .select('*')
        .eq('patient_id', patientId!)
        .order('measurement_date', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as unknown as BcaReportRow[];
    },
  });
}

export function useBcaReportsByCaseSheet(caseSheetId?: string | null) {
  return useQuery({
    queryKey: bcaQueryKeys.byCaseSheet(caseSheetId || ''),
    enabled: !!caseSheetId,
    queryFn: async (): Promise<BcaReportRow[]> => {
      const { data, error } = await supabase
        .from('bca_reports' as any)
        .select('*')
        .eq('case_sheet_id', caseSheetId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as unknown as BcaReportRow[];
    },
  });
}

export function useUpdateBcaReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<BcaReportRow> }) => {
      const { data, error } = await supabase
        .from('bca_reports' as any)
        .update(patch as any)
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw error;
      return data as unknown as BcaReportRow;
    },
    onSuccess: (row) => {
      qc.invalidateQueries({ queryKey: bcaQueryKeys.byPatient(row.patient_id) });
      if (row.case_sheet_id) qc.invalidateQueries({ queryKey: bcaQueryKeys.byCaseSheet(row.case_sheet_id) });
    },
  });
}

export function useDeleteBcaReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patient_id, case_sheet_id }: { id: string; patient_id: string; case_sheet_id?: string | null }) => {
      const { error } = await supabase.from('bca_reports' as any).delete().eq('id', id);
      if (error) throw error;
      return { patient_id, case_sheet_id };
    },
    onSuccess: ({ patient_id, case_sheet_id }) => {
      qc.invalidateQueries({ queryKey: bcaQueryKeys.byPatient(patient_id) });
      if (case_sheet_id) qc.invalidateQueries({ queryKey: bcaQueryKeys.byCaseSheet(case_sheet_id) });
    },
  });
}
