import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Monitor, Smartphone, Download, Info } from 'lucide-react';
import { format } from 'date-fns';

interface TemplatePreviewProps {
  template: {
    id: string;
    template_key: string;
    template_name: string;
    template_category: string;
    template_html: string;
    template_css: string;
    available_variables: any;
  };
}

// Sample data scenarios for different template types
const getSampleData = (templateKey: string, scenario: string) => {
  const scenarios: Record<string, Record<string, Record<string, string>>> = {
    hair_analysis_clinical_report: {
      mild: {
        patient_name: 'Sarah Johnson',
        analysis_date: format(new Date(), 'MMMM dd, yyyy'),
        overall_health_score: '82',
        primary_concerns: 'Mild hair thinning, scalp dryness',
        diagnosis_name: 'Telogen Effluvium',
        diagnosis_stage: 'Early Stage',
        diagnosis_rationale: 'Increased hair shedding observed in anagen phase analysis',
        severity: 'Mild',
        region_most_affected: 'Crown Region',
        confidence: '87',
        treatment_priority: 'Standard',
        follow_up_recommendation: 'Follow-up in 3 months',
        differential_diagnoses_section: '<div><p><strong>Alternative Diagnosis:</strong> Androgenetic Alopecia (confidence: 45%)</p></div>',
        regional_analysis_sections: '<div class="region-section"><h4>Crown Region</h4><p>Health Score: 78/100</p></div>',
      },
      severe: {
        patient_name: 'Michael Chen',
        analysis_date: format(new Date(), 'MMMM dd, yyyy'),
        overall_health_score: '42',
        primary_concerns: 'Significant hair loss, scalp inflammation',
        diagnosis_name: 'Alopecia Areata',
        diagnosis_stage: 'Advanced',
        diagnosis_rationale: 'Multiple patches of complete hair loss with inflammatory markers',
        severity: 'Severe',
        region_most_affected: 'Frontal & Crown Regions',
        confidence: '94',
        treatment_priority: 'Urgent',
        follow_up_recommendation: 'Weekly monitoring required',
        differential_diagnoses_section: '<div><p><strong>Alternative Diagnosis:</strong> Scarring Alopecia (confidence: 62%)</p></div>',
        regional_analysis_sections: '<div class="region-section"><h4>Frontal Region</h4><p>Health Score: 35/100</p></div>',
      },
    },
    comparison_progress_report: {
      improvement: {
        comparison_summary: 'Significant improvement observed in all assessed parameters after 8 weeks of treatment',
        baseline_image: '<div class="no-image">Baseline scan</div>',
        followup_image: '<div class="no-image">Follow-up scan</div>',
        baseline_date: format(new Date(Date.now() - 56 * 24 * 60 * 60 * 1000), 'MMMM dd, yyyy'),
        followup_date: format(new Date(), 'MMMM dd, yyyy'),
        key_changes_list: '<ul><li>40% reduction in inflammatory lesions</li><li>Improved skin texture and evenness</li><li>Enhanced hydration levels</li></ul>',
        treatment_effectiveness: 'Treatment protocol showing excellent efficacy. Patient compliance has been outstanding.',
        recommendations_list: '<ul><li>Continue current treatment regimen</li><li>Add vitamin C serum for enhanced results</li></ul>',
        next_steps_list: '<ul><li>Schedule follow-up in 4 weeks</li><li>Photograph progress weekly</li></ul>',
        duration: '56',
      },
      minimal_change: {
        comparison_summary: 'Minimal changes observed. Treatment adjustments recommended.',
        baseline_image: '<div class="no-image">Baseline scan</div>',
        followup_image: '<div class="no-image">Follow-up scan</div>',
        baseline_date: format(new Date(Date.now() - 42 * 24 * 60 * 60 * 1000), 'MMMM dd, yyyy'),
        followup_date: format(new Date(), 'MMMM dd, yyyy'),
        key_changes_list: '<ul><li>Slight improvement in redness (10%)</li><li>No significant change in texture</li></ul>',
        treatment_effectiveness: 'Current protocol showing limited efficacy. Consider alternative treatment options.',
        recommendations_list: '<ul><li>Increase retinoid concentration</li><li>Add oral supplement support</li></ul>',
        next_steps_list: '<ul><li>Revise treatment plan</li><li>Schedule dermatologist consultation</li></ul>',
        duration: '42',
      },
    },
    comprehensive_facial_report: {
      healthy: {
        patient_id: 'PT-2024-1234',
        session_id: 'SS-2024-5678',
        analysis_date: format(new Date(), 'MMMM dd, yyyy'),
        overall_score: '88',
        skin_type: 'Normal',
        primary_concerns: 'Minimal concerns, preventive care',
        most_problematic_region: 'Forehead (minor)',
        acne_score: '2',
        pigmentation_score: '1',
        scarring_score: '0',
        aging_score: '3',
        regional_tabs: '<div class="tabs"><button class="tab-button active">Forehead</button><button class="tab-button">Cheeks</button></div>',
        regional_content: '<div class="tab-content active"><p>Forehead shows excellent health with minimal concerns</p></div>',
        skincare_recommendations: '<ul class="recommendation-list"><li>SPF 30+ daily sunscreen</li><li>Gentle cleanser twice daily</li></ul>',
        professional_treatments: '<ul class="recommendation-list"><li>Annual dermatological checkup</li></ul>',
      },
      problematic: {
        patient_id: 'PT-2024-9876',
        session_id: 'SS-2024-5432',
        analysis_date: format(new Date(), 'MMMM dd, yyyy'),
        overall_score: '54',
        skin_type: 'Combination/Acne-prone',
        primary_concerns: 'Active acne, hyperpigmentation, scarring',
        most_problematic_region: 'Cheeks',
        acne_score: '7',
        pigmentation_score: '6',
        scarring_score: '5',
        aging_score: '4',
        regional_tabs: '<div class="tabs"><button class="tab-button active">Forehead</button><button class="tab-button">Cheeks</button></div>',
        regional_content: '<div class="tab-content active"><p>Cheeks show significant acne activity with post-inflammatory hyperpigmentation</p></div>',
        skincare_recommendations: '<ul class="recommendation-list"><li>Benzoyl peroxide 2.5% spot treatment</li><li>Niacinamide serum for pigmentation</li><li>Salicylic acid cleanser</li></ul>',
        professional_treatments: '<ul class="recommendation-list"><li>Chemical peel series (6 sessions)</li><li>Laser therapy for scarring</li></ul>',
      },
    },
  };

  return scenarios[templateKey]?.[scenario] || {};
};

export function TemplatePreview({ template }: TemplatePreviewProps) {
  const [scenario, setScenario] = useState('mild');
  const [viewMode, setViewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [showVariables, setShowVariables] = useState(false);

  // Inject sample data into template
  const injectSampleData = (html: string, data: Record<string, string>) => {
    let injectedHtml = html;
    Object.entries(data).forEach(([key, value]) => {
      const regex = new RegExp(`{{${key}}}`, 'g');
      injectedHtml = injectedHtml.replace(regex, value);
    });
    return injectedHtml;
  };

  const sampleData = getSampleData(template.template_key, scenario);
  const previewHtml = injectSampleData(template.template_html, sampleData);

  // Get scenario options based on template type
  const getScenarioOptions = () => {
    if (template.template_key === 'hair_analysis_clinical_report') {
      return [
        { value: 'mild', label: 'Mild Case' },
        { value: 'severe', label: 'Severe Case' },
      ];
    } else if (template.template_key === 'comparison_progress_report') {
      return [
        { value: 'improvement', label: 'Significant Improvement' },
        { value: 'minimal_change', label: 'Minimal Change' },
      ];
    } else if (template.template_key === 'comprehensive_facial_report') {
      return [
        { value: 'healthy', label: 'Healthy Skin' },
        { value: 'problematic', label: 'Problematic Skin' },
      ];
    }
    return [{ value: 'default', label: 'Default' }];
  };

  const handleDownload = () => {
    const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${template.template_name}</title>
    <style>${template.template_css}</style>
</head>
<body>
${previewHtml}
</body>
</html>`;

    const blob = new Blob([fullHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${template.template_key}_preview.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const variables = Array.isArray(template.available_variables) 
    ? template.available_variables 
    : [];

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Controls */}
      <div className="flex items-center justify-between gap-4 px-4 py-2 bg-muted/50 rounded-lg">
        <div className="flex items-center gap-3">
          <Select value={scenario} onValueChange={setScenario}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Select scenario" />
            </SelectTrigger>
            <SelectContent>
              {getScenarioOptions().map(option => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="flex gap-1 border rounded-md">
            <Button
              variant={viewMode === 'desktop' ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('desktop')}
            >
              <Monitor className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === 'mobile' ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('mobile')}
            >
              <Smartphone className="h-4 w-4" />
            </Button>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowVariables(!showVariables)}
          >
            <Info className="h-4 w-4 mr-2" />
            Variables
          </Button>
        </div>

        <Button size="sm" onClick={handleDownload}>
          <Download className="h-4 w-4 mr-2" />
          Download Preview
        </Button>
      </div>

      <Tabs defaultValue="preview" className="flex-1 flex flex-col">
        <TabsList>
          <TabsTrigger value="preview">Preview</TabsTrigger>
          <TabsTrigger value="data">Sample Data</TabsTrigger>
        </TabsList>

        <TabsContent value="preview" className="flex-1 overflow-hidden">
          <div className="h-full flex gap-4">
            {/* Preview */}
            <div 
              className={`transition-all duration-300 ${
                showVariables ? 'flex-[2]' : 'flex-1'
              } flex justify-center overflow-auto bg-gray-100 p-4 rounded-lg`}
            >
              <div
                className={`bg-white shadow-lg transition-all duration-300 ${
                  viewMode === 'mobile' ? 'max-w-[375px]' : 'w-full max-w-5xl'
                } h-fit`}
              >
                <style dangerouslySetInnerHTML={{ __html: template.template_css }} />
                <div dangerouslySetInnerHTML={{ __html: previewHtml }} />
              </div>
            </div>

            {/* Variable Reference Sidebar */}
            {showVariables && (
              <div className="flex-1 bg-muted/30 rounded-lg p-4 overflow-auto">
                <h3 className="font-semibold mb-3 flex items-center gap-2">
                  <Info className="h-4 w-4" />
                  Available Variables
                </h3>
                <div className="space-y-2">
                  {variables.map((variable: string) => (
                    <div
                      key={variable}
                      className="bg-white p-2 rounded border text-sm"
                    >
                      <code className="text-primary font-mono">
                        {'{{' + variable + '}}'}
                      </code>
                      {sampleData[variable] && (
                        <div className="mt-1 text-xs text-muted-foreground">
                          Value: <span className="font-medium">{sampleData[variable]?.substring(0, 50)}...</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="data" className="flex-1 overflow-auto">
          <div className="bg-muted/30 rounded-lg p-4">
            <h3 className="font-semibold mb-3">Current Sample Data</h3>
            <div className="grid gap-3">
              {Object.entries(sampleData).map(([key, value]) => (
                <div key={key} className="bg-white p-3 rounded border">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <Badge variant="outline" className="mb-2">
                        {key}
                      </Badge>
                      <div className="text-sm text-muted-foreground font-mono break-words">
                        {value}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}