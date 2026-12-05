import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface ProcedureDocTemplate {
  id: string;
  clinic_id: string | null;
  doctor_id: string | null;
  procedure_id: string | null;
  procedure_category: string | null;
  template_name: string;
  checklist_items: { label: string; required: boolean; type?: string }[];
  parameter_definitions: { name: string; type: string; unit?: string; options?: string[]; default?: string }[];
  findings_template: string;
  technique_template: string;
  aftercare_template: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export const useProcedureDocTemplates = (procedureId?: string, procedureCategory?: string, clinicId?: string) => {
  return useQuery({
    queryKey: ['procedureDocTemplates', procedureId, procedureCategory, clinicId],
    queryFn: async () => {
      // Try to find a template for the specific procedure first, then fallback to category
      let templates: ProcedureDocTemplate[] = [];

      if (procedureId) {
        const { data } = await supabase
          .from('procedure_documentation_templates')
          .select('*')
          .eq('procedure_id', procedureId)
          .eq('is_active', true)
          .limit(1);
        if (data?.length) {
          templates = data.map(d => ({
            ...d,
            checklist_items: (d.checklist_items || []) as any,
            parameter_definitions: (d.parameter_definitions || []) as any,
          })) as ProcedureDocTemplate[];
        }
      }

      if (!templates.length && procedureCategory) {
        const { data } = await supabase
          .from('procedure_documentation_templates')
          .select('*')
          .eq('procedure_category', procedureCategory)
          .eq('is_active', true)
          .limit(1);
        if (data?.length) {
          templates = data.map(d => ({
            ...d,
            checklist_items: (d.checklist_items || []) as any,
            parameter_definitions: (d.parameter_definitions || []) as any,
          })) as ProcedureDocTemplate[];
        }
      }

      return templates[0] || null;
    },
    enabled: !!(procedureId || procedureCategory),
  });
};
