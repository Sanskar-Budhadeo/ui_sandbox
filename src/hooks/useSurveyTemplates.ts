import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface SurveyQuestion {
  id: string;
  type: 'rating' | 'nps' | 'text' | 'multiple_choice';
  question: string;
  required: boolean;
  options?: string[]; // For multiple choice
  min?: number; // For rating/nps
  max?: number;
}

export interface SurveyTemplate {
  id: string;
  clinic_id: string;
  template_name: string;
  description: string | null;
  questions: SurveyQuestion[];
  trigger_type: 'post_appointment' | 'post_procedure' | 'manual' | 'scheduled' | null;
  delay_hours: number;
  reward_points: number;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export const useSurveyTemplates = (clinicId: string) => {
  const { toast } = useToast();
  const [templates, setTemplates] = useState<SurveyTemplate[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (clinicId) {
      fetchTemplates();
    }
  }, [clinicId]);

  const fetchTemplates = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('survey_templates')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      setTemplates((data || []).map((t: any) => ({
        ...t,
        questions: t.questions || [],
      })));
    } catch (error) {
      console.error('Error fetching survey templates:', error);
    } finally {
      setLoading(false);
    }
  };

  const createTemplate = async (template: Omit<SurveyTemplate, 'id' | 'created_at' | 'updated_at'>) => {
    try {
      const { data, error } = await supabase
        .from('survey_templates')
        .insert({
          ...template,
          questions: template.questions as any,
        })
        .select()
        .single();

      if (error) throw error;

      toast({ title: 'Survey template created' });
      await fetchTemplates();
      return { success: true, data };
    } catch (error: any) {
      console.error('Error creating template:', error);
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
      return { success: false, error: error.message };
    }
  };

  const updateTemplate = async (id: string, updates: Partial<SurveyTemplate>) => {
    try {
      const updateData: any = { ...updates };
      if (updates.questions) {
        updateData.questions = updates.questions as any;
      }
      
      const { error } = await supabase
        .from('survey_templates')
        .update(updateData)
        .eq('id', id);

      if (error) throw error;

      toast({ title: 'Template updated' });
      await fetchTemplates();
      return { success: true };
    } catch (error: any) {
      console.error('Error updating template:', error);
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
      return { success: false, error: error.message };
    }
  };

  const deleteTemplate = async (id: string) => {
    try {
      const { error } = await supabase
        .from('survey_templates')
        .delete()
        .eq('id', id);

      if (error) throw error;

      toast({ title: 'Template deleted' });
      await fetchTemplates();
      return { success: true };
    } catch (error: any) {
      console.error('Error deleting template:', error);
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
      return { success: false, error: error.message };
    }
  };

  return {
    templates,
    loading,
    createTemplate,
    updateTemplate,
    deleteTemplate,
    refetch: fetchTemplates,
  };
};
