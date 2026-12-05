import React from 'react';
import { useReportTemplate, isSectionEnabled, getStyleVariables, StyleConfig } from '@/hooks/useReportTemplate';
import { Skeleton } from '@/components/ui/skeleton';

export interface DynamicReportRendererProps {
  reportType: 'facial' | 'hair' | 'targeted_skin';
  doctorId: string | undefined;
  analysisData: any;
  patientData?: {
    name: string;
    age?: number;
    gender?: string;
  };
  clinicData?: {
    name: string;
    logo?: string;
    address?: string;
  };
  children: (context: ReportRenderContext) => React.ReactNode;
}

export interface ReportRenderContext {
  templateConfig: {
    sectionsConfig: { enabled: string[]; order: string[] };
    styleConfig: StyleConfig;
    promptId: string | null;
  } | null;
  isSectionEnabled: (sectionKey: string, defaultEnabled?: boolean) => boolean;
  styleVariables: React.CSSProperties;
  isLoading: boolean;
}

/**
 * DynamicReportRenderer wraps report components and provides template configuration context.
 * It fetches the appropriate template for the doctor and passes configuration to child components.
 */
export function DynamicReportRenderer({
  reportType,
  doctorId,
  analysisData,
  patientData,
  clinicData,
  children
}: DynamicReportRendererProps) {
  const { data: templateConfig, isLoading: templateLoading } = useReportTemplate(doctorId, reportType);

  const checkSectionEnabled = (sectionKey: string, defaultEnabled: boolean = true): boolean => {
    return isSectionEnabled(templateConfig, sectionKey, defaultEnabled);
  };

  const styleVariables = templateConfig?.styleConfig 
    ? getStyleVariables(templateConfig.styleConfig)
    : {};

  const context: ReportRenderContext = {
    templateConfig: templateConfig ? {
      sectionsConfig: templateConfig.sectionsConfig,
      styleConfig: templateConfig.styleConfig,
      promptId: templateConfig.promptId
    } : null,
    isSectionEnabled: checkSectionEnabled,
    styleVariables,
    isLoading: templateLoading
  };

  if (templateLoading) {
    return (
      <div className="space-y-4 p-6">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-60 w-full" />
      </div>
    );
  }

  return (
    <div style={styleVariables} className="dynamic-report-container">
      {children(context)}
    </div>
  );
}

/**
 * HOC to wrap existing report components with dynamic template support
 */
export function withDynamicTemplate<P extends object>(
  WrappedComponent: React.ComponentType<P & { templateContext?: ReportRenderContext }>,
  reportType: 'facial' | 'hair' | 'targeted_skin'
) {
  return function WithDynamicTemplateComponent(
    props: P & { doctorId?: string; analysisData: any }
  ) {
    const { doctorId, analysisData, ...restProps } = props;
    
    return (
      <DynamicReportRenderer
        reportType={reportType}
        doctorId={doctorId}
        analysisData={analysisData}
      >
        {(context) => (
          <WrappedComponent 
            {...(restProps as P)} 
            analysisData={analysisData}
            templateContext={context} 
          />
        )}
      </DynamicReportRenderer>
    );
  };
}

/**
 * Utility component for conditionally rendering report sections
 */
export function ReportSection({
  sectionKey,
  context,
  defaultEnabled = true,
  children
}: {
  sectionKey: string;
  context: ReportRenderContext;
  defaultEnabled?: boolean;
  children: React.ReactNode;
}) {
  if (!context.isSectionEnabled(sectionKey, defaultEnabled)) {
    return null;
  }

  return <>{children}</>;
}

/**
 * CSS custom properties for report styling (add to your index.css)
 * 
 * .dynamic-report-container {
 *   --report-primary: hsl(221.2 83.2% 53.3%);
 *   --report-secondary: hsl(210 40% 96.1%);
 *   --report-accent: hsl(142.1 76.2% 36.3%);
 *   --report-background: hsl(0 0% 100%);
 *   --report-text: hsl(222.2 84% 4.9%);
 *   --report-border: hsl(214.3 31.8% 91.4%);
 *   --report-heading-font: 'Inter', sans-serif;
 *   --report-body-font: 'Inter', sans-serif;
 *   --report-base-font-size: 14px;
 *   --report-max-width: 800px;
 *   --report-padding: 24px;
 *   --report-border-radius: 8px;
 * }
 */
