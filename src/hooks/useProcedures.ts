import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export interface ClinicProcedure {
  id: string;
  doctor_id: string;
  procedure_name: string;
  procedure_description: string | null;
  procedure_category: string;
  procedure_type_id: string | null;
  treatment_category_id: string | null;
  duration_minutes: number;
  base_price: number;
  precautions: any[];
  pre_procedure_instructions: any[];
  post_procedure_instructions: any[];
  patient_instructions: string | null;
  pre_procedure_reminder_template: any;
  post_procedure_reminder_template: any;
  daily_care_reminder_template: any;
  session_reminder_template: any;
  requires_scan: boolean | null;
  scan_type: string | null;
  sessions_required: number | null;
  machine_used: string | null;
  before_after_required: boolean | null;
  analysis_type: string | null;
  contraindications: any[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export const useProcedures = (doctorIdParam?: string, clinicId?: string | null) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isGenerating, setIsGenerating] = useState(false);

  // Fetch all procedures
  const { data: procedures, isLoading } = useQuery({
    queryKey: ['clinic-procedures', doctorIdParam, clinicId],
    queryFn: async () => {
      let doctorId = doctorIdParam;
      
      // If no doctorId provided, fall back to authenticated user
      if (!doctorId) {
        const { data: userData } = await supabase.auth.getUser();
        if (!userData.user) throw new Error('Not authenticated');
        doctorId = userData.user.id;
      }

      let query = supabase
        .from('clinic_procedures')
        .select('*, treatment_categories(category_name, parent_id)');
      // Booking uses the clinic catalogue, not the creator's personal catalogue.
      query = clinicId ? query.eq('clinic_id', clinicId) : query.eq('doctor_id', doctorId);
      const { data, error } = await query.order('created_at', { ascending: false });

      if (error) throw error;
      return data as ClinicProcedure[];
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Generate procedure content with AI
  const generateProcedureContent = async (
    procedureName: string,
    procedureCategory: string,
    doctorSpecialization?: string
  ) => {
    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-procedure-content', {
        body: {
          procedure_name: procedureName,
          procedure_category: procedureCategory,
          doctor_specialization: doctorSpecialization
        }
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error || 'Generation failed');

      toast({
        title: 'AI Content Generated',
        description: 'Procedure content has been generated successfully',
      });

      return data.content;
    } catch (error: any) {
      console.error('Error generating procedure content:', error);
      let errorMsg = 'Failed to generate content';
      // Try to extract structured error from edge function response
      if (error?.context?.json) {
        try {
          const body = await error.context.json();
          errorMsg = body?.error || body?.message || errorMsg;
        } catch { /* ignore */ }
      } else if (error instanceof Error) {
        errorMsg = error.message;
      }
      toast({
        title: 'Generation Failed',
        description: errorMsg,
        variant: 'destructive',
      });
      return null;
    } finally {
      setIsGenerating(false);
    }
  };

  // Create procedure mutation
  const createProcedureMutation = useMutation({
    mutationFn: async (procedure: Partial<ClinicProcedure>) => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error('Not authenticated');

      const procedureData = {
        procedure_name: procedure.procedure_name || '',
        procedure_description: procedure.procedure_description || null,
        procedure_category: procedure.procedure_category || 'Other',
        procedure_type_id: procedure.procedure_type_id || null,
        duration_minutes: procedure.duration_minutes || 30,
        precautions: procedure.precautions || [],
        pre_procedure_instructions: procedure.pre_procedure_instructions || [],
        post_procedure_instructions: procedure.post_procedure_instructions || [],
        patient_instructions: procedure.patient_instructions || null,
        sessions_required: procedure.sessions_required || 1,
        machine_used: procedure.machine_used || null,
        before_after_required: procedure.before_after_required || false,
        analysis_type: procedure.analysis_type || null,
        contraindications: procedure.contraindications || [],
        is_active: procedure.is_active !== undefined ? procedure.is_active : true,
        doctor_id: userData.user.id
      };

      const { data, error } = await supabase
        .from('clinic_procedures')
        .insert(procedureData)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clinic-procedures'] });
      toast({
        title: 'Procedure Created',
        description: 'New procedure has been added successfully',
      });
    },
    onError: (error) => {
      toast({
        title: 'Creation Failed',
        description: error instanceof Error ? error.message : 'Failed to create procedure',
        variant: 'destructive',
      });
    }
  });

  // Update procedure mutation
  const updateProcedureMutation = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<ClinicProcedure> & { id: string }) => {
      const { data, error } = await supabase
        .from('clinic_procedures')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clinic-procedures'] });
      toast({
        title: 'Procedure Updated',
        description: 'Procedure has been updated successfully',
      });
    },
    onError: (error) => {
      toast({
        title: 'Update Failed',
        description: error instanceof Error ? error.message : 'Failed to update procedure',
        variant: 'destructive',
      });
    }
  });

  // Delete procedure mutation (soft delete)
  const deleteProcedureMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('clinic_procedures')
        .update({ is_active: false })
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clinic-procedures'] });
      toast({
        title: 'Procedure Deleted',
        description: 'Procedure has been removed successfully',
      });
    },
    onError: (error) => {
      toast({
        title: 'Deletion Failed',
        description: error instanceof Error ? error.message : 'Failed to delete procedure',
        variant: 'destructive',
      });
    }
  });

  return {
    procedures: procedures || [],
    isLoading,
    isGenerating,
    generateProcedureContent,
    createProcedure: createProcedureMutation.mutate,
    updateProcedure: updateProcedureMutation.mutate,
    deleteProcedure: deleteProcedureMutation.mutate,
    isCreating: createProcedureMutation.isPending,
    isUpdating: updateProcedureMutation.isPending,
    isDeleting: deleteProcedureMutation.isPending,
  };
};