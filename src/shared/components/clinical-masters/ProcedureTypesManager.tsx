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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Plus, Edit, Trash2, Loader2, ToggleLeft, ToggleRight, Globe, Building2, Lock, Info } from 'lucide-react';

interface ProcedureType {
  id: string;
  type_name: string;
  type_code: string;
  analysis_category: string;
  description: string | null;
  is_active: boolean;
  display_order: number;
  clinic_id: string | null;
}

interface ProcedureTypesManagerProps {
  clinicId?: string;
  branchId?: string | null;
}

const normalizeName = (name: string) => name.trim().toLowerCase();
const generateCode = (name: string) => name.trim().toLowerCase().replace(/\s+/g, '_');

const isDuplicateError = (message: string) =>
  /duplicate key|unique constraint|already exists|23505/i.test(message);

export const ProcedureTypesManager = ({ clinicId, branchId }: ProcedureTypesManagerProps) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingType, setEditingType] = useState<ProcedureType | null>(null);
  const [formData, setFormData] = useState({
    type_name: '',
    type_code: '',
    analysis_category: '',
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

  // Fetch procedure types — include global (clinic_id IS NULL) + clinic-specific
  const { data: procedureTypes, isLoading } = useQuery({
    queryKey: ['procedure-types', clinicId],
    queryFn: async () => {
      let query = supabase
        .from('procedure_types')
        .select('*');

      if (clinicId) {
        query = query.or(`clinic_id.is.null,clinic_id.eq.${clinicId}`);
      }

      const { data, error } = await query.order('display_order', { ascending: true });
      if (error) throw error;
      return data as ProcedureType[];
    }
  });

  const isGlobal = (type: ProcedureType) => type.clinic_id === null;

  /** Check if a name/code already exists in the loaded list */
  const checkDuplicate = (name: string, excludeId?: string): string | null => {
    if (!procedureTypes) return null;
    const code = generateCode(name);
    const normalised = normalizeName(name);
    const dup = procedureTypes.find(
      (t) =>
        t.id !== excludeId &&
        (normalizeName(t.type_name) === normalised || t.type_code === code)
    );
    if (dup) {
      return isGlobal(dup)
        ? `"${dup.type_name}" already exists as a Global type. Please use the existing one.`
        : `"${dup.type_name}" already exists. Please use a different name.`;
    }
    return null;
  };

  const friendlyError = (error: Error) =>
    isDuplicateError(error.message)
      ? 'This procedure type already exists. It may be listed under Global types on this page.'
      : error.message;

  // Create mutation
  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const dupMsg = checkDuplicate(data.type_name);
      if (dupMsg) throw new Error(dupMsg);

      const { error } = await supabase
        .from('procedure_types')
        .insert([{
          ...data,
          type_code: generateCode(data.type_name),
          is_active: true,
          ...(clinicId ? { clinic_id: clinicId } : {}),
          branch_id: branchId || null,
        }] as any);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-types', clinicId] });
      setDialogOpen(false);
      resetForm();
      toast({ title: "Procedure type created", description: "New procedure type added successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to create", description: friendlyError(error), variant: "destructive" });
    }
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<typeof formData> }) => {
      if (data.type_name) {
        const dupMsg = checkDuplicate(data.type_name, id);
        if (dupMsg) throw new Error(dupMsg);
      }

      const { error } = await supabase
        .from('procedure_types')
        .update({
          ...data,
          type_code: data.type_name ? generateCode(data.type_name) : undefined
        })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-types', clinicId] });
      setDialogOpen(false);
      setEditingType(null);
      resetForm();
      toast({ title: "Procedure type updated", description: "Changes saved successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to update", description: friendlyError(error), variant: "destructive" });
    }
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('procedure_types').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-types', clinicId] });
      toast({ title: "Procedure type deleted", description: "Type removed successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to delete", description: error.message, variant: "destructive" });
    }
  });

  // Toggle active mutation
  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase.from('procedure_types').update({ is_active }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-types', clinicId] });
    }
  });

  const resetForm = () => {
    setFormData({ type_name: '', type_code: '', analysis_category: 'skin_facial', description: '', display_order: 0 });
  };

  const handleEdit = (type: ProcedureType) => {
    if (isGlobal(type)) return;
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

  const generatedCode = formData.type_name ? generateCode(formData.type_name) : '';

  return (
    <TooltipProvider>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Procedure Types</h2>
            <p className="text-muted-foreground">
              Define the types of procedures your clinic offers.{' '}
              <span className="inline-flex items-center gap-1">
                <Globe className="w-3 h-3" /> Global types are managed by Super Admin.
              </span>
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
            <p className="text-muted-foreground mb-4">No procedure types defined yet</p>
            <Button onClick={() => { setEditingType(null); resetForm(); setDialogOpen(true); }}>
              <Plus className="w-4 h-4 mr-2" />
              Add Your First Type
            </Button>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {procedureTypes?.map(type => {
              const global = isGlobal(type);
              return (
                <Card key={type.id} className={`p-4 ${!type.is_active && 'opacity-50'}`}>
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-foreground mb-1">{type.type_name}</h3>
                        <div className="flex flex-wrap gap-1.5">
                          <Badge className={getCategoryBadge(type.analysis_category)}>
                            {type.analysis_category === 'skin_facial' ? 'Skin/Facial' : 'Hair'}
                          </Badge>
                          {global ? (
                            <Badge variant="outline" className="gap-1 text-muted-foreground border-muted-foreground/30">
                              <Globe className="w-3 h-3" /> Global
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="gap-1">
                              <Building2 className="w-3 h-3" /> Clinic
                            </Badge>
                          )}
                        </div>
                      </div>

                      {global ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div className="p-2 text-muted-foreground">
                              <Lock className="w-4 h-4" />
                            </div>
                          </TooltipTrigger>
                          <TooltipContent>Managed by Super Admin</TooltipContent>
                        </Tooltip>
                      ) : (
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(type)}>
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => toggleActiveMutation.mutate({ id: type.id, is_active: !type.is_active })}
                          >
                            {type.is_active ?
                              <ToggleRight className="w-4 h-4 text-scoring-excellent" /> :
                              <ToggleLeft className="w-4 h-4 text-muted-foreground" />
                            }
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(type.id)}>
                            <Trash2 className="w-4 h-4 text-destructive" />
                          </Button>
                        </div>
                      )}
                    </div>

                    {type.description && (
                      <p className="text-sm text-muted-foreground line-clamp-2">{type.description}</p>
                    )}

                    <div className="text-xs text-muted-foreground">Code: {type.type_code}</div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        {/* Add/Edit Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{editingType ? 'Edit Procedure Type' : 'Add Procedure Type'}</DialogTitle>
              <DialogDescription>
                Define procedure types to categorize and organize your clinic's offerings
              </DialogDescription>
            </DialogHeader>

            {/* Helper guidance */}
            <div className="flex items-start gap-2 rounded-md border border-border bg-muted/50 p-3 text-sm text-muted-foreground">
              <Info className="w-4 h-4 mt-0.5 shrink-0" />
              <div>
                <p><strong>Required:</strong> Type Name + Analysis Category</p>
                <p>Code is auto-generated from the name. If a type already exists (including Global types), use the existing one instead of creating a duplicate.</p>
              </div>
            </div>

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
                {generatedCode && (
                  <p className="text-xs text-muted-foreground">
                    Generated code: <code className="bg-muted px-1 py-0.5 rounded">{generatedCode}</code>
                  </p>
                )}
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
                <p className="text-xs text-muted-foreground">
                  Links this type to the selected category workflows
                </p>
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
                <p className="text-xs text-muted-foreground">Lower numbers appear first</p>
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
    </TooltipProvider>
  );
};

export default ProcedureTypesManager;
