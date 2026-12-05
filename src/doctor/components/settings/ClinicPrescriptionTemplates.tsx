import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Loader2, FileText, Star } from 'lucide-react';

interface PrescriptionTemplate {
  id: string;
  template_name: string;
  description?: string | null;
  condition_keywords?: string[] | null;
  instructions?: string | null;
  special_notes?: string | null;
  follow_up_instructions?: string | null;
  clinic_id?: string | null;
  is_system_template: boolean;
  is_ai_generated: boolean;
  usage_count: number;
  is_default_for_condition?: boolean;
  default_condition_name?: string | null;
}

interface ClinicPrescriptionTemplatesProps {
  clinicId: string;
}

export const ClinicPrescriptionTemplates: React.FC<ClinicPrescriptionTemplatesProps> = ({ clinicId }) => {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<PrescriptionTemplate | null>(null);

  const [formData, setFormData] = useState({
    template_name: '',
    description: '',
    condition_keywords: '',
    instructions: '',
    special_notes: '',
    follow_up_instructions: '',
    is_default_for_condition: false,
    default_condition_name: ''
  });

  const { data: templates, isLoading } = useQuery({
    queryKey: ['prescription-templates', 'clinic', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('prescription_templates')
        .select('*')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('usage_count', { ascending: false });
      
      if (error) throw error;
      return data as PrescriptionTemplate[];
    }
  });

  const createMutation = useMutation({
    mutationFn: async (template: any) => {
      const { error } = await supabase
        .from('prescription_templates')
        .insert([{ ...template, clinic_id: clinicId, is_active: true, is_system_template: false }]);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prescription-templates'] });
      toast.success('Template created');
      resetForm();
      setIsDialogOpen(false);
    }
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...updates }: any) => {
      const { error } = await supabase.from('prescription_templates').update(updates).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prescription-templates'] });
      toast.success('Template updated');
      resetForm();
      setIsDialogOpen(false);
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('prescription_templates').update({ is_active: false }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prescription-templates'] });
      toast.success('Template deleted');
    }
  });

  const resetForm = () => {
    setFormData({ template_name: '', description: '', condition_keywords: '', instructions: '', special_notes: '', follow_up_instructions: '', is_default_for_condition: false, default_condition_name: '' });
    setEditingTemplate(null);
  };

  const handleEdit = (t: PrescriptionTemplate) => {
    setEditingTemplate(t);
    setFormData({
      template_name: t.template_name,
      description: t.description || '',
      condition_keywords: t.condition_keywords?.join(', ') || '',
      instructions: t.instructions || '',
      special_notes: t.special_notes || '',
      follow_up_instructions: t.follow_up_instructions || '',
      is_default_for_condition: t.is_default_for_condition || false,
      default_condition_name: t.default_condition_name || ''
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    const data = {
      template_name: formData.template_name,
      description: formData.description || null,
      condition_keywords: formData.condition_keywords ? formData.condition_keywords.split(',').map(s => s.trim()) : [],
      instructions: formData.instructions || null,
      special_notes: formData.special_notes || null,
      follow_up_instructions: formData.follow_up_instructions || null,
      is_default_for_condition: formData.is_default_for_condition,
      default_condition_name: formData.is_default_for_condition ? formData.default_condition_name : null
    };
    if (editingTemplate) {
      updateMutation.mutate({ id: editingTemplate.id, ...data });
    } else {
      createMutation.mutate(data);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Clinic Prescription Templates</h3>
          <p className="text-sm text-muted-foreground">Available to all doctors in the clinic</p>
        </div>
        <Button onClick={() => { resetForm(); setIsDialogOpen(true); }}>
          <Plus className="h-4 w-4 mr-2" />Add Template
        </Button>
      </div>

      {isLoading ? (
        <div className="text-center py-12"><Loader2 className="w-8 h-8 animate-spin mx-auto" /></div>
      ) : templates?.length === 0 ? (
        <Card className="p-12 text-center">
          <FileText className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <p className="text-muted-foreground mb-4">No templates yet</p>
          <Button onClick={() => setIsDialogOpen(true)}><Plus className="h-4 w-4 mr-2" />Add Template</Button>
        </Card>
      ) : (
        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Default For</TableHead>
                <TableHead>Usage</TableHead>
                <TableHead className="w-[100px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {templates?.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="font-medium flex items-center gap-2">
                    {t.template_name}
                    {t.is_default_for_condition && <Star className="h-4 w-4 text-amber-500 fill-amber-500" />}
                  </TableCell>
                  <TableCell>{t.default_condition_name && <Badge>{t.default_condition_name}</Badge>}</TableCell>
                  <TableCell>{t.usage_count}</TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" onClick={() => handleEdit(t)}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => deleteMutation.mutate(t.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{editingTemplate ? 'Edit' : 'Add'} Template</DialogTitle></DialogHeader>
          <div className="space-y-4 py-4">
            <div><Label>Template Name *</Label><Input value={formData.template_name} onChange={(e) => setFormData({ ...formData, template_name: e.target.value })} /></div>
            <div><Label>Description</Label><Textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} rows={2} /></div>
            <div><Label>Condition Keywords (comma separated)</Label><Input value={formData.condition_keywords} onChange={(e) => setFormData({ ...formData, condition_keywords: e.target.value })} /></div>
            <div className="flex items-center gap-4 p-4 border rounded-lg">
              <Switch checked={formData.is_default_for_condition} onCheckedChange={(c) => setFormData({ ...formData, is_default_for_condition: c })} />
              <Label>Set as default for condition</Label>
            </div>
            {formData.is_default_for_condition && <div><Label>Default Condition</Label><Input value={formData.default_condition_name} onChange={(e) => setFormData({ ...formData, default_condition_name: e.target.value })} /></div>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={createMutation.isPending || updateMutation.isPending}>
              {(createMutation.isPending || updateMutation.isPending) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingTemplate ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
