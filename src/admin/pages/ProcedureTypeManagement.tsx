import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { SortableTableHead } from '@/components/ui/sortable-table-head';
import { useTableSort } from '@/hooks/useTableSort';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { DataPagination } from '@/components/ui/data-pagination';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Plus, Edit, Trash2, Settings, Loader2, Search } from 'lucide-react';
import { useAdminHeaderActions } from '@/admin/hooks/useAdminHeaderActions';

interface ProcedureType {
  id: string;
  type_name: string;
  type_code: string;
  analysis_category: string;
  description: string | null;
  icon_name: string | null;
  is_active: boolean;
  display_order: number;
  baseline_prompt_id: string | null;
  followup_prompt_id: string | null;
}

export default function ProcedureTypeManagement() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { setActions, clearActions } = useAdminHeaderActions();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingType, setEditingType] = useState<ProcedureType | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [formData, setFormData] = useState({
    type_name: '',
    type_code: '',
    analysis_category: '',
    description: '',
    icon_name: 'Sparkles',
    display_order: 0,
    baseline_prompt_id: '',
    followup_prompt_id: ''
  });

  // Reset page when search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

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

  const { data: procedureTypes, isLoading } = useQuery({
    queryKey: ['procedure-types'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('procedure_types')
        .select('*')
        .order('display_order', { ascending: true });
      
      if (error) throw error;
      return data as ProcedureType[];
    }
  });

  // Fetch AI prompts for baseline and follow-up selection
  const { data: aiPrompts } = useQuery({
    queryKey: ['ai-prompts'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ai_prompts')
        .select('id, prompt_title, category, prompt_type')
        .eq('is_active', true)
        .order('category', { ascending: true });
      
      if (error) throw error;
      return data;
    }
  });

  // Filter and paginate
  const filteredTypes = procedureTypes?.filter(type =>
    type.type_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    type.type_code.toLowerCase().includes(searchQuery.toLowerCase()) ||
    type.analysis_category.toLowerCase().includes(searchQuery.toLowerCase())
  ) || [];

  const { sortedData: sortedTypes, sortColumn, sortDirection, handleSort } = useTableSort(filteredTypes);

  const paginatedTypes = sortedTypes.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const { error } = await supabase
        .from('procedure_types')
        .insert([data]);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-types'] });
      setIsAddDialogOpen(false);
      resetForm();
      toast({
        title: "Success",
        description: "Procedure type created successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<typeof formData> }) => {
      const { error } = await supabase
        .from('procedure_types')
        .update(data)
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-types'] });
      setEditingType(null);
      resetForm();
      toast({
        title: "Success",
        description: "Procedure type updated successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('procedure_types')
        .update({ is_active: false })
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-types'] });
      toast({
        title: "Success",
        description: "Procedure type deactivated",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  const resetForm = () => {
    setFormData({
      type_name: '',
      type_code: '',
      analysis_category: 'skin_facial',
      description: '',
      icon_name: 'Sparkles',
      display_order: 0,
      baseline_prompt_id: '',
      followup_prompt_id: ''
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (editingType) {
      updateMutation.mutate({ id: editingType.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleEdit = (type: ProcedureType) => {
    setEditingType(type);
    setFormData({
      type_name: type.type_name,
      type_code: type.type_code,
      analysis_category: type.analysis_category,
      description: type.description || '',
      icon_name: type.icon_name || 'Sparkles',
      display_order: type.display_order,
      baseline_prompt_id: type.baseline_prompt_id || '',
      followup_prompt_id: type.followup_prompt_id || ''
    });
    setIsAddDialogOpen(true);
  };

  useEffect(() => {
    setActions(
      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogTrigger asChild>
          <Button onClick={() => { resetForm(); setEditingType(null); }}>
            <Plus className="w-4 h-4 mr-2" />
            Add Procedure Type
          </Button>
        </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>
                {editingType ? 'Edit Procedure Type' : 'Create Procedure Type'}
              </DialogTitle>
              <DialogDescription>
                Configure procedure type settings and categories
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="type_name">Type Name *</Label>
                <Input
                  id="type_name"
                  value={formData.type_name}
                  onChange={(e) => setFormData(prev => ({ ...prev, type_name: e.target.value }))}
                  placeholder="e.g., Facial Treatment"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="type_code">Type Code *</Label>
                <Input
                  id="type_code"
                  value={formData.type_code}
                  onChange={(e) => setFormData(prev => ({ ...prev, type_code: e.target.value.toLowerCase() }))}
                  placeholder="e.g., facial"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="analysis_category">Analysis Category *</Label>
                <select
                  id="analysis_category"
                  value={formData.analysis_category}
                  onChange={(e) => setFormData(prev => ({ ...prev, analysis_category: e.target.value }))}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                  required
                >
                  <option value="">Select a category</option>
                  {categories?.map((cat: any) => (
                    <option key={cat.id} value={cat.category_code}>
                      {cat.category_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Brief description of this procedure type"
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="icon_name">Icon Name</Label>
                <Input
                  id="icon_name"
                  value={formData.icon_name}
                  onChange={(e) => setFormData(prev => ({ ...prev, icon_name: e.target.value }))}
                  placeholder="e.g., Sparkles, Droplet"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="baseline_prompt_id">Baseline Analysis Prompt</Label>
                <select
                  id="baseline_prompt_id"
                  value={formData.baseline_prompt_id}
                  onChange={(e) => setFormData(prev => ({ ...prev, baseline_prompt_id: e.target.value }))}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                >
                  <option value="">-- Select baseline prompt --</option>
                  {aiPrompts?.filter(p => p.prompt_type === 'analysis').map(prompt => (
                    <option key={prompt.id} value={prompt.id}>
                      {prompt.prompt_title} ({prompt.category})
                    </option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground">
                  AI prompt used for the first (baseline) procedure session
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="followup_prompt_id">Follow-up Analysis Prompt</Label>
                <select
                  id="followup_prompt_id"
                  value={formData.followup_prompt_id}
                  onChange={(e) => setFormData(prev => ({ ...prev, followup_prompt_id: e.target.value }))}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                >
                  <option value="">-- Select follow-up prompt --</option>
                  {aiPrompts?.filter(p => p.prompt_type === 'comparison' || p.prompt_type === 'progress').map(prompt => (
                    <option key={prompt.id} value={prompt.id}>
                      {prompt.prompt_title} ({prompt.category})
                    </option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground">
                  AI prompt used for follow-up sessions and progress comparison
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="display_order">Display Order</Label>
                <Input
                  id="display_order"
                  type="number"
                  value={formData.display_order}
                  onChange={(e) => setFormData(prev => ({ ...prev, display_order: parseInt(e.target.value) || 0 }))}
                />
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                  {(createMutation.isPending || updateMutation.isPending) && (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  )}
                  {editingType ? 'Update' : 'Create'}
                </Button>
              </div>
            </form>
        </DialogContent>
      </Dialog>
    );
    return () => clearActions();
  }, [setActions, clearActions, isAddDialogOpen, formData, editingType, createMutation.isPending, updateMutation.isPending, categories, aiPrompts]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Procedure Types</CardTitle>
              <CardDescription>
                {filteredTypes.length} procedure types configured
              </CardDescription>
            </div>
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search types..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {paginatedTypes.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {searchQuery ? 'No matching procedure types found' : 'No procedure types configured'}
            </div>
          ) : (
            <>
              <ScrollArea className="w-full whitespace-nowrap">
                <div className="min-w-[1000px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <SortableTableHead column="type_name" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort}>Name</SortableTableHead>
                        <SortableTableHead column="type_code" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort}>Code</SortableTableHead>
                        <SortableTableHead column="analysis_category" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort}>Category</SortableTableHead>
                        <TableHead>Prompts</TableHead>
                        <TableHead>Description</TableHead>
                        <SortableTableHead column="is_active" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort}>Status</SortableTableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedTypes.map((type) => {
                        const baselinePrompt = aiPrompts?.find(p => p.id === type.baseline_prompt_id);
                        const followupPrompt = aiPrompts?.find(p => p.id === type.followup_prompt_id);
                        
                        return (
                        <TableRow key={type.id}>
                          <TableCell className="font-medium">{type.type_name}</TableCell>
                          <TableCell>
                            <code className="text-xs bg-muted px-2 py-1 rounded">{type.type_code}</code>
                          </TableCell>
                          <TableCell>{type.analysis_category}</TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              {baselinePrompt ? (
                                <div className="text-xs">
                                  <Badge variant="outline" className="text-xs">Baseline</Badge>
                                  <span className="ml-1 text-muted-foreground">{baselinePrompt.prompt_title}</span>
                                </div>
                              ) : (
                                <div className="text-xs text-muted-foreground">No baseline prompt</div>
                              )}
                              {followupPrompt ? (
                                <div className="text-xs">
                                  <Badge variant="outline" className="text-xs">Follow-up</Badge>
                                  <span className="ml-1 text-muted-foreground">{followupPrompt.prompt_title}</span>
                                </div>
                              ) : (
                                <div className="text-xs text-muted-foreground">No follow-up prompt</div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="max-w-xs truncate text-sm text-muted-foreground">
                            {type.description}
                          </TableCell>
                          <TableCell>
                            <Badge variant={type.is_active ? 'default' : 'secondary'}>
                              {type.is_active ? 'Active' : 'Inactive'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleEdit(type)}
                              >
                                <Edit className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => deleteMutation.mutate(type.id)}
                                disabled={!type.is_active}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      )})}
                    </TableBody>
                  </Table>
                </div>
                <ScrollBar orientation="horizontal" />
              </ScrollArea>

              <DataPagination
                currentPage={currentPage}
                totalItems={filteredTypes.length}
                pageSize={pageSize}
                onPageChange={setCurrentPage}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setCurrentPage(1);
                }}
              />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
