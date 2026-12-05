import { DiagnosisPicker } from '@/shared/components/prescriptions/DiagnosisPicker';
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Loader2, FileText, Sparkles, X, Building2, Star, Check, Copy, ArrowUp } from 'lucide-react';
import { Switch } from "@/components/ui/switch";
import { Json } from '@/integrations/supabase/types';
import { OwnershipBadge, getOwnershipLevel } from '@/components/shared/OwnershipBadge';

interface TemplateMedication {
  medication_id?: string;
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  route?: string;
  instructions?: string;
}

interface PrescriptionTemplate {
  id: string;
  template_name: string;
  description?: string | null;
  condition_keywords?: string[] | null;
  medications?: TemplateMedication[] | null;
  instructions?: string | null;
  special_notes?: string | null;
  follow_up_instructions?: string | null;
  doctor_id?: string | null;
  clinic_id?: string | null;
  is_system_template: boolean;
  is_ai_generated: boolean;
  usage_count: number;
  is_default_for_condition?: boolean;
  default_condition_name?: string | null;
}

interface Medication {
  id: string;
  name: string;
  default_dosage?: string;
  default_frequency?: string;
  default_duration?: string;
  route?: string;
  instructions?: string;
}

interface PrescriptionTemplatesProps {
  doctorId: string;
  clinicId?: string;
  branchId?: string | null;
}

export const PrescriptionTemplates: React.FC<PrescriptionTemplatesProps> = ({ doctorId, clinicId, branchId }) => {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isAiDialogOpen, setIsAiDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<PrescriptionTemplate | null>(null);
  const [aiPrompt, setAiPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeTab, setActiveTab] = useState('my-templates');

  // Form state
  const [formData, setFormData] = useState({
    template_name: '',
    description: '',
    condition_keywords: '',
    medications: [] as TemplateMedication[],
    instructions: '',
    special_notes: '',
    follow_up_instructions: '',
    is_default_for_condition: false,
    default_condition_name: ''
  });

  // Fetch templates (clinic-level when clinicId provided)
  const { data: myTemplates, isLoading: loadingMyTemplates } = useQuery({
    queryKey: ['prescription-templates', clinicId ? 'clinic-admin' : 'doctor', clinicId || doctorId, branchId],
    queryFn: async () => {
      let query = supabase
        .from('prescription_templates')
        .select('*')
        .eq('is_active', true)
        .order('usage_count', { ascending: false });
      
      if (clinicId) {
        query = query.eq('clinic_id', clinicId).is('doctor_id', null);
        if (branchId) {
          query = query.or(`branch_id.eq.${branchId},branch_id.is.null`);
        }
      } else {
        query = query.eq('doctor_id', doctorId);
      }
      
      const { data, error } = await query;
      if (error) throw error;
      return data.map(t => ({
        ...t,
        medications: Array.isArray(t.medications) ? t.medications as unknown as TemplateMedication[] : []
      })) as unknown as PrescriptionTemplate[];
    }
  });

  // Fetch system templates
  const { data: systemTemplates, isLoading: loadingSystemTemplates } = useQuery({
    queryKey: ['prescription-templates', 'system'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('prescription_templates')
        .select('*')
        .eq('is_system_template', true)
        .eq('is_active', true)
        .order('template_name');
      
      if (error) throw error;
      return data.map(t => ({
        ...t,
        medications: Array.isArray(t.medications) ? t.medications as unknown as TemplateMedication[] : []
      })) as unknown as PrescriptionTemplate[];
    }
  });

  // Fetch doctor's medications for adding to templates
  const { data: availableMedications } = useQuery({
    queryKey: ['medications', doctorId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('medications')
        .select('*')
        .or(`doctor_id.eq.${doctorId},doctor_id.is.null`)
        .eq('is_active', true)
        .order('name');
      
      if (error) throw error;
      return data as Medication[];
    }
  });

  const createMutation = useMutation({
    mutationFn: async (template: {
      template_name: string;
      description?: string | null;
      condition_keywords?: string[] | null;
      medications?: Json | null;
      instructions?: string | null;
      special_notes?: string | null;
      follow_up_instructions?: string | null;
      is_ai_generated?: boolean;
      ai_prompt_used?: string | null;
    }) => {
      const insertData = clinicId
        ? { ...template, clinic_id: clinicId, is_active: true, is_system_template: false, branch_id: branchId || null }
        : { ...template, doctor_id: doctorId, is_active: true, is_system_template: false };
      const { data, error } = await supabase
        .from('prescription_templates')
        .insert([insertData])
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prescription-templates'] });
      toast.success('Template created successfully');
      resetForm();
      setIsDialogOpen(false);
    },
    onError: (error) => {
      console.error('Error creating template:', error);
      toast.error('Failed to create template');
    }
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...updates }: { 
      id: string;
      template_name?: string;
      description?: string | null;
      condition_keywords?: string[] | null;
      medications?: Json | null;
      instructions?: string | null;
      special_notes?: string | null;
      follow_up_instructions?: string | null;
    }) => {
      const { data, error } = await supabase
        .from('prescription_templates')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prescription-templates'] });
      toast.success('Template updated successfully');
      resetForm();
      setIsDialogOpen(false);
      setEditingTemplate(null);
    },
    onError: (error) => {
      console.error('Error updating template:', error);
      toast.error('Failed to update template');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('prescription_templates')
        .update({ is_active: false })
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prescription-templates'] });
      toast.success('Template deleted successfully');
    },
    onError: (error) => {
      console.error('Error deleting template:', error);
      toast.error('Failed to delete template');
    }
  });

  const resetForm = () => {
    setFormData({
      template_name: '',
      description: '',
      condition_keywords: '',
      medications: [],
      instructions: '',
      special_notes: '',
      follow_up_instructions: '',
      is_default_for_condition: false,
      default_condition_name: ''
    });
  };

  const openEditDialog = (template: PrescriptionTemplate) => {
    setEditingTemplate(template);
    setFormData({
      template_name: template.template_name || '',
      description: template.description || '',
      condition_keywords: template.condition_keywords?.join(', ') || '',
      medications: template.medications || [],
      instructions: template.instructions || '',
      special_notes: template.special_notes || '',
      follow_up_instructions: template.follow_up_instructions || '',
      is_default_for_condition: template.is_default_for_condition || false,
      default_condition_name: template.default_condition_name || ''
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.template_name.trim()) {
      toast.error('Template name is required');
      return;
    }

    if (formData.is_default_for_condition && !formData.default_condition_name.trim()) {
      toast.error('Please specify a condition name for the default template');
      return;
    }

    const templateData = {
      template_name: formData.template_name.trim(),
      description: formData.description.trim() || null,
      condition_keywords: formData.condition_keywords ? formData.condition_keywords.split(',').map(s => s.trim().toLowerCase()).filter(Boolean) : null,
      medications: formData.medications.length > 0 ? formData.medications as unknown as Json : null,
      instructions: formData.instructions.trim() || null,
      special_notes: formData.special_notes.trim() || null,
      follow_up_instructions: formData.follow_up_instructions.trim() || null,
      is_default_for_condition: formData.is_default_for_condition,
      default_condition_name: formData.is_default_for_condition ? formData.default_condition_name.trim().toLowerCase() : null
    };

    if (editingTemplate) {
      updateMutation.mutate({ id: editingTemplate.id, ...templateData });
    } else {
      createMutation.mutate(templateData);
    }
  };

  const addMedicationToTemplate = (medication: Medication) => {
    const newMed: TemplateMedication = {
      medication_id: medication.id,
      name: medication.name,
      dosage: medication.default_dosage || '',
      frequency: medication.default_frequency || '',
      duration: medication.default_duration || '',
      route: medication.route || '',
      instructions: medication.instructions || ''
    };
    setFormData(prev => ({
      ...prev,
      medications: [...prev.medications, newMed]
    }));
  };

  const removeMedicationFromTemplate = (index: number) => {
    setFormData(prev => ({
      ...prev,
      medications: prev.medications.filter((_, i) => i !== index)
    }));
  };

  const updateMedicationInTemplate = (index: number, field: keyof TemplateMedication, value: string) => {
    setFormData(prev => ({
      ...prev,
      medications: prev.medications.map((med, i) => 
        i === index ? { ...med, [field]: value } : med
      )
    }));
  };

  const handleAiGenerate = async () => {
    if (!aiPrompt.trim()) {
      toast.error('Please enter a condition to generate template for');
      return;
    }

    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-prescription-template', {
        body: { condition: aiPrompt, doctorId, clinicId },
      });
      if (error) throw error;
      if (!data?.template) throw new Error(data?.error || 'No template was generated');
      const templateResult = data.template;

      setFormData({
        template_name: templateResult.template_name || `${aiPrompt} Protocol`,
        description: templateResult.description || '',
        condition_keywords: aiPrompt.toLowerCase(),
        medications: templateResult.medications || [],
        instructions: templateResult.instructions || '',
        special_notes: templateResult.special_notes || '',
        follow_up_instructions: templateResult.follow_up_instructions || '',
        is_default_for_condition: false,
        default_condition_name: ''
      });
      setIsAiDialogOpen(false);
      setIsDialogOpen(true);
      toast.success('Template generated! Review and save.');
    } catch (error) {
      console.error('Error generating template:', error);
      toast.error('Failed to generate template');
    } finally {
      setIsGenerating(false);
      setAiPrompt('');
    }
  };

  const copySystemTemplate = (template: PrescriptionTemplate) => {
    setFormData({
      template_name: `${template.template_name} (Copy)`,
      description: template.description || '',
      condition_keywords: template.condition_keywords?.join(', ') || '',
      medications: template.medications || [],
      instructions: template.instructions || '',
      special_notes: template.special_notes || '',
      follow_up_instructions: template.follow_up_instructions || '',
      is_default_for_condition: false,
      default_condition_name: ''
    });
    setIsDialogOpen(true);
  };

  const isClinicAdmin = !!clinicId;

  const handlePromote = async (template: PrescriptionTemplate, targetLevel: 'branch' | 'clinic') => {
    try {
      const { id, usage_count, is_system_template, is_ai_generated, ...rest } = template;
      const promoted: any = {
        ...rest,
        doctor_id: null,
        branch_id: targetLevel === 'branch' ? (branchId || null) : null,
        clinic_id: clinicId || rest.clinic_id,
        is_active: true,
        is_system_template: false,
        usage_count: 0,
        medications: rest.medications as unknown as Json,
      };
      const { error } = await supabase.from('prescription_templates').insert([promoted]);
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ['prescription-templates'] });
      toast.success(`Template promoted to ${targetLevel} level`);
    } catch { toast.error('Failed to promote template'); }
  };

  const handleClone = async (template: PrescriptionTemplate) => {
    try {
      const { id, usage_count, is_system_template, is_ai_generated, ...rest } = template;
      const cloned: any = {
        ...rest,
        doctor_id: doctorId,
        branch_id: null,
        is_active: true,
        is_system_template: false,
        usage_count: 0,
        medications: rest.medications as unknown as Json,
      };
      const { error } = await supabase.from('prescription_templates').insert([cloned]);
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ['prescription-templates'] });
      toast.success('Template cloned to your personal list');
    } catch { toast.error('Failed to clone template'); }
  };

  const TemplateTable = ({ templates, isSystem = false, showOwnership = false }: { templates: PrescriptionTemplate[], isSystem?: boolean, showOwnership?: boolean }) => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Default For</TableHead>
          <TableHead>Keywords</TableHead>
          <TableHead>Medications</TableHead>
          <TableHead>Usage</TableHead>
          {showOwnership && <TableHead>Level</TableHead>}
          <TableHead className="w-[120px]">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {templates.length === 0 ? (
          <TableRow>
            <TableCell colSpan={showOwnership ? 7 : 6} className="text-center text-muted-foreground py-8">
              No templates found
            </TableCell>
          </TableRow>
        ) : (
          templates.map((template) => {
            const level = getOwnershipLevel(template);
            const isOwn = level === 'doctor';
            return (
              <TableRow key={template.id}>
                <TableCell className="font-medium">
                  <div className="flex items-center gap-2">
                    {template.is_default_for_condition && (
                      <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
                    )}
                    {template.template_name}
                    {template.is_ai_generated && (
                      <Badge variant="outline" className="text-xs">
                        <Sparkles className="h-3 w-3 mr-1" />
                        AI
                      </Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  {template.is_default_for_condition && template.default_condition_name ? (
                    <Badge variant="secondary" className="text-xs capitalize">
                      {template.default_condition_name}
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground text-xs">-</span>
                  )}
                </TableCell>
                <TableCell className="max-w-[200px] truncate">{template.description || '-'}</TableCell>
                <TableCell>{template.medications?.length || 0}</TableCell>
                <TableCell>{template.usage_count}</TableCell>
                {showOwnership && (
                  <TableCell><OwnershipBadge level={level} /></TableCell>
                )}
                <TableCell>
                  <div className="flex gap-1">
                    {isSystem ? (
                      <Button variant="ghost" size="sm" onClick={() => copySystemTemplate(template)}>
                        Copy
                      </Button>
                    ) : (
                      <>
                        {(isOwn || isClinicAdmin) && (
                          <>
                            <Button variant="ghost" size="icon" onClick={() => openEditDialog(template)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => deleteMutation.mutate(template.id)}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </>
                        )}
                        {!isClinicAdmin && !isOwn && (
                          <Button variant="ghost" size="icon" onClick={() => handleClone(template)} title="Clone to mine">
                            <Copy className="h-4 w-4" />
                          </Button>
                        )}
                        {isClinicAdmin && isOwn && (
                          <Button variant="ghost" size="icon" onClick={() => handlePromote(template, 'clinic')} title="Promote to clinic">
                            <ArrowUp className="h-4 w-4" />
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            );
          })
        )}
      </TableBody>
    </Table>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="h-5 w-5" />
          Prescription Templates
        </CardTitle>
        <CardDescription>
          Create reusable templates for common conditions
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-4">
            <TabsTrigger value="my-templates" className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              My Templates
            </TabsTrigger>
            <TabsTrigger value="system-templates" className="flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              System Templates
            </TabsTrigger>
          </TabsList>

          <TabsContent value="my-templates" className="space-y-4">
            <div className="flex gap-2">
              <Dialog open={isDialogOpen} onOpenChange={(open) => {
                setIsDialogOpen(open);
                if (!open) {
                  setEditingTemplate(null);
                  resetForm();
                }
              }}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Template
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>{editingTemplate ? 'Edit Template' : 'Create Prescription Template'}</DialogTitle>
                  </DialogHeader>
                  
                  <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="template_name">Template Name *</Label>
                        <Input
                          id="template_name"
                          value={formData.template_name}
                          onChange={(e) => setFormData({ ...formData, template_name: e.target.value })}
                          placeholder="e.g., Acne Grade 2 Treatment"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="condition_keywords">Condition Keywords (comma-separated)</Label>
                        <Input
                          id="condition_keywords"
                          value={formData.condition_keywords}
                          onChange={(e) => setFormData({ ...formData, condition_keywords: e.target.value })}
                          placeholder="e.g., acne, pimples, comedones"
                        />
                      </div>
                    </div>

                    {/* Default Template Settings */}
                    <div className="p-4 border rounded-lg bg-amber-50/50 dark:bg-amber-950/20 space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="space-y-1">
                          <Label htmlFor="is_default" className="flex items-center gap-2">
                            <Star className="h-4 w-4 text-amber-500" />
                            Set as Default Template
                          </Label>
                          <p className="text-xs text-muted-foreground">
                            Auto-populate this template when this condition is detected
                          </p>
                        </div>
                        <Switch
                          id="is_default"
                          checked={formData.is_default_for_condition}
                          onCheckedChange={(checked) => setFormData({ ...formData, is_default_for_condition: checked })}
                        />
                      </div>
                      
                      {formData.is_default_for_condition && (
                        <div className="space-y-2">
                          <Label htmlFor="default_condition">Condition Name *</Label>
                          <DiagnosisPicker onSelect={(name, code) => setFormData({ ...formData, default_condition_name: name, condition_keywords: [formData.condition_keywords, code].filter(Boolean).join(', ') })} />
                          <Input
                            id="default_condition_custom"
                            value={formData.default_condition_name}
                            onChange={(e) => setFormData({ ...formData, default_condition_name: e.target.value })}
                            placeholder="Or type a custom condition name..."
                            className="mt-2"
                          />
                          <p className="text-xs text-muted-foreground">
                            When AI detects this diagnosis, this template will auto-populate in Quick Rx
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="description">Description</Label>
                      <Textarea
                        id="description"
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        placeholder="Brief description of this template..."
                        rows={2}
                      />
                    </div>

                    {/* Medications Section */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <Label>Medications</Label>
                        <Select onValueChange={(value) => {
                          const med = availableMedications?.find(m => m.id === value);
                          if (med) addMedicationToTemplate(med);
                        }}>
                          <SelectTrigger className="w-[200px]">
                            <SelectValue placeholder="Add medication..." />
                          </SelectTrigger>
                          <SelectContent>
                            {availableMedications?.map(med => (
                              <SelectItem key={med.id} value={med.id}>{med.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      
                      {formData.medications.length > 0 && (
                        <div className="space-y-3">
                          {formData.medications.map((med, index) => (
                            <div key={index} className="flex gap-2 items-start p-3 border rounded-lg bg-muted/50">
                              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                                <Input
                                  value={med.name}
                                  onChange={(e) => updateMedicationInTemplate(index, 'name', e.target.value)}
                                  placeholder="Name"
                                />
                                <Input
                                  value={med.dosage}
                                  onChange={(e) => updateMedicationInTemplate(index, 'dosage', e.target.value)}
                                  placeholder="Dosage"
                                />
                                <Input
                                  value={med.frequency}
                                  onChange={(e) => updateMedicationInTemplate(index, 'frequency', e.target.value)}
                                  placeholder="Frequency"
                                />
                                <Input
                                  value={med.duration}
                                  onChange={(e) => updateMedicationInTemplate(index, 'duration', e.target.value)}
                                  placeholder="Duration"
                                />
                                <Input
                                  value={med.instructions || ''}
                                  onChange={(e) => updateMedicationInTemplate(index, 'instructions', e.target.value)}
                                  placeholder="Instructions"
                                />
                              </div>
                              <Button variant="ghost" size="icon" onClick={() => removeMedicationFromTemplate(index)}>
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="instructions">General Instructions</Label>
                      <Textarea
                        id="instructions"
                        value={formData.instructions}
                        onChange={(e) => setFormData({ ...formData, instructions: e.target.value })}
                        placeholder="General instructions for the patient..."
                        rows={3}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="special_notes">Special Notes</Label>
                        <Textarea
                          id="special_notes"
                          value={formData.special_notes}
                          onChange={(e) => setFormData({ ...formData, special_notes: e.target.value })}
                          placeholder="Any special notes..."
                          rows={2}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="follow_up">Follow-up Instructions</Label>
                        <Textarea
                          id="follow_up"
                          value={formData.follow_up_instructions}
                          onChange={(e) => setFormData({ ...formData, follow_up_instructions: e.target.value })}
                          placeholder="When to return, what to monitor..."
                          rows={2}
                        />
                      </div>
                    </div>
                  </div>

                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleSubmit} disabled={createMutation.isPending || updateMutation.isPending}>
                      {(createMutation.isPending || updateMutation.isPending) && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                      {editingTemplate ? 'Update' : 'Create'} Template
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <Dialog open={isAiDialogOpen} onOpenChange={setIsAiDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline">
                    <Sparkles className="h-4 w-4 mr-2" />
                    AI Generate
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Generate Template with AI</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label htmlFor="ai_prompt">Enter condition or diagnosis</Label>
                      <Input
                        id="ai_prompt"
                        value={aiPrompt}
                        onChange={(e) => setAiPrompt(e.target.value)}
                        placeholder="e.g., Acne grade 2, Fungal infection, Eczema"
                      />
                      <p className="text-xs text-muted-foreground">
                        AI will generate a prescription template with suggested medications, dosages, and instructions.
                      </p>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsAiDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleAiGenerate} disabled={isGenerating}>
                      {isGenerating && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                      Generate Template
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>

            {loadingMyTemplates ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : (
              <TemplateTable templates={myTemplates || []} />
            )}
          </TabsContent>

          <TabsContent value="system-templates" className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Pre-built templates for common conditions. Copy to customize for your practice.
            </p>
            
            {loadingSystemTemplates ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : (
              <TemplateTable templates={systemTemplates || []} isSystem />
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};

export default PrescriptionTemplates;
