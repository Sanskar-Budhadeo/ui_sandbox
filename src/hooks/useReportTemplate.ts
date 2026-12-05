import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface StyleConfig {
  colors?: {
    primary?: string;
    secondary?: string;
    accent?: string;
    background?: string;
    text?: string;
    border?: string;
  };
  typography?: {
    headingFont?: string;
    bodyFont?: string;
    baseFontSize?: string;
  };
  layout?: {
    maxWidth?: string;
    padding?: string;
    borderRadius?: string;
  };
  branding?: {
    showLogo?: boolean;
    logoPosition?: 'left' | 'center' | 'right';
    showClinicName?: boolean;
    showDoctorSignature?: boolean;
  };
}

export interface ReportTemplateConfig {
  templateId: string | null;
  templateName: string;
  sectionsConfig: {
    enabled: string[];
    order: string[];
  };
  styleConfig: StyleConfig;
  promptId: string | null;
  isDefault: boolean;
}

type ReportType = 'facial' | 'hair' | 'targeted_skin';

/**
 * Hook to fetch the report template configuration for a specific doctor and report type.
 * Falls back to the default template if no specific assignment exists.
 */
export function useReportTemplate(doctorId: string | undefined, reportType: ReportType) {
  return useQuery({
    queryKey: ['report-template', doctorId, reportType],
    queryFn: async (): Promise<ReportTemplateConfig | null> => {
      if (!doctorId) return null;

      // First, try to get doctor's specific assignment
      const { data: assignment, error: assignmentError } = await supabase
        .from('doctor_template_assignments')
        .select('template_id')
        .eq('doctor_id', doctorId)
        .eq('report_type', reportType)
        .maybeSingle();

      let templateId = assignment?.template_id;

      // If no assignment, get the default template for this report type
      if (!templateId) {
        const { data: defaultTemplate, error: defaultError } = await supabase
          .from('report_templates')
          .select('id')
          .eq('report_type', reportType)
          .eq('is_default', true)
          .eq('is_active', true)
          .maybeSingle();

        templateId = defaultTemplate?.id;
      }

      // If still no template, return null (use hardcoded defaults)
      if (!templateId) {
        return null;
      }

      // Fetch the template details
      const { data: template, error: templateError } = await supabase
        .from('report_templates')
        .select('id, template_name, sections_config, style_config, prompt_id, is_default')
        .eq('id', templateId)
        .single();

      if (templateError || !template) {
        console.error('Error fetching template:', templateError);
        return null;
      }

      // Parse JSON fields safely
      const sectionsConfig = (template.sections_config as any) || { enabled: [], order: [] };
      const styleConfig = (template.style_config as StyleConfig) || {};

      return {
        templateId: template.id,
        templateName: template.template_name,
        sectionsConfig: {
          enabled: sectionsConfig.enabled || [],
          order: sectionsConfig.order || []
        },
        styleConfig,
        promptId: template.prompt_id,
        isDefault: template.is_default
      };
    },
    enabled: !!doctorId,
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });
}

/**
 * Hook to fetch available sections for a report type
 */
export function useReportSections(reportType: ReportType) {
  return useQuery({
    queryKey: ['report-sections', reportType],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('report_template_sections')
        .select('*')
        .eq('report_type', reportType)
        .eq('is_active', true)
        .order('default_order', { ascending: true });

      if (error) {
        console.error('Error fetching sections:', error);
        return [];
      }

      return data;
    },
    staleTime: 10 * 60 * 1000, // Cache for 10 minutes
  });
}

/**
 * Helper to check if a section is enabled in the template
 */
export function isSectionEnabled(
  templateConfig: ReportTemplateConfig | null | undefined,
  sectionKey: string,
  defaultEnabled: boolean = true
): boolean {
  if (!templateConfig) return defaultEnabled;
  
  const { enabled } = templateConfig.sectionsConfig;
  if (enabled.length === 0) return defaultEnabled;
  
  return enabled.includes(sectionKey);
}

/**
 * Helper to get ordered enabled sections
 */
export function getOrderedSections(
  templateConfig: ReportTemplateConfig | null | undefined,
  allSections: string[]
): string[] {
  if (!templateConfig) return allSections;
  
  const { enabled, order } = templateConfig.sectionsConfig;
  
  // If no config, return all sections in original order
  if (enabled.length === 0 && order.length === 0) return allSections;
  
  // Return sections in configured order, filtered by enabled
  return order.filter(key => enabled.includes(key));
}

/**
 * Helper to generate CSS variables from style config
 */
export function getStyleVariables(styleConfig: StyleConfig): React.CSSProperties {
  return {
    '--report-primary': styleConfig.colors?.primary || 'hsl(221.2 83.2% 53.3%)',
    '--report-secondary': styleConfig.colors?.secondary || 'hsl(210 40% 96.1%)',
    '--report-accent': styleConfig.colors?.accent || 'hsl(142.1 76.2% 36.3%)',
    '--report-background': styleConfig.colors?.background || 'hsl(0 0% 100%)',
    '--report-text': styleConfig.colors?.text || 'hsl(222.2 84% 4.9%)',
    '--report-border': styleConfig.colors?.border || 'hsl(214.3 31.8% 91.4%)',
    '--report-heading-font': styleConfig.typography?.headingFont || 'Inter',
    '--report-body-font': styleConfig.typography?.bodyFont || 'Inter',
    '--report-base-font-size': styleConfig.typography?.baseFontSize || '14px',
    '--report-max-width': styleConfig.layout?.maxWidth || '800px',
    '--report-padding': styleConfig.layout?.padding || '24px',
    '--report-border-radius': styleConfig.layout?.borderRadius || '8px',
  } as React.CSSProperties;
}
