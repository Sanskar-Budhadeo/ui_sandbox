import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface ChecklistItem {
  id: string;
  label: string;
  description?: string;
  required: boolean;
  category?: string;
}

export interface ProcedureChecklist {
  id: string;
  clinic_id: string | null;
  doctor_id: string;
  procedure_id: string | null;
  checklist_name: string;
  checklist_description: string | null;
  checklist_items: ChecklistItem[];
  required_roles: string[];
  is_mandatory: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ChecklistCompletion {
  id: string;
  checklist_id: string;
  procedure_session_id: string | null;
  appointment_id: string | null;
  patient_id: string;
  completed_by: string;
  completed_items: { item_id: string; checked: boolean; notes?: string }[];
  notes: string | null;
  all_items_completed: boolean;
  override_reason: string | null;
  completed_at: string;
}

export interface CreateChecklistData {
  doctor_id: string;
  clinic_id?: string;
  procedure_id?: string;
  checklist_name: string;
  checklist_description?: string;
  checklist_items: ChecklistItem[];
  required_roles?: string[];
  is_mandatory?: boolean;
}

export interface CompleteChecklistData {
  checklist_id: string;
  procedure_session_id?: string;
  appointment_id?: string;
  patient_id: string;
  completed_by: string;
  completed_items: { item_id: string; checked: boolean; notes?: string }[];
  notes?: string;
  override_reason?: string;
}

export const useProcedureChecklists = (doctorId?: string, procedureId?: string, clinicId?: string) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const checklistsQuery = useQuery({
    queryKey: ['procedureChecklists', doctorId, procedureId, clinicId],
    queryFn: async () => {
      if (!doctorId) return [];
      
      let query = supabase
        .from('procedure_checklists')
        .select('*')
        .eq('doctor_id', doctorId)
        .eq('is_active', true);

      if (procedureId) {
        query = query.or(`procedure_id.eq.${procedureId},procedure_id.is.null`);
      }
      if (clinicId) query = query.eq('clinic_id', clinicId);

      const { data, error } = await query.order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []).map(item => ({
        ...item,
        checklist_items: item.checklist_items as unknown as ChecklistItem[],
      })) as ProcedureChecklist[];
    },
    enabled: !!doctorId,
  });

  const completionsQuery = useQuery({
    queryKey: ['checklistCompletions', procedureId],
    queryFn: async () => {
      if (!procedureId) return [];
      
      const { data, error } = await supabase
        .from('checklist_completions')
        .select(`
          *,
          checklist:procedure_checklists(checklist_name)
        `)
        .eq('procedure_session_id', procedureId)
        .order('completed_at', { ascending: false });

      if (error) throw error;
      return (data || []).map(item => ({
        ...item,
        completed_items: item.completed_items as unknown as { item_id: string; checked: boolean; notes?: string }[],
      })) as ChecklistCompletion[];
    },
    enabled: !!procedureId,
  });

  const createChecklistMutation = useMutation({
    mutationFn: async (data: CreateChecklistData) => {
      const { data: result, error } = await (supabase
        .from('procedure_checklists') as any)
        .insert({
          doctor_id: data.doctor_id,
          clinic_id: data.clinic_id,
          procedure_id: data.procedure_id,
          checklist_name: data.checklist_name,
          checklist_description: data.checklist_description,
          checklist_items: data.checklist_items,
          required_roles: data.required_roles,
          is_mandatory: data.is_mandatory,
        })
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedureChecklists'] });
      toast({
        title: "Checklist Created",
        description: "Procedure checklist has been created successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const completeChecklistMutation = useMutation({
    mutationFn: async (data: CompleteChecklistData) => {
      const allCompleted = data.completed_items.every(item => item.checked);
      
      const insertData = {
        checklist_id: data.checklist_id,
        procedure_session_id: data.procedure_session_id,
        appointment_id: data.appointment_id,
        patient_id: data.patient_id,
        completed_by: data.completed_by,
        completed_items: data.completed_items,
        notes: data.notes,
        override_reason: data.override_reason,
        all_items_completed: allCompleted,
      };

      const { data: result, error } = await supabase
        .from('checklist_completions')
        .insert(insertData)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['checklistCompletions'] });
      toast({
        title: "Checklist Completed",
        description: "Pre-procedure checklist has been completed.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return {
    checklists: checklistsQuery.data || [],
    completions: completionsQuery.data || [],
    isLoading: checklistsQuery.isLoading,
    createChecklist: createChecklistMutation.mutate,
    completeChecklist: completeChecklistMutation.mutateAsync,
    isCreating: createChecklistMutation.isPending,
    isCompleting: completeChecklistMutation.isPending,
  };
};
