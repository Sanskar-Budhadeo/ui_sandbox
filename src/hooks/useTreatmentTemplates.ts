import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface TreatmentTemplate {
  id: string;
  doctor_id: string | null;
  clinic_id?: string | null;
  branch_id?: string | null;
  procedure_type_id: string;
  template_name: string;
  template_description?: string;
  default_sessions: number;
  default_frequency: string;
  default_duration_minutes?: number;
  pre_procedure_instructions?: any[];
  post_procedure_instructions?: any[];
  patient_care_guidelines?: string;
  reminder_schedule?: any[];
  is_active: boolean;
  is_default: boolean;
  usage_count: number;
  created_at: string;
  updated_at: string;
}

interface UseTreatmentTemplatesOptions {
  clinicId?: string;
  branchId?: string | null;
}

export const useTreatmentTemplates = (doctorId?: string, options?: UseTreatmentTemplatesOptions) => {
  const queryClient = useQueryClient();
  const clinicId = options?.clinicId;
  const branchId = options?.branchId;

  const { data: templates, isLoading } = useQuery({
    queryKey: ['treatment-templates', doctorId, clinicId, branchId],
    queryFn: async () => {
      if (!doctorId && !clinicId) return [];

      let query = supabase
        .from('treatment_protocol_templates')
        .select('*')
        .eq('is_active', true)
        .order('usage_count', { ascending: false });

      if (clinicId) {
        // Clinic admin view: show clinic-level + branch-level records
        query = query.eq('clinic_id', clinicId).is('doctor_id', null);
        if (branchId) {
          query = query.or(`branch_id.eq.${branchId},branch_id.is.null`);
        }
      } else if (doctorId) {
        // Doctor view: show own + inherited clinic/branch records
        query = query.or(`doctor_id.eq.${doctorId},doctor_id.is.null`);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as TreatmentTemplate[];
    },
    enabled: !!doctorId || !!clinicId,
  });

  const createTemplate = useMutation({
    mutationFn: async (template: Omit<TreatmentTemplate, 'id' | 'created_at' | 'updated_at' | 'usage_count'>) => {
      const { data, error } = await supabase
        .from('treatment_protocol_templates')
        .insert([template])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['treatment-templates'] });
      toast.success('Template created successfully');
    },
    onError: (error) => {
      console.error('Error creating template:', error);
      toast.error('Failed to create template');
    },
  });

  const updateTemplate = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<TreatmentTemplate> & { id: string }) => {
      const { data, error } = await supabase
        .from('treatment_protocol_templates')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['treatment-templates'] });
      toast.success('Template updated successfully');
    },
    onError: (error) => {
      console.error('Error updating template:', error);
      toast.error('Failed to update template');
    },
  });

  const deleteTemplate = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('treatment_protocol_templates')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['treatment-templates'] });
      toast.success('Template deleted successfully');
    },
    onError: (error) => {
      console.error('Error deleting template:', error);
      toast.error('Failed to delete template');
    },
  });

  const incrementUsageCount = useMutation({
    mutationFn: async (id: string) => {
      const { data: template } = await supabase
        .from('treatment_protocol_templates')
        .select('usage_count')
        .eq('id', id)
        .single();

      if (template) {
        const { error } = await supabase
          .from('treatment_protocol_templates')
          .update({ usage_count: template.usage_count + 1 })
          .eq('id', id);
        
        if (error) throw error;
      }
    },
  });

  const promoteTemplate = useMutation({
    mutationFn: async ({ templateId, targetLevel, branchId: targetBranchId, clinicId: targetClinicId }: {
      templateId: string;
      targetLevel: 'branch' | 'clinic';
      branchId?: string;
      clinicId?: string;
    }) => {
      const template = templates?.find(t => t.id === templateId);
      if (!template) throw new Error('Template not found');

      const { id, created_at, updated_at, usage_count, ...rest } = template;
      const promoted = {
        ...rest,
        doctor_id: null,
        branch_id: targetLevel === 'branch' ? (targetBranchId || null) : null,
        clinic_id: targetClinicId || rest.clinic_id,
        usage_count: 0,
      };

      const { data, error } = await supabase
        .from('treatment_protocol_templates')
        .insert([promoted])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['treatment-templates'] });
      toast.success('Template promoted successfully');
    },
    onError: () => toast.error('Failed to promote template'),
  });

  const cloneTemplate = useMutation({
    mutationFn: async ({ templateId, doctorId: targetDoctorId }: { templateId: string; doctorId: string }) => {
      const template = templates?.find(t => t.id === templateId);
      if (!template) throw new Error('Template not found');

      const { id, created_at, updated_at, usage_count, ...rest } = template;
      const cloned = {
        ...rest,
        doctor_id: targetDoctorId,
        branch_id: null,
        usage_count: 0,
      };

      const { data, error } = await supabase
        .from('treatment_protocol_templates')
        .insert([cloned])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['treatment-templates'] });
      toast.success('Template cloned to your personal templates');
    },
    onError: () => toast.error('Failed to clone template'),
  });

  return {
    templates,
    isLoading,
    createTemplate,
    updateTemplate,
    deleteTemplate,
    incrementUsageCount,
    promoteTemplate,
    cloneTemplate,
  };
};
