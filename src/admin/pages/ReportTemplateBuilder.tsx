import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { 
  FileText, Save, Plus, Trash2, Loader2, ChevronUp, ChevronDown, 
  GripVertical, Palette, Type, Layout, Eye, Settings2, ArrowLeft
} from 'lucide-react';
import { SectionPicker } from '../components/SectionPicker';
import { StyleConfigurator } from '../components/StyleConfigurator';
import { TemplatePreviewPanel } from '../components/TemplatePreviewPanel';

interface ReportTemplate {
  id: string;
  template_key: string;
  template_name: string;
  template_category: string;
  template_description: string | null;
  template_html: string;
  template_css: string | null;
  version: number;
  is_active: boolean;
  report_type: string | null;
  sections_config: { enabled: string[]; order: string[] } | null;
  style_config: StyleConfig | null;
  prompt_id: string | null;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

interface TemplateSection {
  id: string;
  report_type: string;
  section_key: string;
  display_name: string;
  component_name: string;
  description: string | null;
  default_order: number;
  is_required: boolean;
  is_active: boolean;
}

interface AIPrompt {
  id: string;
  prompt_key: string;
  prompt_title: string;
  category: string;
  prompt_type: string;
  is_active: boolean;
}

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

const REPORT_TYPES = [
  { value: 'facial', label: 'Facial Analysis' },
  { value: 'hair', label: 'Hair Analysis' },
  { value: 'targeted_skin', label: 'Targeted Skin Analysis' }
];

export default function ReportTemplateBuilder() {
  const [selectedReportType, setSelectedReportType] = useState<string>('facial');
  const [selectedTemplate, setSelectedTemplate] = useState<ReportTemplate | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [activeTab, setActiveTab] = useState('sections');
  const queryClient = useQueryClient();

  // Fetch templates
  const { data: templates, isLoading: templatesLoading } = useQuery({
    queryKey: ['report-templates-builder', selectedReportType],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('report_templates')
        .select('*')
        .eq('report_type', selectedReportType)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return (data || []).map(t => ({
        ...t,
        sections_config: t.sections_config as { enabled: string[]; order: string[] } | null,
        style_config: t.style_config as StyleConfig | null
      })) as ReportTemplate[];
    }
  });

  // Fetch available sections for selected report type
  const { data: sections } = useQuery({
    queryKey: ['template-sections', selectedReportType],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('report_template_sections')
        .select('*')
        .eq('report_type', selectedReportType)
        .eq('is_active', true)
        .order('default_order', { ascending: true });
      
      if (error) throw error;
      return data as TemplateSection[];
    }
  });

  // Fetch AI prompts for linking
  const { data: prompts } = useQuery({
    queryKey: ['ai-prompts-for-templates'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ai_prompts')
        .select('id, prompt_key, prompt_title, category, prompt_type, is_active')
        .eq('is_active', true)
        .order('category', { ascending: true });
      
      if (error) throw error;
      return data as AIPrompt[];
    }
  });

  // Create template mutation
  const createMutation = useMutation({
    mutationFn: async (template: Partial<ReportTemplate>) => {
      const insertData = {
        template_name: template.template_name,
        template_category: template.template_category,
        template_description: template.template_description,
        report_type: template.report_type,
        sections_config: template.sections_config as any,
        style_config: template.style_config as any,
        is_active: template.is_active,
        is_default: template.is_default,
        template_key: `${template.report_type}_template_${Date.now()}`,
        template_html: '',
        version: 1
      };
      const { data, error } = await supabase
        .from('report_templates')
        .insert([insertData])
        .select()
        .single();
      
      if (error) throw error;
      return data as unknown as ReportTemplate;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['report-templates-builder'] });
      setSelectedTemplate(data);
      setIsCreating(false);
      toast.success('Template created successfully');
    },
    onError: (error) => {
      toast.error(`Failed to create template: ${error.message}`);
    }
  });

  // Update template mutation
  const updateMutation = useMutation({
    mutationFn: async (template: ReportTemplate) => {
      const { data, error } = await supabase
        .from('report_templates')
        .update({
          template_name: template.template_name,
          template_description: template.template_description,
          sections_config: template.sections_config as any,
          style_config: template.style_config as any,
          prompt_id: template.prompt_id,
          is_active: template.is_active,
          is_default: template.is_default,
          version: template.version + 1
        })
        .eq('id', template.id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['report-templates-builder'] });
      toast.success('Template saved successfully');
    },
    onError: (error) => {
      toast.error(`Failed to save template: ${error.message}`);
    }
  });

  // Delete template mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('report_templates')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['report-templates-builder'] });
      setSelectedTemplate(null);
      toast.success('Template deleted');
    },
    onError: (error) => {
      toast.error(`Failed to delete: ${error.message}`);
    }
  });

  const handleCreateTemplate = () => {
    const defaultSections = sections?.map(s => s.section_key) || [];
    createMutation.mutate({
      template_name: `New ${selectedReportType} Template`,
      template_category: 'clinical_report',
      template_description: '',
      report_type: selectedReportType,
      sections_config: { enabled: defaultSections, order: defaultSections },
      style_config: {
        colors: {
          primary: 'hsl(221.2 83.2% 53.3%)',
          secondary: 'hsl(210 40% 96.1%)',
          accent: 'hsl(142.1 76.2% 36.3%)',
          background: 'hsl(0 0% 100%)',
          text: 'hsl(222.2 84% 4.9%)',
          border: 'hsl(214.3 31.8% 91.4%)'
        },
        typography: {
          headingFont: 'Inter',
          bodyFont: 'Inter',
          baseFontSize: '14px'
        },
        layout: {
          maxWidth: '800px',
          padding: '24px',
          borderRadius: '8px'
        },
        branding: {
          showLogo: true,
          logoPosition: 'left',
          showClinicName: true,
          showDoctorSignature: true
        }
      },
      is_active: false,
      is_default: false
    });
  };

  const handleSave = () => {
    if (selectedTemplate) {
      updateMutation.mutate(selectedTemplate);
    }
  };

  const handleSectionsChange = (enabled: string[], order: string[]) => {
    if (selectedTemplate) {
      setSelectedTemplate({
        ...selectedTemplate,
        sections_config: { enabled, order }
      });
    }
  };

  const handleStyleChange = (styleConfig: StyleConfig) => {
    if (selectedTemplate) {
      setSelectedTemplate({
        ...selectedTemplate,
        style_config: styleConfig
      });
    }
  };

  const filteredPrompts = prompts?.filter(p => {
    if (selectedReportType === 'facial') return p.category === 'facial';
    if (selectedReportType === 'hair') return p.category === 'hair';
    if (selectedReportType === 'targeted_skin') return p.category === 'facial';
    return false;
  });

  if (templatesLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-64" />
        <div className="grid grid-cols-4 gap-6">
          <Skeleton className="h-[600px]" />
          <Skeleton className="h-[600px] col-span-3" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Report Template Builder</h1>
          <p className="text-body-md text-muted-foreground">
            Configure report sections, styling, and AI prompts for each report type
          </p>
        </div>
        <div className="flex items-center gap-4">
          <Select value={selectedReportType} onValueChange={(v) => {
            setSelectedReportType(v);
            setSelectedTemplate(null);
          }}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Select report type" />
            </SelectTrigger>
            <SelectContent>
              {REPORT_TYPES.map(rt => (
                <SelectItem key={rt.value} value={rt.value}>{rt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={handleCreateTemplate} disabled={createMutation.isPending}>
            {createMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
            New Template
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-6">
        {/* Template List Sidebar */}
        <Card className="col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-heading-sm">Templates</CardTitle>
            <CardDescription>{templates?.length || 0} templates</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {templates?.map(template => (
              <div
                key={template.id}
                className={`p-3 rounded-lg cursor-pointer transition-colors ${
                  selectedTemplate?.id === template.id 
                    ? 'bg-primary/10 border border-primary' 
                    : 'bg-muted/50 hover:bg-muted'
                }`}
                onClick={() => setSelectedTemplate(template)}
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-label-md truncate">{template.template_name}</span>
                  {template.is_default && (
                    <Badge variant="secondary" className="text-[10px]">Default</Badge>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant={template.is_active ? "default" : "outline"} className="text-[10px]">
                    {template.is_active ? 'Active' : 'Draft'}
                  </Badge>
                  <span className="text-label-sm text-muted-foreground">v{template.version}</span>
                </div>
              </div>
            ))}
            {templates?.length === 0 && (
              <div className="text-center py-8 text-muted-foreground text-body-sm">
                No templates for this type yet
              </div>
            )}
          </CardContent>
        </Card>

        {/* Template Editor */}
        <div className="col-span-3">
          {selectedTemplate ? (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Input
                      value={selectedTemplate.template_name}
                      onChange={(e) => setSelectedTemplate({
                        ...selectedTemplate,
                        template_name: e.target.value
                      })}
                      className="text-heading-md font-semibold border-0 p-0 h-auto focus-visible:ring-0"
                    />
                    <Input
                      value={selectedTemplate.template_description || ''}
                      onChange={(e) => setSelectedTemplate({
                        ...selectedTemplate,
                        template_description: e.target.value
                      })}
                      placeholder="Add description..."
                      className="text-body-sm text-muted-foreground border-0 p-0 h-auto focus-visible:ring-0"
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={selectedTemplate.is_active}
                        onCheckedChange={(checked) => setSelectedTemplate({
                          ...selectedTemplate,
                          is_active: checked
                        })}
                      />
                      <Label className="text-label-sm">Active</Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={selectedTemplate.is_default}
                        onCheckedChange={(checked) => setSelectedTemplate({
                          ...selectedTemplate,
                          is_default: checked
                        })}
                      />
                      <Label className="text-label-sm">Default</Label>
                    </div>
                    <Button 
                      variant="destructive" 
                      size="sm"
                      onClick={() => deleteMutation.mutate(selectedTemplate.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                    <Button onClick={handleSave} disabled={updateMutation.isPending}>
                      {updateMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                      Save
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <Tabs value={activeTab} onValueChange={setActiveTab}>
                  <TabsList className="grid w-full grid-cols-4">
                    <TabsTrigger value="sections" className="flex items-center gap-2">
                      <Layout className="h-4 w-4" />
                      Sections
                    </TabsTrigger>
                    <TabsTrigger value="style" className="flex items-center gap-2">
                      <Palette className="h-4 w-4" />
                      Style
                    </TabsTrigger>
                    <TabsTrigger value="prompt" className="flex items-center gap-2">
                      <Settings2 className="h-4 w-4" />
                      AI Prompt
                    </TabsTrigger>
                    <TabsTrigger value="preview" className="flex items-center gap-2">
                      <Eye className="h-4 w-4" />
                      Preview
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="sections" className="mt-4">
                    <SectionPicker
                      availableSections={sections || []}
                      enabledSections={selectedTemplate.sections_config?.enabled || []}
                      sectionOrder={selectedTemplate.sections_config?.order || []}
                      onChange={handleSectionsChange}
                    />
                  </TabsContent>

                  <TabsContent value="style" className="mt-4">
                    <StyleConfigurator
                      styleConfig={selectedTemplate.style_config || {}}
                      onChange={handleStyleChange}
                    />
                  </TabsContent>

                  <TabsContent value="prompt" className="mt-4">
                    <div className="space-y-4">
                      <div>
                        <Label className="text-label-md">Linked AI Prompt</Label>
                        <p className="text-body-sm text-muted-foreground mb-2">
                          Select the AI prompt that will be used when generating reports with this template
                        </p>
                        <Select
                          value={selectedTemplate.prompt_id || ''}
                          onValueChange={(v) => setSelectedTemplate({
                            ...selectedTemplate,
                            prompt_id: v || null
                          })}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select an AI prompt..." />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="">No prompt linked</SelectItem>
                            {filteredPrompts?.map(prompt => (
                              <SelectItem key={prompt.id} value={prompt.id}>
                                <div className="flex items-center gap-2">
                                  <span>{prompt.prompt_title}</span>
                                  <Badge variant="outline" className="text-[10px]">{prompt.prompt_type}</Badge>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      {selectedTemplate.prompt_id && (
                        <Card className="bg-muted/50">
                          <CardContent className="pt-4">
                            <p className="text-body-sm text-muted-foreground">
                              The linked prompt will determine what analysis data is requested from the AI.
                              Different prompts may include or exclude treatment recommendations, follow-up plans, etc.
                            </p>
                          </CardContent>
                        </Card>
                      )}
                    </div>
                  </TabsContent>

                  <TabsContent value="preview" className="mt-4">
                    <TemplatePreviewPanel
                      template={selectedTemplate}
                      sections={sections || []}
                    />
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          ) : (
            <Card className="h-[600px] flex items-center justify-center">
              <div className="text-center">
                <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-heading-sm font-medium mb-2">Select a Template</h3>
                <p className="text-body-sm text-muted-foreground mb-4">
                  Choose a template from the list or create a new one
                </p>
                <Button onClick={handleCreateTemplate}>
                  <Plus className="mr-2 h-4 w-4" />
                  Create Template
                </Button>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
