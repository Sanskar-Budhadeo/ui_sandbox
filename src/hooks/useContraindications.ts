import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface Contraindication {
  id: string;
  procedure_type_id: string | null;
  procedure_id: string | null;
  condition_name: string;
  condition_description: string | null;
  severity: 'info' | 'warning' | 'critical' | 'absolute';
  action_required: string | null;
  is_active: boolean;
  created_at: string;
}

export interface ContraindicationCheck {
  id: string;
  patient_id: string;
  procedure_session_id: string | null;
  appointment_id: string | null;
  checked_by: string;
  contraindications_found: { contraindication_id: string; acknowledged: boolean }[];
  patient_conditions: string[];
  override_reason: string | null;
  cleared_to_proceed: boolean;
  checked_at: string;
}

export interface CreateContraindicationData {
  procedure_id?: string;
  procedure_type_id?: string;
  condition_name: string;
  condition_description?: string;
  severity: 'info' | 'warning' | 'critical' | 'absolute';
  action_required?: string;
}

export interface PerformCheckData {
  patient_id: string;
  procedure_session_id?: string;
  appointment_id?: string;
  checked_by: string;
  patient_conditions: string[];
  contraindications_found: { contraindication_id: string; acknowledged: boolean }[];
  override_reason?: string;
  cleared_to_proceed: boolean;
}

export const useContraindications = (procedureId?: string, procedureTypeId?: string) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const contraindicationsQuery = useQuery({
    queryKey: ['contraindications', procedureId, procedureTypeId],
    queryFn: async () => {
      let query = supabase
        .from('contraindications')
        .select('*')
        .eq('is_active', true);

      if (procedureId) {
        query = query.or(`procedure_id.eq.${procedureId},procedure_id.is.null`);
      }
      if (procedureTypeId) {
        query = query.or(`procedure_type_id.eq.${procedureTypeId},procedure_type_id.is.null`);
      }

      const { data, error } = await query.order('severity', { ascending: false });
      if (error) throw error;
      return data as Contraindication[];
    },
    enabled: !!procedureId || !!procedureTypeId,
  });

  const checkPatientConditions = (
    patientConditions: string[],
    contraindications: Contraindication[]
  ) => {
    const matched: Contraindication[] = [];
    
    for (const contraindication of contraindications) {
      const conditionLower = contraindication.condition_name.toLowerCase();
      const hasMatch = patientConditions.some(pc => 
        pc.toLowerCase().includes(conditionLower) ||
        conditionLower.includes(pc.toLowerCase())
      );
      
      if (hasMatch) {
        matched.push(contraindication);
      }
    }

    return {
      hasAbsolute: matched.some(c => c.severity === 'absolute'),
      hasCritical: matched.some(c => c.severity === 'critical'),
      hasWarning: matched.some(c => c.severity === 'warning'),
      matchedContraindications: matched,
    };
  };

  const performCheckMutation = useMutation({
    mutationFn: async (data: PerformCheckData) => {
      const insertData = {
        patient_id: data.patient_id,
        procedure_session_id: data.procedure_session_id,
        appointment_id: data.appointment_id,
        checked_by: data.checked_by,
        patient_conditions: data.patient_conditions,
        contraindications_found: data.contraindications_found,
        override_reason: data.override_reason,
        cleared_to_proceed: data.cleared_to_proceed,
      };

      const { data: result, error } = await supabase
        .from('patient_contraindication_checks')
        .insert(insertData)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contraindicationChecks'] });
      toast({
        title: "Check Completed",
        description: "Contraindication check has been recorded.",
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

  const createContraindicationMutation = useMutation({
    mutationFn: async (data: CreateContraindicationData) => {
      const { data: result, error } = await supabase
        .from('contraindications')
        .insert(data)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contraindications'] });
      toast({
        title: "Contraindication Added",
        description: "New contraindication has been added to the database.",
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
    contraindications: contraindicationsQuery.data || [],
    isLoading: contraindicationsQuery.isLoading,
    checkPatientConditions,
    performCheck: performCheckMutation.mutateAsync,
    createContraindication: createContraindicationMutation.mutate,
    isPerformingCheck: performCheckMutation.isPending,
  };
};
