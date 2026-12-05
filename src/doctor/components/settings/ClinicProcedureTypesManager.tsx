import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Plus, Edit, Trash2, Loader2, ToggleLeft, ToggleRight } from 'lucide-react';

interface ProcedureType {
  id: string;
  type_name: string;
  type_code: string;
  analysis_category: string;
  description: string | null;
  is_active: boolean;
  display_order: number;
  clinic_id?: string;
}

interface ClinicProcedureTypesManagerProps {
  clinicId: string;
}

export const ClinicProcedureTypesManager: React.FC<ClinicProcedureTypesManagerProps> = ({ clinicId }) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingType, setEditingType] = useState<ProcedureType | null>(null);
  const [formData, setFormData] = useState({
    type_name: '',
    type_code: '',
    analysis_category: 'skin_facial',
    description: '',
    display_order: 0
  });

  // Fetch categories
  const { data: categories } = useQuery({
    queryKey: ['procedure-categories'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('procedure_categories')
        .select('*')
        .eq('is_active', true)
        .order('display_order', { ascending: true });
      if (error) throw error;
      return data;
    }
  });

  // Fetch clinic procedure types
  const { data: procedureTypes, isLoading } = useQuery({
    queryKey: ['procedure-types', 'clinic', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('procedure_types')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('display_order', { ascending: true });
      
      if (error) throw error;
      return data as ProcedureType[];
    }
  });

  // Create mutation
  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const { error } = await supabase
        .from('procedure_types')
        .insert([{
          ...data,
          clinic_id: clinicId,
          type_code: data.type_name.toLowerCase().replace(/\s+/g, '_'),
          is_active: true
        }]);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-types'] });
      setDialogOpen(false);
      resetForm();
      toast({
        title: "Procedure type created",
        description: "New procedure type added to the clinic",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to create",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<typeof formData> }) => {
      const { error } = await supabase
        .from('procedure_types')
        .update({
          ...data,
          type_code: data.type_name ? data.type_name.toLowerCase().replace(/\s+/g, '_') : undefined
        })
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-types'] });
      setDialogOpen(false);
      setEditingType(null);
      resetForm();
      toast({
        title: "Procedure type updated",
        description: "Changes saved successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to update",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('procedure_types')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-types'] });
      toast({
        title: "Procedure type deleted",
        description: "Type removed successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to delete",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Toggle active mutation
  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase
        .from('procedure_types')
        .update({ is_active })
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-types'] });
    }
  });

  const resetForm = () => {
    setFormData({
      type_name: '',
      type_code: '',
      analysis_category: 'skin_facial',
      description: '',
      display_order: 0
    });
  };

  const handleEdit = (type: ProcedureType) => {
    setEditingType(type);
    setFormData({
      type_name: type.type_name,
      type_code: type.type_code,
      analysis_category: type.analysis_category,
      description: type.description || '',
      display_order: type.display_order
    });
    setDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingType) {
      updateMutation.mutate({ id: editingType.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleDelete = (id: string) => {
    if (confirm('Delete this procedure type? This cannot be undone.')) {
      deleteMutation.mutate(id);
    }
  };

  const getCategoryBadge = (category: string) => {
    const colors: Record<string, string> = {
      'skin_facial': 'bg-category-skin-light text-category-skin',
      'hair': 'bg-category-hair-light text-category-hair',
    };
    return colors[category] || 'bg-muted text-muted-foreground';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Clinic Procedure Types</h3>
          <p className="text-sm text-muted-foreground">
            Define procedure types available to all doctors in the clinic
          </p>
        </div>
        <Button onClick={() => { setEditingType(null); resetForm(); setDialogOpen(true); }}>
          <Plus className="w-4 h-4 mr-2" />
          Add Type
        </Button>
      </div>

      {/* Procedure Types Grid */}
      {isLoading ? (
        <div className="text-center py-12">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-muted-foreground" />
        </div>
      ) : procedureTypes && procedureTypes.length === 0 ? (
        <Card className="p-12 text-center">
          <p className="text-muted-foreground mb-4">No clinic procedure types defined yet</p>
          <Button onClick={() => { setEditingType(null); resetForm(); setDialogOpen(true); }}>
            <Plus className="w-4 h-4 mr-2" />
            Add Your First Type
          </Button>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {procedureTypes?.map(type => (
            <Card key={type.id} className={`p-4 ${!type.is_active && 'opacity-50'}`}>
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="font-semibold text-foreground mb-1">{type.type_name}</h3>
                    <Badge className={getCategoryBadge(type.analysis_category)}>
                      {type.analysis_category === 'skin_facial' ? 'Skin/Facial' : 'Hair'}
                    </Badge>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleEdit(type)}
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => toggleActiveMutation.mutate({ id: type.id, is_active: !type.is_active })}
                    >
                      {type.is_active ? 
                        <ToggleRight className="w-4 h-4 text-green-600" /> : 
                        <ToggleLeft className="w-4 h-4 text-gray-400" />
                      }
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(type.id)}
                    >
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                </div>

                {type.description && (
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {type.description}
                  </p>
                )}

                <div className="text-xs text-muted-foreground">
                  Code: {type.type_code}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingType ? 'Edit Procedure Type' : 'Add Procedure Type'}</DialogTitle>
            <DialogDescription>
              This procedure type will be available to all doctors in the clinic
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="type_name">Type Name *</Label>
              <Input
                id="type_name"
                value={formData.type_name}
                onChange={(e) => setFormData({ ...formData, type_name: e.target.value })}
                placeholder="e.g., PRP Hair Treatment, Chemical Peel"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="analysis_category">Analysis Category *</Label>
              <Select
                value={formData.analysis_category}
                onValueChange={(value) => setFormData({ ...formData, analysis_category: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a category" />
                </SelectTrigger>
                <SelectContent>
                  {categories?.map((cat: any) => (
                    <SelectItem key={cat.id} value={cat.category_code}>
                      {cat.category_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Brief description of this procedure type..."
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="display_order">Display Order</Label>
              <Input
                id="display_order"
                type="number"
                value={formData.display_order}
                onChange={(e) => setFormData({ ...formData, display_order: parseInt(e.target.value) || 0 })}
                min="0"
              />
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                {(createMutation.isPending || updateMutation.isPending) && (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                )}
                {editingType ? 'Update' : 'Create'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
