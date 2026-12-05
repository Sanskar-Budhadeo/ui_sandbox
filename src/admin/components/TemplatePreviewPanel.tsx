import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { StyleConfig } from './StyleConfigurator';

interface ReportTemplate {
  id: string;
  template_name: string;
  report_type: string | null;
  sections_config: { enabled: string[]; order: string[] } | null;
  style_config: StyleConfig | null;
}

interface TemplateSection {
  id: string;
  section_key: string;
  display_name: string;
  description: string | null;
}

interface TemplatePreviewPanelProps {
  template: ReportTemplate;
  sections: TemplateSection[];
}

export function TemplatePreviewPanel({ template, sections }: TemplatePreviewPanelProps) {
  const enabledSections = template.sections_config?.enabled || [];
  const sectionOrder = template.sections_config?.order || [];
  const styleConfig = template.style_config || {};

  // Sort sections by order
  const orderedEnabledSections = sectionOrder
    .filter(key => enabledSections.includes(key))
    .map(key => sections.find(s => s.section_key === key))
    .filter(Boolean) as TemplateSection[];

  const previewStyle = {
    maxWidth: styleConfig.layout?.maxWidth || '800px',
    padding: styleConfig.layout?.padding || '24px',
    backgroundColor: styleConfig.colors?.background || '#ffffff',
    color: styleConfig.colors?.text || '#0f172a',
    fontFamily: styleConfig.typography?.bodyFont || 'Inter',
    fontSize: styleConfig.typography?.baseFontSize || '14px',
    borderRadius: styleConfig.layout?.borderRadius || '8px',
    border: `1px solid ${styleConfig.colors?.border || '#e2e8f0'}`
  };

  const headingStyle = {
    fontFamily: styleConfig.typography?.headingFont || 'Inter',
    color: styleConfig.colors?.primary || '#3b82f6'
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-heading-sm font-medium">Template Preview</h3>
        <p className="text-body-sm text-muted-foreground">
          Preview how the report will appear with current configuration
        </p>
      </div>

      <ScrollArea className="h-[500px] rounded-lg border bg-muted/30 p-4">
        <div className="mx-auto" style={previewStyle}>
          {/* Preview Header */}
          {enabledSections.includes('header') && (
            <div className="mb-6">
              <div 
                className={`flex items-center gap-4 ${
                  styleConfig.branding?.logoPosition === 'center' ? 'justify-center' :
                  styleConfig.branding?.logoPosition === 'right' ? 'justify-end' : 'justify-start'
                }`}
              >
                {styleConfig.branding?.showLogo && (
                  <div 
                    className="w-16 h-16 rounded-lg flex items-center justify-center text-white font-bold"
                    style={{ backgroundColor: styleConfig.colors?.primary || '#3b82f6' }}
                  >
                    LOGO
                  </div>
                )}
                {styleConfig.branding?.showClinicName && (
                  <div>
                    <h1 className="text-xl font-bold" style={headingStyle}>
                      Sample Clinic Name
                    </h1>
                    <p className="text-sm opacity-70">Clinical Analysis Report</p>
                  </div>
                )}
              </div>
              <Separator className="mt-4" style={{ backgroundColor: styleConfig.colors?.border }} />
            </div>
          )}

          {/* Preview Sections */}
          <div className="space-y-6">
            {orderedEnabledSections
              .filter(s => s.section_key !== 'header' && s.section_key !== 'footer')
              .map((section, index) => (
                <div key={section.section_key}>
                  <div 
                    className="flex items-center gap-2 mb-2"
                    style={headingStyle}
                  >
                    <span 
                      className="w-6 h-6 rounded-full flex items-center justify-center text-xs text-white"
                      style={{ backgroundColor: styleConfig.colors?.primary || '#3b82f6' }}
                    >
                      {index + 1}
                    </span>
                    <h2 className="font-semibold">{section.display_name}</h2>
                  </div>
                  <Card 
                    className="border"
                    style={{ 
                      borderColor: styleConfig.colors?.border,
                      borderRadius: styleConfig.layout?.borderRadius 
                    }}
                  >
                    <CardContent className="p-4">
                      <p className="text-sm opacity-70">
                        {section.description || `Content for ${section.display_name} section will appear here...`}
                      </p>
                      <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {[1, 2, 3].map(i => (
                          <div 
                            key={i}
                            className="h-4 rounded"
                            style={{ backgroundColor: styleConfig.colors?.secondary || '#f1f5f9' }}
                          />
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              ))}
          </div>

          {/* Preview Footer */}
          {enabledSections.includes('footer') && (
            <div className="mt-6 pt-4 border-t" style={{ borderColor: styleConfig.colors?.border }}>
              <div className="flex items-center justify-between">
                <div className="text-sm opacity-70">
                  <p>Generated: {new Date().toLocaleDateString()}</p>
                  <p>Report ID: SAMPLE-001</p>
                </div>
                {styleConfig.branding?.showDoctorSignature && (
                  <div className="text-right">
                    <div 
                      className="w-32 h-8 mb-1 rounded"
                      style={{ backgroundColor: styleConfig.colors?.secondary || '#f1f5f9' }}
                    />
                    <p className="text-sm font-medium">Dr. Sample Doctor</p>
                    <p className="text-xs opacity-70">Medical License #12345</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Section Summary */}
      <Card className="bg-muted/50">
        <CardContent className="pt-4">
          <div className="flex items-center justify-between">
            <span className="text-label-sm text-muted-foreground">Enabled Sections:</span>
            <div className="flex flex-wrap gap-1">
              {orderedEnabledSections.slice(0, 5).map(section => (
                <Badge key={section.section_key} variant="secondary" className="text-[10px]">
                  {section.display_name}
                </Badge>
              ))}
              {orderedEnabledSections.length > 5 && (
                <Badge variant="outline" className="text-[10px]">
                  +{orderedEnabledSections.length - 5} more
                </Badge>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
