import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface MessageTemplate {
  id: string;
  clinic_id: string;
  template_name: string;
  template_type: 'appointment_reminder' | 'follow_up' | 'survey_request' | 'broadcast' | 'custom';
  channel: 'sms' | 'whatsapp' | 'email' | 'in_app';
  template_content: string;
  subject: string | null;
  variables: string[];
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export const useMessageTemplates = (clinicId: string) => {
  const { toast } = useToast();
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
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
        .from('message_templates')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      setTemplates((data || []).map((t: any) => ({
        ...t,
        variables: t.variables || [],
      })));
    } catch (error) {
      console.error('Error fetching message templates:', error);
    } finally {
      setLoading(false);
    }
  };

  const createTemplate = async (template: Omit<MessageTemplate, 'id' | 'created_at' | 'updated_at'>) => {
    try {
      const { data, error } = await supabase
        .from('message_templates')
        .insert(template)
        .select()
        .single();

      if (error) throw error;

      toast({ title: 'Template created' });
      await fetchTemplates();
      return { success: true, data };
    } catch (error: any) {
      console.error('Error creating template:', error);
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
      return { success: false, error: error.message };
    }
  };

  const updateTemplate = async (id: string, updates: Partial<MessageTemplate>) => {
    try {
      const { error } = await supabase
        .from('message_templates')
        .update(updates)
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
        .from('message_templates')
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

  // Extract variables from template content
  const extractVariables = (content: string): string[] => {
    const matches = content.match(/\{\{(\w+)\}\}/g);
    return matches ? [...new Set(matches.map(m => m.replace(/\{\{|\}\}/g, '')))] : [];
  };

  return {
    templates,
    loading,
    createTemplate,
    updateTemplate,
    deleteTemplate,
    extractVariables,
    refetch: fetchTemplates,
  };
};
