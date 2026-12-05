import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FileText, Plus, Edit, Trash2, Settings, Clock } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';

interface SessionTemplate {
  id: string;
  template_name: string;
  template_description: string;
  required_analyses: string[];
  follow_up_interval_days: number;
  template_settings: any;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export function SessionTemplateManager() {
  const { user } = useDoctorAuth();
  const [templates, setTemplates] = useState<SessionTemplate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<SessionTemplate | null>(null);
  
  // Form state
  const [templateName, setTemplateName] = useState('');
  const [templateDescription, setTemplateDescription] = useState('');
  const [requiredAnalyses, setRequiredAnalyses] = useState<string[]>([]);
  const [followUpInterval, setFollowUpInterval] = useState(30);
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (user?.id) {
      loadTemplates();
    }
  }, [user?.id]);

  const loadTemplates = async () => {
    try {
      const { data, error } = await supabase
        .from('session_templates')
        .select('*')
        .eq('doctor_id', user?.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      // Process the data to ensure required_analyses is always an array
      const processedTemplates = (data || []).map(template => ({
        ...template,
        required_analyses: Array.isArray(template.required_analyses) 
          ? template.required_analyses.filter(item => typeof item === 'string') as string[]
          : []
      }));
      
      setTemplates(processedTemplates);
    } catch (error) {
      console.error('Error loading templates:', error);
      toast.error('Failed to load templates');
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setTemplateName('');
    setTemplateDescription('');
    setRequiredAnalyses([]);
    setFollowUpInterval(30);
    setIsActive(true);
    setEditingTemplate(null);
    setShowCreateForm(false);
  };

  const handleCreateTemplate = async () => {
    if (!templateName.trim()) {
      toast.error('Please enter a template name');
      return;
    }

    try {
      const { error } = await supabase
        .from('session_templates')
        .insert({
          doctor_id: user?.id,
          template_name: templateName,
          template_description: templateDescription,
          required_analyses: requiredAnalyses,
          follow_up_interval_days: followUpInterval,
          template_settings: {},
          is_active: isActive
        });

      if (error) throw error;

      toast.success('Template created successfully');
      resetForm();
      loadTemplates();
    } catch (error) {
      console.error('Error creating template:', error);
      toast.error('Failed to create template');
    }
  };

  const handleUpdateTemplate = async () => {
    if (!editingTemplate || !templateName.trim()) return;

    try {
      const { error } = await supabase
        .from('session_templates')
        .update({
          template_name: templateName,
          template_description: templateDescription,
          required_analyses: requiredAnalyses,
          follow_up_interval_days: followUpInterval,
          is_active: isActive
        })
        .eq('id', editingTemplate.id);

      if (error) throw error;

      toast.success('Template updated successfully');
      resetForm();
      loadTemplates();
    } catch (error) {
      console.error('Error updating template:', error);
      toast.error('Failed to update template');
    }
  };

  const handleDeleteTemplate = async (templateId: string) => {
    if (!confirm('Are you sure you want to delete this template?')) return;

    try {
      const { error } = await supabase
        .from('session_templates')
        .delete()
        .eq('id', templateId);

      if (error) throw error;

      toast.success('Template deleted successfully');
      loadTemplates();
    } catch (error) {
      console.error('Error deleting template:', error);
      toast.error('Failed to delete template');
    }
  };

  const startEditing = (template: SessionTemplate) => {
    setEditingTemplate(template);
    setTemplateName(template.template_name);
    setTemplateDescription(template.template_description || '');
    setRequiredAnalyses(template.required_analyses || []);
    setFollowUpInterval(template.follow_up_interval_days);
    setIsActive(template.is_active);
    setShowCreateForm(true);
  };

  const toggleAnalysis = (analysis: string) => {
    setRequiredAnalyses(prev =>
      prev.includes(analysis)
        ? prev.filter(a => a !== analysis)
        : [...prev, analysis]
    );
  };

  const analysisOptions = [
    'skin_analysis',
    'hair_analysis',
    'facial_analysis',
    'targeted_analysis'
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center">
                <FileText className="w-5 h-5 mr-2" />
                Session Templates
              </CardTitle>
              <CardDescription>
                Create and manage reusable session templates for consistent workflows
              </CardDescription>
            </div>
            <Button onClick={() => setShowCreateForm(true)} disabled={showCreateForm}>
              <Plus className="w-4 h-4 mr-2" />
              Create Template
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {showCreateForm && (
            <Card className="mb-6">
              <CardHeader>
                <CardTitle>
                  {editingTemplate ? 'Edit Template' : 'Create New Template'}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="template-name">Template Name</Label>
                  <Input
                    id="template-name"
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                    placeholder="Enter template name"
                  />
                </div>

                <div>
                  <Label htmlFor="template-description">Description</Label>
                  <Textarea
                    id="template-description"
                    value={templateDescription}
                    onChange={(e) => setTemplateDescription(e.target.value)}
                    placeholder="Describe the purpose and use case for this template"
                    rows={3}
                  />
                </div>

                <div>
                  <Label>Required Analyses</Label>
                  <div className="grid grid-cols-2 gap-2 mt-2">
                    {analysisOptions.map(analysis => (
                      <div key={analysis} className="flex items-center space-x-2">
                        <Switch
                          checked={requiredAnalyses.includes(analysis)}
                          onCheckedChange={() => toggleAnalysis(analysis)}
                        />
                        <Label className="text-sm capitalize">
                          {analysis.replace('_', ' ')}
                        </Label>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <Label htmlFor="follow-up-interval">Follow-up Interval (days)</Label>
                  <Select 
                    value={followUpInterval.toString()} 
                    onValueChange={(value) => setFollowUpInterval(parseInt(value))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select interval" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="7">7 days</SelectItem>
                      <SelectItem value="14">14 days</SelectItem>
                      <SelectItem value="30">30 days</SelectItem>
                      <SelectItem value="60">60 days</SelectItem>
                      <SelectItem value="90">90 days</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center space-x-2">
                  <Switch
                    checked={isActive}
                    onCheckedChange={setIsActive}
                  />
                  <Label>Active Template</Label>
                </div>

                <div className="flex space-x-2">
                  <Button onClick={editingTemplate ? handleUpdateTemplate : handleCreateTemplate}>
                    {editingTemplate ? 'Update Template' : 'Create Template'}
                  </Button>
                  <Button variant="outline" onClick={resetForm}>
                    Cancel
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {templates.map((template) => (
              <Card key={template.id} className="hover:shadow-lg transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg">{template.template_name}</CardTitle>
                      <CardDescription className="mt-1">
                        {template.template_description || 'No description'}
                      </CardDescription>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Badge variant={template.is_active ? "default" : "secondary"}>
                        {template.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center text-sm text-gray-600">
                    <Clock className="w-4 h-4 mr-2" />
                    Follow-up: {template.follow_up_interval_days} days
                  </div>
                  
                  {template.required_analyses.length > 0 && (
                    <div>
                      <p className="text-sm font-medium mb-2">Required Analyses:</p>
                      <div className="flex flex-wrap gap-1">
                        {template.required_analyses.map((analysis) => (
                          <Badge key={analysis} variant="outline" className="text-xs">
                            {analysis.replace('_', ' ')}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  <div className="flex space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => startEditing(template)}
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDeleteTemplate(template.id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {templates.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              <FileText className="w-16 h-16 mx-auto mb-4 text-gray-400" />
              <p>No session templates created yet</p>
              <p className="text-sm">Create your first template to standardize your workflow</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}