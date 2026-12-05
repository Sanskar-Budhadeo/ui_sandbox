import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Json } from '@/integrations/supabase/types';

export interface ProtocolMedication {
  drug_id: string;
  drug_name: string;
  dosage: string;
  frequency: string;
  duration: string;
  route: string;
  notes?: string;
}

export interface ProtocolProcedure {
  procedure_id: string;
  procedure_name: string;
  frequency?: string;
  notes?: string;
}

export interface TreatmentProtocol {
  id: string;
  protocol_name: string;
  icd_code_id: string | null;
  severity_level: 'mild' | 'moderate' | 'severe' | 'any';
  age_group: 'pediatric' | 'adult' | 'geriatric' | 'any';
  treatment_line: number;
  medications: ProtocolMedication[];
  procedures: ProtocolProcedure[];
  monitoring_notes: string | null;
  contraindications: string[] | null;
  clinical_references: string[] | null;
  is_system_protocol: boolean;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  icd_codes?: {
    id: string;
    icd_code: string;
    description: string;
    category: string | null;
  } | null;
}

export interface TreatmentProtocolInput {
  protocol_name: string;
  icd_code_id?: string | null;
  severity_level?: 'mild' | 'moderate' | 'severe' | 'any';
  age_group?: 'pediatric' | 'adult' | 'geriatric' | 'any';
  treatment_line?: number;
  medications?: ProtocolMedication[];
  procedures?: ProtocolProcedure[];
  monitoring_notes?: string;
  contraindications?: string[];
  clinical_references?: string[];
  is_system_protocol?: boolean;
  is_active?: boolean;
}

export function useTreatmentProtocols() {
  const queryClient = useQueryClient();

  const { data: protocols = [], isLoading, error } = useQuery({
    queryKey: ['treatment-protocols'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('diagnosis_treatment_protocols')
        .select(`
          *,
          icd_codes:icd_code_id (
            id,
            icd_code,
            description,
            category
          )
        `)
        .order('protocol_name');

      if (error) throw error;
      
      return (data || []).map(item => ({
        ...item,
        severity_level: item.severity_level as TreatmentProtocol['severity_level'],
        age_group: item.age_group as TreatmentProtocol['age_group'],
        medications: (Array.isArray(item.medications) ? item.medications : []) as unknown as ProtocolMedication[],
        procedures: (Array.isArray(item.procedures) ? item.procedures : []) as unknown as ProtocolProcedure[],
      })) as TreatmentProtocol[];
    },
  });

  const createProtocol = useMutation({
    mutationFn: async (input: TreatmentProtocolInput) => {
      const { data: { user } } = await supabase.auth.getUser();
      
      const { error } = await supabase
        .from('diagnosis_treatment_protocols')
        .insert({
          protocol_name: input.protocol_name,
          icd_code_id: input.icd_code_id,
          severity_level: input.severity_level,
          age_group: input.age_group,
          treatment_line: input.treatment_line,
          medications: input.medications as unknown as Json[],
          procedures: input.procedures as unknown as Json[],
          monitoring_notes: input.monitoring_notes,
          contraindications: input.contraindications,
          clinical_references: input.clinical_references,
          is_system_protocol: input.is_system_protocol,
          is_active: input.is_active,
          created_by: user?.id,
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['treatment-protocols'] });
      toast.success('Treatment protocol created');
    },
    onError: (error) => {
      toast.error(`Failed to create protocol: ${error.message}`);
    },
  });

  const updateProtocol = useMutation({
    mutationFn: async ({ id, ...input }: TreatmentProtocolInput & { id: string }) => {
      const { error } = await supabase
        .from('diagnosis_treatment_protocols')
        .update({
          protocol_name: input.protocol_name,
          icd_code_id: input.icd_code_id,
          severity_level: input.severity_level,
          age_group: input.age_group,
          treatment_line: input.treatment_line,
          medications: input.medications as unknown as Json[],
          procedures: input.procedures as unknown as Json[],
          monitoring_notes: input.monitoring_notes,
          contraindications: input.contraindications,
          clinical_references: input.clinical_references,
          is_system_protocol: input.is_system_protocol,
          is_active: input.is_active,
        })
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['treatment-protocols'] });
      toast.success('Treatment protocol updated');
    },
    onError: (error) => {
      toast.error(`Failed to update protocol: ${error.message}`);
    },
  });

  const deleteProtocol = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('diagnosis_treatment_protocols')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['treatment-protocols'] });
      toast.success('Treatment protocol deleted');
    },
    onError: (error) => {
      toast.error(`Failed to delete protocol: ${error.message}`);
    },
  });

  return {
    protocols,
    isLoading,
    error,
    createProtocol,
    updateProtocol,
    deleteProtocol,
  };
}

// Hook to fetch protocols by ICD code for doctor use
export function useProtocolsByDiagnosis(icdCodeId: string | null) {
  return useQuery({
    queryKey: ['protocols-by-diagnosis', icdCodeId],
    queryFn: async () => {
      if (!icdCodeId) return [];
      
      const { data, error } = await supabase
        .from('diagnosis_treatment_protocols')
        .select('*')
        .eq('icd_code_id', icdCodeId)
        .eq('is_active', true)
        .order('treatment_line');

      if (error) throw error;
      
      return (data || []).map(item => ({
        ...item,
        severity_level: item.severity_level as TreatmentProtocol['severity_level'],
        age_group: item.age_group as TreatmentProtocol['age_group'],
        medications: (Array.isArray(item.medications) ? item.medications : []) as unknown as ProtocolMedication[],
        procedures: (Array.isArray(item.procedures) ? item.procedures : []) as unknown as ProtocolProcedure[],
      })) as TreatmentProtocol[];
    },
    enabled: !!icdCodeId,
  });
}
