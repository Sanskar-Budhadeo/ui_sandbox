import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/hooks/use-toast';
import { Edit, Plus, History, Download, Upload, Copy, Save, X, Eye } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDistanceToNow, format } from 'date-fns';
import { TemplatePreview } from '@/components/admin/TemplatePreview';
import { useAdminHeaderActions } from '@/admin/hooks/useAdminHeaderActions';

interface ReportTemplate {
  id: string;
  template_key: string;
  template_name: string;
  template_category: string;
  template_description: string;
  template_html: string;
  template_css: string;
  available_variables: any;
  version: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface TemplateVersion {
  id: string;
  version_number: number;
  template_html: string;
  template_css: string;
  changed_by: string;
  change_notes: string;
  created_at: string;
}

export default function EnhancedTemplateManagement() {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingTemplate, setEditingTemplate] = useState<ReportTemplate | null>(null);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [versionHistoryTemplate, setVersionHistoryTemplate] = useState<string | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<ReportTemplate | null>(null);
  const queryClient = useQueryClient();
  const { setActions, clearActions } = useAdminHeaderActions();

  const { data: templates, isLoading } = useQuery({
    queryKey: ['report-templates', selectedCategory],
    queryFn: async () => {
      let query = supabase.from('report_templates').select('*').order('updated_at', { ascending: false });
      
      if (selectedCategory !== 'all') {
        query = query.eq('template_category', selectedCategory);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as ReportTemplate[];
    },
  });

  const { data: versions, isLoading: versionsLoading } = useQuery({
    queryKey: ['template-versions', versionHistoryTemplate],
    queryFn: async () => {
      if (!versionHistoryTemplate) return [];
      
      const { data, error } = await supabase
        .from('report_template_versions')
        .select('*')
        .eq('template_id', versionHistoryTemplate)
        .order('version_number', { ascending: false });

      if (error) throw error;
      return data as TemplateVersion[];
    },
    enabled: !!versionHistoryTemplate,
  });

  const updateTemplateMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<ReportTemplate> }) => {
      const { data: currentTemplate } = await supabase
        .from('report_templates')
        .select('version, template_html, template_css')
        .eq('id', id)
        .single();

      // Create version history if content changed
      if (currentTemplate && (updates.template_html || updates.template_css)) {
        const contentChanged = 
          (updates.template_html && updates.template_html !== currentTemplate.template_html) ||
          (updates.template_css && updates.template_css !== currentTemplate.template_css);

        if (contentChanged) {
          await supabase.from('report_template_versions').insert({
            template_id: id,
            version_number: currentTemplate.version,
            template_html: currentTemplate.template_html,
            template_css: currentTemplate.template_css,
            change_notes: 'Updated via admin panel',
          });

          updates.version = (currentTemplate.version || 1) + 1;
        }
      }

      const { data, error } = await supabase
        .from('report_templates')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['report-templates'] });
      toast({ title: 'Success', description: 'Template updated successfully' });
      setEditingTemplate(null);
    },
    onError: (error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const createTemplateMutation = useMutation({
    mutationFn: async (newTemplate: any) => {
      const { data, error } = await supabase
        .from('report_templates')
        .insert([newTemplate])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['report-templates'] });
      toast({ title: 'Success', description: 'Template created successfully' });
      setIsCreateDialogOpen(false);
    },
    onError: (error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase
        .from('report_templates')
        .update({ is_active })
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['report-templates'] });
      toast({ title: 'Success', description: 'Template status updated' });
    },
  });

  const cloneTemplateMutation = useMutation({
    mutationFn: async (template: ReportTemplate) => {
      const { data, error } = await supabase
        .from('report_templates')
        .insert([{
          template_key: `${template.template_key}_copy`,
          template_name: `${template.template_name} (Copy)`,
          template_category: template.template_category,
          template_description: template.template_description,
          template_html: template.template_html,
          template_css: template.template_css,
          available_variables: template.available_variables,
          is_active: false,
        }])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['report-templates'] });
      toast({ title: 'Success', description: 'Template cloned successfully' });
    },
  });

  const handleExport = (template: ReportTemplate) => {
    const exportData = {
      template_key: template.template_key,
      template_name: template.template_name,
      template_category: template.template_category,
      template_description: template.template_description,
      template_html: template.template_html,
      template_css: template.template_css,
      available_variables: template.available_variables,
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${template.template_key}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredTemplates = templates?.filter(t => 
    t.template_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.template_key.toLowerCase().includes(searchQuery.toLowerCase())
  );

  useEffect(() => {
    setActions(
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogTrigger asChild>
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            New Template
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create New Template</DialogTitle>
            <DialogDescription>Add a new report template</DialogDescription>
          </DialogHeader>
          <CreateTemplateForm onSubmit={(data) => createTemplateMutation.mutate(data)} />
        </DialogContent>
      </Dialog>
    );
    return () => clearActions();
  }, [setActions, clearActions, isCreateDialogOpen]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex gap-4">
        <div className="flex-1">
          <Input
            placeholder="Search templates..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="max-w-sm"
          />
        </div>
        <Select value={selectedCategory} onValueChange={setSelectedCategory}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Filter by category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            <SelectItem value="clinical_report">Clinical Report</SelectItem>
            <SelectItem value="prescription">Prescription</SelectItem>
            <SelectItem value="progress_report">Progress Report</SelectItem>
            <SelectItem value="analysis_summary">Analysis Summary</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-4">
        {filteredTemplates?.map((template) => (
          <Card key={template.id}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-heading-sm">{template.template_name}</CardTitle>
                    <Badge variant={template.is_active ? 'default' : 'secondary'}>
                      {template.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                    <Badge variant="outline">{template.template_category}</Badge>
                    <Badge variant="outline">v{template.version}</Badge>
                  </div>
                  <CardDescription className="mt-1">
                    {template.template_description || template.template_key}
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPreviewTemplate(template)}
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setVersionHistoryTemplate(template.id)}
                  >
                    <History className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => cloneTemplateMutation.mutate(template)}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleExport(template)}
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setEditingTemplate(template)}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Switch
                    checked={template.is_active}
                    onCheckedChange={(checked) => toggleActiveMutation.mutate({ id: template.id, is_active: checked })}
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-label-sm text-muted-foreground">
                Last updated {formatDistanceToNow(new Date(template.updated_at), { addSuffix: true })}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Edit Dialog */}
      {editingTemplate && (
        <Dialog open={!!editingTemplate} onOpenChange={() => setEditingTemplate(null)}>
          <DialogContent className="max-w-7xl max-h-[95vh] overflow-hidden">
            <DialogHeader>
              <DialogTitle>Edit Template: {editingTemplate.template_name}</DialogTitle>
              <DialogDescription>
                Edit HTML and CSS for the template
              </DialogDescription>
            </DialogHeader>
            <EditTemplateForm
              template={editingTemplate}
              onSave={(updates) => updateTemplateMutation.mutate({ id: editingTemplate.id, updates })}
              onCancel={() => setEditingTemplate(null)}
            />
          </DialogContent>
        </Dialog>
      )}

  {/* Enhanced Preview Dialog with Sample Data */}
      {previewTemplate && (
        <Dialog open={!!previewTemplate} onOpenChange={() => setPreviewTemplate(null)}>
          <DialogContent className="max-w-6xl max-h-[95vh] overflow-hidden flex flex-col">
            <DialogHeader>
              <DialogTitle>Preview: {previewTemplate.template_name}</DialogTitle>
              <DialogDescription>
                Template preview with sample data injection
              </DialogDescription>
            </DialogHeader>
            <TemplatePreview template={previewTemplate} />
          </DialogContent>
        </Dialog>
      )}

      {/* Version History Dialog */}
      {versionHistoryTemplate && (
        <Dialog open={!!versionHistoryTemplate} onOpenChange={() => setVersionHistoryTemplate(null)}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Version History</DialogTitle>
              <DialogDescription>View and restore previous versions</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              {versionsLoading ? (
                <Skeleton className="h-32" />
              ) : (
                versions?.map((version) => (
                  <Card key={version.id}>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle className="text-label-lg">Version {version.version_number}</CardTitle>
                          <CardDescription>
                            {formatDistanceToNow(new Date(version.created_at), { addSuffix: true })}
                          </CardDescription>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const template = templates?.find(t => t.id === versionHistoryTemplate);
                            if (template) {
                              updateTemplateMutation.mutate({
                                id: versionHistoryTemplate,
                                updates: {
                                  template_html: version.template_html,
                                  template_css: version.template_css,
                                }
                              });
                            }
                          }}
                        >
                          Restore
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-label-sm text-muted-foreground mb-2">{version.change_notes}</p>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function EditTemplateForm({ template, onSave, onCancel }: {
  template: ReportTemplate;
  onSave: (updates: Partial<ReportTemplate>) => void;
  onCancel: () => void;
}) {
  const [formData, setFormData] = useState({
    template_name: template.template_name,
    template_description: template.template_description,
    template_html: template.template_html,
    template_css: template.template_css,
    is_active: template.is_active,
  });

  const [showPreview, setShowPreview] = useState(false);

  const commonVariables = [
    '{{patient_name}}', '{{doctor_name}}', '{{clinic_name}}',
    '{{analysis_date}}', '{{report_date}}', '{{patient_age}}',
    '{{analysis_type}}', '{{overall_score}}', '{{recommendations}}',
  ];

  return (
    <div className="space-y-4 h-[calc(90vh-200px)] flex flex-col overflow-y-auto">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Template Name</Label>
          <Input
            value={formData.template_name}
            onChange={(e) => setFormData({ ...formData, template_name: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label>Description</Label>
          <Input
            value={formData.template_description}
            onChange={(e) => setFormData({ ...formData, template_description: e.target.value })}
          />
        </div>
      </div>

      <Tabs defaultValue="html" className="flex-1 flex flex-col">
        <TabsList>
          <TabsTrigger value="html">HTML</TabsTrigger>
          <TabsTrigger value="css">CSS</TabsTrigger>
          <TabsTrigger value="variables">Variables</TabsTrigger>
          <TabsTrigger value="preview" onClick={() => setShowPreview(true)}>Preview</TabsTrigger>
        </TabsList>

        <TabsContent value="html" className="flex-1 mt-4">
          <Textarea
            value={formData.template_html}
            onChange={(e) => setFormData({ ...formData, template_html: e.target.value })}
            className="font-mono text-label-sm h-full min-h-[400px]"
            placeholder="Enter HTML template..."
          />
        </TabsContent>

        <TabsContent value="css" className="flex-1 mt-4">
          <Textarea
            value={formData.template_css}
            onChange={(e) => setFormData({ ...formData, template_css: e.target.value })}
            className="font-mono text-label-sm h-full min-h-[400px]"
            placeholder="Enter CSS styles..."
          />
        </TabsContent>

        <TabsContent value="variables" className="flex-1 mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Available Variables</CardTitle>
              <CardDescription>Click to copy variable syntax</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {commonVariables.map((variable) => (
                  <Button
                    key={variable}
                    variant="outline"
                    size="sm"
                    className="font-mono text-label-sm justify-start"
                    onClick={() => {
                      navigator.clipboard.writeText(variable);
                      toast({ title: 'Copied', description: `${variable} copied to clipboard` });
                    }}
                  >
                    {variable}
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="preview" className="flex-1 mt-4">
          <div className="border rounded-lg p-4 bg-white overflow-auto h-full">
            <style dangerouslySetInnerHTML={{ __html: formData.template_css }} />
            <div dangerouslySetInnerHTML={{ __html: formData.template_html }} />
          </div>
        </TabsContent>
      </Tabs>

      <div className="flex items-center justify-between pt-4 border-t">
        <div className="flex items-center gap-2">
          <Switch
            checked={formData.is_active}
            onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
          />
          <Label>Active</Label>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onCancel}>
            <X className="h-4 w-4 mr-2" />
            Cancel
          </Button>
          <Button onClick={() => onSave(formData)}>
            <Save className="h-4 w-4 mr-2" />
            Save Changes
          </Button>
        </div>
      </div>
    </div>
  );
}

function CreateTemplateForm({ onSubmit }: { onSubmit: (data: any) => void }) {
  const [formData, setFormData] = useState({
    template_key: '',
    template_name: '',
    template_category: 'clinical_report',
    template_description: '',
    template_html: '',
    template_css: '',
    is_active: true,
    available_variables: [],
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Template Key*</Label>
          <Input
            value={formData.template_key}
            onChange={(e) => setFormData({ ...formData, template_key: e.target.value })}
            placeholder="e.g., clinical_facial_report"
          />
        </div>
        <div className="space-y-2">
          <Label>Template Name*</Label>
          <Input
            value={formData.template_name}
            onChange={(e) => setFormData({ ...formData, template_name: e.target.value })}
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label>Category</Label>
        <Select value={formData.template_category} onValueChange={(v) => setFormData({ ...formData, template_category: v })}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="clinical_report">Clinical Report</SelectItem>
            <SelectItem value="prescription">Prescription</SelectItem>
            <SelectItem value="progress_report">Progress Report</SelectItem>
            <SelectItem value="analysis_summary">Analysis Summary</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label>Description</Label>
        <Input
          value={formData.template_description}
          onChange={(e) => setFormData({ ...formData, template_description: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label>HTML Template*</Label>
        <Textarea
          value={formData.template_html}
          onChange={(e) => setFormData({ ...formData, template_html: e.target.value })}
          className="font-mono min-h-[200px]"
        />
      </div>
      <div className="space-y-2">
        <Label>CSS Styles</Label>
        <Textarea
          value={formData.template_css}
          onChange={(e) => setFormData({ ...formData, template_css: e.target.value })}
          className="font-mono min-h-[150px]"
        />
      </div>
      <div className="flex justify-end">
        <Button onClick={() => onSubmit(formData)}>
          <Plus className="h-4 w-4 mr-2" />
          Create Template
        </Button>
      </div>
    </div>
  );
}
