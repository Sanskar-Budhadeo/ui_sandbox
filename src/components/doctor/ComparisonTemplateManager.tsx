import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Plus, Edit2, Trash2, Settings, Eye, Star } from 'lucide-react';
import { parseJsonConfig } from '@/lib/jsonValidation';

interface ComparisonTemplate {
  id: string;
  template_name: string;
  template_description: string;
  analysis_type: 'hair' | 'skin' | 'facial';
  metrics_config: any;
  comparison_criteria: any;
  report_format: any;
  is_active: boolean;
  is_default: boolean;
  created_at: string;
}

export const ComparisonTemplateManager: React.FC = () => {
  const { user } = useDoctorAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<ComparisonTemplate | null>(null);
  const [formData, setFormData] = useState({
    template_name: '',
    template_description: '',
    analysis_type: 'hair' as 'hair' | 'skin' | 'facial',
    metrics_config: '{}',
    comparison_criteria: '{}',
    report_format: '{}',
    is_active: true,
    is_default: false
  });

  // Fetch templates
  const { data: templates, isLoading } = useQuery({
    queryKey: ['comparison-templates', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from('comparison_templates')
        .select('*')
        .eq('doctor_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as ComparisonTemplate[];
    }
  });

  // Create/Update template
  const saveTemplate = useMutation({
    mutationFn: async (templateData: any) => {
      if (!user?.id) throw new Error('User not authenticated');

      const payload = {
        ...templateData,
        doctor_id: user.id,
        metrics_config: parseJsonConfig(templateData.metrics_config, 'Metrics config'),
        comparison_criteria: parseJsonConfig(templateData.comparison_criteria, 'Comparison criteria'),
        report_format: parseJsonConfig(templateData.report_format, 'Report format')
      };

      if (editingTemplate) {
        const { data, error } = await supabase
          .from('comparison_templates')
          .update(payload)
          .eq('id', editingTemplate.id)
          .eq('doctor_id', user.id)
          .select()
          .single();

        if (error) throw error;
        return data;
      } else {
        const { data, error } = await supabase
          .from('comparison_templates')
          .insert(payload)
          .select()
          .single();

        if (error) throw error;
        return data;
      }
    },
    onSuccess: () => {
      toast({
        title: "Template Saved",
        description: `Template ${editingTemplate ? 'updated' : 'created'} successfully.`,
      });
      queryClient.invalidateQueries({ queryKey: ['comparison-templates'] });
      setIsDialogOpen(false);
      resetForm();
    },
    onError: (error) => {
      toast({
        title: "Save Failed",
        description: error instanceof Error ? error.message : "Failed to save template. Please try again.",
        variant: "destructive",
      });
      console.error('Error saving template:', error);
    }
  });

  // Delete template
  const deleteTemplate = useMutation({
    mutationFn: async (id: string) => {
      if (!user?.id) throw new Error('User not authenticated');
      const { error } = await supabase
        .from('comparison_templates')
        .delete()
        .eq('id', id).eq('doctor_id', user.id);

      if (error) throw error;
    },
    onSuccess: () => {
      toast({
        title: "Template Deleted",
        description: "Template has been removed successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ['comparison-templates'] });
    },
    onError: (error) => {
      toast({
        title: "Delete Failed",
        description: "Failed to delete template. Please try again.",
        variant: "destructive",
      });
      console.error('Error deleting template:', error);
    }
  });

  // Toggle default template
  const toggleDefault = useMutation({
    mutationFn: async (template: ComparisonTemplate) => {
      if (!user?.id) throw new Error('User not authenticated');
      // First, remove default from all templates of the same type
      const { error: resetError } = await supabase
        .from('comparison_templates')
        .update({ is_default: false })
        .eq('analysis_type', template.analysis_type).eq('doctor_id', user.id);
      if (resetError) throw resetError;

      // Then set this template as default
      const { error } = await supabase
        .from('comparison_templates')
        .update({ is_default: !template.is_default })
        .eq('id', template.id).eq('doctor_id', user.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comparison-templates'] });
    }
  });

  const resetForm = () => {
    setFormData({
      template_name: '',
      template_description: '',
      analysis_type: 'hair',
      metrics_config: '{}',
      comparison_criteria: '{}',
      report_format: '{}',
      is_active: true,
      is_default: false
    });
    setEditingTemplate(null);
  };

  const handleEdit = (template: ComparisonTemplate) => {
    setEditingTemplate(template);
    setFormData({
      template_name: template.template_name,
      template_description: template.template_description || '',
      analysis_type: template.analysis_type,
      metrics_config: JSON.stringify(template.metrics_config, null, 2),
      comparison_criteria: JSON.stringify(template.comparison_criteria, null, 2),
      report_format: JSON.stringify(template.report_format, null, 2),
      is_active: template.is_active,
      is_default: template.is_default
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveTemplate.mutate(formData);
  };

  const getAnalysisTypeColor = (type: string) => {
    switch (type) {
      case 'hair': return 'bg-category-hair-light text-category-hair';
      case 'skin': return 'bg-category-skin-light text-category-skin';
      case 'facial': return 'bg-category-cosmetic-light text-category-cosmetic';
      default: return 'bg-gray-100 text-gray-600';
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Settings className="w-6 h-6 text-primary" />
              Comparison Templates
            </CardTitle>
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={resetForm} className="bg-primary hover:bg-primary/90">
                  <Plus className="w-4 h-4 mr-2" />
                  New Template
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>
                    {editingTemplate ? 'Edit Template' : 'Create New Template'}
                  </DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="template_name">Template Name</Label>
                      <Input
                        id="template_name"
                        value={formData.template_name}
                        onChange={(e) => setFormData({ ...formData, template_name: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="analysis_type">Analysis Type</Label>
                      <Select
                        value={formData.analysis_type}
                        onValueChange={(value: 'hair' | 'skin' | 'facial') => 
                          setFormData({ ...formData, analysis_type: value })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="hair">Hair Analysis</SelectItem>
                          <SelectItem value="skin">Face Analysis</SelectItem>
                          <SelectItem value="facial">Facial Analysis</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="template_description">Description</Label>
                    <Textarea
                      id="template_description"
                      value={formData.template_description}
                      onChange={(e) => setFormData({ ...formData, template_description: e.target.value })}
                    />
                  </div>

                  <div>
                    <Label htmlFor="metrics_config">Metrics Configuration (JSON)</Label>
                    <Textarea
                      id="metrics_config"
                      value={formData.metrics_config}
                      onChange={(e) => setFormData({ ...formData, metrics_config: e.target.value })}
                      className="font-mono text-sm"
                      rows={4}
                    />
                  </div>

                  <div>
                    <Label htmlFor="comparison_criteria">Comparison Criteria (JSON)</Label>
                    <Textarea
                      id="comparison_criteria"
                      value={formData.comparison_criteria}
                      onChange={(e) => setFormData({ ...formData, comparison_criteria: e.target.value })}
                      className="font-mono text-sm"
                      rows={4}
                    />
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="flex items-center space-x-2">
                      <Switch
                        id="is_active"
                        checked={formData.is_active}
                        onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                      />
                      <Label htmlFor="is_active">Active</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Switch
                        id="is_default"
                        checked={formData.is_default}
                        onCheckedChange={(checked) => setFormData({ ...formData, is_default: checked })}
                      />
                      <Label htmlFor="is_default">Default Template</Label>
                    </div>
                  </div>

                  <div className="flex gap-2 justify-end">
                    <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={saveTemplate.isPending}>
                      {saveTemplate.isPending ? 'Saving...' : 'Save Template'}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
      </Card>

      {/* Templates List */}
      <div className="grid gap-4">
        {templates?.map((template) => (
          <Card key={template.id}>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="font-semibold">{template.template_name}</h3>
                    <Badge className={getAnalysisTypeColor(template.analysis_type)}>
                      {template.analysis_type}
                    </Badge>
                    {template.is_default && (
                      <Badge variant="outline" className="text-yellow-600 border-yellow-600">
                        <Star className="w-3 h-3 mr-1" />
                        Default
                      </Badge>
                    )}
                    {!template.is_active && (
                      <Badge variant="outline" className="text-gray-500">
                        Inactive
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-gray-600 mb-2">{template.template_description}</p>
                  <p className="text-xs text-gray-500">
                    Created: {new Date(template.created_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => toggleDefault.mutate(template)}
                    disabled={toggleDefault.isPending}
                  >
                    <Star className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleEdit(template)}
                  >
                    <Edit2 className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => deleteTemplate.mutate(template.id)}
                    disabled={deleteTemplate.isPending}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        {templates?.length === 0 && (
          <Card>
            <CardContent className="py-12 text-center">
              <Settings className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No Templates Yet</h3>
              <p className="text-gray-600">Create your first comparison template to get started.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};