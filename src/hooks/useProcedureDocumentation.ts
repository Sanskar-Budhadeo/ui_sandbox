import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface ProcedureDocumentation {
  id: string;
  procedure_session_id: string | null;
  case_sheet_id: string | null;
  patient_id: string;
  doctor_id: string;
  procedure_id: string | null;
  consent_id: string | null;
  consent_status: string;
  pre_procedure_checklist: any[];
  pre_procedure_photos: any[];
  skin_prep_notes: string;
  anesthesia_notes: string;
  procedure_findings: string;
  procedure_technique: string;
  procedure_parameters: Record<string, any>;
  during_procedure_photos: any[];
  consumables_used: any[];
  post_procedure_notes: string;
  post_procedure_photos: any[];
  immediate_outcome: string;
  complications: string;
  aftercare_instructions: string;
  start_time: string | null;
  end_time: string | null;
  status: string;
  recorded_by: string | null;
  recorded_by_role: string | null;
  ai_scan_summary: Record<string, any>;
  ai_scan_images: any[];
  created_at: string;
  updated_at: string;
}

export const useProcedureDocumentation = (
  procedureSessionId?: string,
  caseSheetId?: string,
  patientId?: string,
  doctorId?: string
) => {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['procedureDocumentation', procedureSessionId, caseSheetId],
    queryFn: async () => {
      let q = supabase
        .from('procedure_documentation')
        .select('*');

      if (procedureSessionId) {
        q = q.eq('procedure_session_id', procedureSessionId);
      } else if (caseSheetId) {
        q = q.eq('case_sheet_id', caseSheetId);
      } else {
        return null;
      }

      const { data, error } = await q.maybeSingle();
      if (error) throw error;
      return data as ProcedureDocumentation | null;
    },
    enabled: !!(procedureSessionId || caseSheetId),
  });

  const upsertMutation = useMutation({
    mutationFn: async (updates: Partial<ProcedureDocumentation>) => {
      const existing = query.data;

      if (existing?.id) {
        const { data, error } = await supabase
          .from('procedure_documentation')
          .update(updates as any)
          .eq('id', existing.id)
          .select()
          .single();
        if (error) throw error;
        return data;
      } else {
        const payload = {
          patient_id: patientId!,
          doctor_id: doctorId!,
          procedure_session_id: procedureSessionId || null,
          case_sheet_id: caseSheetId || null,
          ...updates,
        };
        const { data, error } = await supabase
          .from('procedure_documentation')
          .insert(payload as any)
          .select()
          .single();
        if (error) throw error;
        return data;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedureDocumentation'] });
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to save procedure documentation');
    },
  });

  return {
    procedureDoc: query.data,
    isLoading: query.isLoading,
    saveProcedureDoc: upsertMutation.mutateAsync,
    isSaving: upsertMutation.isPending,
  };
};
