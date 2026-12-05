import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { FileText, Save, Eye, Plus, Trash2, Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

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
  available_variables: Record<string, string> | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

const ITEMS_PER_PAGE = 5;

const ReportTemplateManagement = () => {
  const [activeTab, setActiveTab] = useState('medicine');
  const [selectedTemplate, setSelectedTemplate] = useState<ReportTemplate | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editorTab, setEditorTab] = useState<'html' | 'css'>('html');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [templateToDelete, setTemplateToDelete] = useState<ReportTemplate | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const queryClient = useQueryClient();

  // Fetch templates from database
  const { data: templates, isLoading } = useQuery({
    queryKey: ['report-templates'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('report_templates')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as ReportTemplate[];
    }
  });

  // Create mutation
  const createMutation = useMutation({
    mutationFn: async (newTemplate: {
      template_key: string;
      template_name: string;
      template_category: string;
      template_description?: string;
      template_html: string;
      template_css?: string;
      is_active?: boolean;
      available_variables?: Record<string, string>;
    }) => {
      const { data, error } = await supabase
        .from('report_templates')
        .insert([newTemplate])
        .select()
        .single();
      
      if (error) throw error;
      return data as unknown as ReportTemplate;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['report-templates'] });
      setSelectedTemplate(data);
      setIsEditing(true);
      toast.success('Template created successfully');
    },
    onError: (error) => {
      toast.error(`Failed to create template: ${error.message}`);
    }
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async (template: ReportTemplate) => {
      const { data, error } = await supabase
        .from('report_templates')
        .update({
          template_name: template.template_name,
          template_description: template.template_description,
          template_html: template.template_html,
          template_css: template.template_css,
          is_active: template.is_active,
          available_variables: template.available_variables,
          version: template.version + 1
        })
        .eq('id', template.id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['report-templates'] });
      setIsEditing(false);
      setSelectedTemplate(null);
      toast.success('Template updated successfully');
    },
    onError: (error) => {
      toast.error(`Failed to update template: ${error.message}`);
    }
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('report_templates')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['report-templates'] });
      setDeleteDialogOpen(false);
      setTemplateToDelete(null);
      toast.success('Template deleted successfully');
    },
    onError: (error) => {
      toast.error(`Failed to delete template: ${error.message}`);
    }
  });

  const getTemplatesByCategory = (category: string) => {
    return templates?.filter(t => t.template_category === category) || [];
  };

  const handleEditTemplate = (template: ReportTemplate) => {
    setSelectedTemplate(template);
    setIsEditing(true);
    setEditorTab('html');
  };

  const handleSaveTemplate = () => {
    if (selectedTemplate) {
      updateMutation.mutate(selectedTemplate);
    }
  };

  const handleCreateTemplate = () => {
    const timestamp = Date.now();
    createMutation.mutate({
      template_key: `${activeTab}_template_${timestamp}`,
      template_name: `New ${activeTab} Template`,
      template_category: activeTab,
      template_description: 'New template description',
      template_html: '# New Template\n\nTemplate content goes here...',
      template_css: '/* Custom CSS styles */\n\n.report-container {\n  font-family: sans-serif;\n}',
      is_active: false,
      available_variables: {
        product_name: 'Product name',
        analysis_date: 'Analysis date',
        report_id: 'Unique report ID'
      }
    });
  };

  const handleDeleteClick = (template: ReportTemplate, e: React.MouseEvent) => {
    e.stopPropagation();
    setTemplateToDelete(template);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (templateToDelete) {
      deleteMutation.mutate(templateToDelete.id);
    }
  };

  const handleCategoryChange = (value: string) => {
    setActiveTab(value);
    setCurrentPage(1);
  };

  // Pagination
  const categoryTemplates = getTemplatesByCategory(activeTab);
  const totalPages = Math.ceil(categoryTemplates.length / ITEMS_PER_PAGE);
  const paginatedTemplates = categoryTemplates.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-10 w-32" />
        </div>
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-96" />
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {[1, 2, 3].map(i => (
                <Skeleton key={i} className="h-24 w-full" />
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end items-center">
        <Button onClick={handleCreateTemplate} disabled={createMutation.isPending}>
          {createMutation.isPending ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Plus className="mr-2 h-4 w-4" />
          )}
          New Template
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <FileText className="mr-2 h-5 w-5" />
            Report Templates
          </CardTitle>
          <CardDescription>
            Manage report templates for different analysis categories.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={handleCategoryChange}>
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="medicine">Medicine</TabsTrigger>
              <TabsTrigger value="cosmetic">Cosmetic</TabsTrigger>
              <TabsTrigger value="skin">Skin</TabsTrigger>
              <TabsTrigger value="hair">Hair</TabsTrigger>
            </TabsList>

            {['medicine', 'cosmetic', 'skin', 'hair'].map((category) => (
              <TabsContent key={category} value={category}>
                <div className="space-y-4">
                  <div className="grid gap-4">
                    {paginatedTemplates.map((template) => (
                      <Card key={template.id} className="cursor-pointer hover:bg-muted/50">
                        <CardContent className="p-4">
                          <div className="flex justify-between items-start">
                            <div className="flex-1" onClick={() => handleEditTemplate(template)}>
                              <div className="flex items-center space-x-2 mb-2">
                                <h3 className="font-semibold">{template.template_name}</h3>
                                <Badge variant={template.is_active ? "default" : "secondary"}>
                                  {template.is_active ? "Active" : "Draft"}
                                </Badge>
                                <Badge variant="outline">v{template.version}</Badge>
                              </div>
                              <p className="text-sm text-muted-foreground">{template.template_description}</p>
                            </div>
                            <div className="flex space-x-2">
                              <Button 
                                variant="ghost" 
                                size="sm"
                                onClick={() => handleEditTemplate(template)}
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="sm"
                                onClick={(e) => handleDeleteClick(template, e)}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                    
                    {categoryTemplates.length === 0 && (
                      <div className="text-center py-8 text-muted-foreground">
                        No templates found for {category} category.
                        <br />
                        <Button 
                          variant="outline" 
                          className="mt-2"
                          onClick={handleCreateTemplate}
                        >
                          Create First Template
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Pagination */}
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between border-t pt-4">
                      <div className="text-sm text-muted-foreground">
                        Showing {((currentPage - 1) * ITEMS_PER_PAGE) + 1} to {Math.min(currentPage * ITEMS_PER_PAGE, categoryTemplates.length)} of {categoryTemplates.length}
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                          disabled={currentPage === 1}
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <span className="text-sm">Page {currentPage} of {totalPages}</span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                          disabled={currentPage === totalPages}
                        >
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>

      {/* Template Editor */}
      {isEditing && selectedTemplate && (
        <Card>
          <CardHeader>
            <CardTitle>Edit Template: {selectedTemplate.template_name}</CardTitle>
            <CardDescription>
              Modify the template structure and content. Use {"{{variable_name}}"} for dynamic content.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium mb-2 block">Template Name</label>
                <Input
                  value={selectedTemplate.template_name}
                  onChange={(e) => setSelectedTemplate(prev => prev ? {...prev, template_name: e.target.value} : null)}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-2 block">Description</label>
                <Input
                  value={selectedTemplate.template_description || ''}
                  onChange={(e) => setSelectedTemplate(prev => prev ? {...prev, template_description: e.target.value} : null)}
                />
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <Switch
                checked={selectedTemplate.is_active}
                onCheckedChange={(checked) => setSelectedTemplate(prev => prev ? {...prev, is_active: checked} : null)}
              />
              <label className="text-sm font-medium">Active</label>
            </div>

            {/* Editor Tabs for HTML/CSS */}
            <Tabs value={editorTab} onValueChange={(v) => setEditorTab(v as 'html' | 'css')}>
              <TabsList>
                <TabsTrigger value="html">HTML Template</TabsTrigger>
                <TabsTrigger value="css">CSS Styles</TabsTrigger>
              </TabsList>
              <TabsContent value="html">
                <Textarea
                  value={selectedTemplate.template_html}
                  onChange={(e) => setSelectedTemplate(prev => prev ? {...prev, template_html: e.target.value} : null)}
                  className="min-h-[400px] font-mono text-sm"
                  placeholder="Enter template content with {{variables}}..."
                />
              </TabsContent>
              <TabsContent value="css">
                <Textarea
                  value={selectedTemplate.template_css || ''}
                  onChange={(e) => setSelectedTemplate(prev => prev ? {...prev, template_css: e.target.value} : null)}
                  className="min-h-[400px] font-mono text-sm"
                  placeholder="/* Enter CSS styles */"
                />
              </TabsContent>
            </Tabs>

            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={() => { setIsEditing(false); setSelectedTemplate(null); }}>
                Cancel
              </Button>
              <Button onClick={handleSaveTemplate} disabled={updateMutation.isPending}>
                {updateMutation.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="mr-2 h-4 w-4" />
                )}
                Save Template
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Dynamic Variables from Selected Template */}
      {selectedTemplate?.available_variables && Object.keys(selectedTemplate.available_variables).length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Template Variables</CardTitle>
            <CardDescription>
              Variables available for this template.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Object.entries(selectedTemplate.available_variables).map(([key, description]) => (
                <div key={key} className="flex items-start gap-2">
                  <code className="bg-muted px-2 py-1 rounded text-sm">{`{{${key}}}`}</code>
                  <span className="text-sm text-muted-foreground">{description as string}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Available Variables</CardTitle>
            <CardDescription>
              Use these variables in your templates.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h4 className="font-semibold mb-3">Common Variables:</h4>
                <div className="space-y-2 text-sm">
                  <div><code className="bg-muted px-2 py-0.5 rounded">{"{{product_name}}"}</code> - Product name</div>
                  <div><code className="bg-muted px-2 py-0.5 rounded">{"{{analysis_date}}"}</code> - Analysis date</div>
                  <div><code className="bg-muted px-2 py-0.5 rounded">{"{{report_id}}"}</code> - Unique report ID</div>
                  <div><code className="bg-muted px-2 py-0.5 rounded">{"{{user_name}}"}</code> - User name</div>
                  <div><code className="bg-muted px-2 py-0.5 rounded">{"{{safety_score}}"}</code> - Overall safety score</div>
                </div>
              </div>
              <div>
                <h4 className="font-semibold mb-3">Category-Specific:</h4>
                <div className="space-y-2 text-sm">
                  <div><code className="bg-muted px-2 py-0.5 rounded">{"{{ingredients}}"}</code> - Ingredient list</div>
                  <div><code className="bg-muted px-2 py-0.5 rounded">{"{{warnings}}"}</code> - Safety warnings</div>
                  <div><code className="bg-muted px-2 py-0.5 rounded">{"{{recommendations}}"}</code> - Usage recommendations</div>
                  <div><code className="bg-muted px-2 py-0.5 rounded">{"{{skin_type}}"}</code> - Recommended skin type</div>
                  <div><code className="bg-muted px-2 py-0.5 rounded">{"{{contraindications}}"}</code> - Medical contraindications</div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Template</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{templateToDelete?.template_name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground">
              {deleteMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ReportTemplateManagement;
