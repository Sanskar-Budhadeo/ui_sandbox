import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface ConsentTemplateSection {
  id: string;
  title: string;
  content: string;
  requiresAcknowledgment: boolean;
}

export interface ConsentTemplate {
  id: string;
  clinic_id: string | null;
  doctor_id: string;
  procedure_id: string | null;
  template_name: string;
  template_description: string | null;
  template_content: { sections: ConsentTemplateSection[] };
  required_fields: string[];
  requires_witness: boolean;
  is_active: boolean;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface CreateConsentTemplateData {
  doctor_id: string;
  clinic_id?: string;
  procedure_id?: string;
  template_name: string;
  template_description?: string;
  template_content: { sections: ConsentTemplateSection[] };
  required_fields?: string[];
  requires_witness?: boolean;
}

export const useConsentTemplates = (doctorId?: string) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const templatesQuery = useQuery({
    queryKey: ['consentTemplates', doctorId],
    queryFn: async () => {
      if (!doctorId) return [];
      
      const { data, error } = await supabase
        .from('consent_templates')
        .select('*')
        .eq('doctor_id', doctorId)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return (data || []).map(item => ({
        ...item,
        template_content: item.template_content as unknown as { sections: ConsentTemplateSection[] },
        required_fields: item.required_fields as unknown as string[],
      })) as ConsentTemplate[];
    },
    enabled: !!doctorId,
  });

  const createMutation = useMutation({
    mutationFn: async (data: CreateConsentTemplateData) => {
      const { data: result, error } = await (supabase
        .from('consent_templates') as any)
        .insert({
          doctor_id: data.doctor_id,
          clinic_id: data.clinic_id,
          procedure_id: data.procedure_id,
          template_name: data.template_name,
          template_description: data.template_description,
          template_content: data.template_content,
          required_fields: data.required_fields || [],
          requires_witness: data.requires_witness,
        })
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['consentTemplates'] });
      toast({
        title: "Template Created",
        description: "Consent template has been created successfully.",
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

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...data }: Partial<ConsentTemplate> & { id: string }) => {
      const updateData: Record<string, unknown> = { ...data };
      if (data.template_content) {
        updateData.template_content = data.template_content as unknown as Record<string, unknown>;
      }
      if (data.required_fields) {
        updateData.required_fields = data.required_fields as unknown as Record<string, unknown>;
      }

      const { data: result, error } = await supabase
        .from('consent_templates')
        .update(updateData as any)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['consentTemplates'] });
      toast({
        title: "Template Updated",
        description: "Consent template has been updated successfully.",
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
    templates: templatesQuery.data || [],
    isLoading: templatesQuery.isLoading,
    createTemplate: createMutation.mutate,
    updateTemplate: updateMutation.mutate,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
  };
};
