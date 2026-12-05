import { useState } from 'react';
import { useTablePagination } from '@/hooks/useTablePagination';
import { DataPagination } from '@/components/ui/data-pagination';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Pencil, Trash2, Search, Lock, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface LabCategory {
  id: string;
  category_code: string;
  category_name: string;
  description: string | null;
  color_bg: string;
  color_text: string;
  display_order: number;
  is_active: boolean;
  clinic_id: string | null;
}

const colorOptions = [
  { bg: 'bg-blue-100', text: 'text-blue-700', label: 'Blue' },
  { bg: 'bg-green-100', text: 'text-green-700', label: 'Green' },
  { bg: 'bg-purple-100', text: 'text-purple-700', label: 'Purple' },
  { bg: 'bg-orange-100', text: 'text-orange-700', label: 'Orange' },
  { bg: 'bg-red-100', text: 'text-red-700', label: 'Red' },
  { bg: 'bg-yellow-100', text: 'text-yellow-700', label: 'Yellow' },
  { bg: 'bg-cyan-100', text: 'text-cyan-700', label: 'Cyan' },
  { bg: 'bg-pink-100', text: 'text-pink-700', label: 'Pink' },
];

const emptyForm = {
  category_code: '',
  category_name: '',
  description: '',
  color_bg: 'bg-blue-100',
  color_text: 'text-blue-700',
  display_order: 0,
  is_active: true,
};

const MasterLabCategories = () => {
  const { clinic } = useClinic();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [formData, setFormData] = useState(emptyForm);

  const { data: categories = [], isLoading } = useQuery({
    queryKey: ['lab-categories-clinic', clinic?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('lab_test_categories')
        .select('*')
        .or(`clinic_id.is.null,clinic_id.eq.${clinic!.id}`)
        .order('display_order');
      if (error) throw error;
      return data as LabCategory[];
    },
    enabled: !!clinic?.id,
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: any) => {
      if (editingId) {
        const { error } = await supabase
          .from('lab_test_categories')
          .update(payload)
          .eq('id', editingId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('lab_test_categories')
          .insert({ ...payload, clinic_id: clinic!.id });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lab-categories-clinic'] });
      queryClient.invalidateQueries({ queryKey: ['lab-test-categories'] });
      toast.success(editingId ? 'Category updated' : 'Category added');
      setDialogOpen(false);
    },
    onError: (e: any) => toast.error(e.message || 'Failed to save'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('lab_test_categories').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lab-categories-clinic'] });
      queryClient.invalidateQueries({ queryKey: ['lab-test-categories'] });
      toast.success('Category deleted');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData({ ...emptyForm, display_order: categories.length });
    setDialogOpen(true);
  };

  const handleOpenEdit = (cat: LabCategory) => {
    setEditingId(cat.id);
    setFormData({
      category_code: cat.category_code,
      category_name: cat.category_name,
      description: cat.description || '',
      color_bg: cat.color_bg,
      color_text: cat.color_text,
      display_order: cat.display_order,
      is_active: cat.is_active,
    });
    setDialogOpen(true);
  };

  const handleSave = () => {
    if (!formData.category_code || !formData.category_name) {
      toast.error('Code and name are required');
      return;
    }
    saveMutation.mutate(formData);
  };

  const filtered = categories.filter(c =>
    c.category_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.category_code.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const { paginatedData: paginatedCategories, currentPage, pageSize, totalItems, setCurrentPage, setPageSize: handlePageSizeChange } = useTablePagination(filtered);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground">Manage lab test categories. Global categories are read-only.</p>
        <Button onClick={handleOpenAdd}>
          <Plus className="h-4 w-4 mr-2" />
          Add Custom Category
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search categories..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-9" />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : (
        <>
        <ScrollArea className="w-full whitespace-nowrap rounded-md border">
          <div style={{ minWidth: '700px' }}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Color</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Order</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                      No categories found
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedCategories.map(cat => {
                    const isGlobal = !cat.clinic_id;
                    return (
                      <TableRow key={cat.id} className={cn(!cat.is_active && 'opacity-50')}>
                        <TableCell><span className="font-mono text-xs">{cat.category_code}</span></TableCell>
                        <TableCell className="font-medium">{cat.category_name}</TableCell>
                        <TableCell className="text-muted-foreground text-sm max-w-[200px] truncate">{cat.description || '—'}</TableCell>
                        <TableCell>
                          <Badge className={`${cat.color_bg} ${cat.color_text} border-0`}>{cat.category_name}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={isGlobal ? 'outline' : 'secondary'} className="text-xs">
                            {isGlobal ? 'Global' : 'Custom'}
                          </Badge>
                        </TableCell>
                        <TableCell>{cat.display_order}</TableCell>
                        <TableCell>
                          <Badge variant={cat.is_active ? 'default' : 'secondary'} className="text-xs">
                            {cat.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {isGlobal ? (
                            <Lock className="h-4 w-4 text-muted-foreground inline-block" />
                          ) : (
                            <div className="flex items-center justify-end gap-1">
                              <Button variant="ghost" size="icon" onClick={() => handleOpenEdit(cat)}><Pencil className="h-4 w-4" /></Button>
                              <Button variant="ghost" size="icon" onClick={() => { if (confirm('Delete this category?')) deleteMutation.mutate(cat.id); }}>
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
        <DataPagination currentPage={currentPage} totalItems={totalItems} pageSize={pageSize} onPageChange={setCurrentPage} onPageSizeChange={handlePageSizeChange} />
        </>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edit Category' : 'Add Custom Category'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Code *</Label>
                <Input value={formData.category_code} onChange={e => setFormData({ ...formData, category_code: e.target.value.toUpperCase() })} placeholder="e.g., ALLERGY" className="mt-1" />
              </div>
              <div>
                <Label>Order</Label>
                <Input type="number" value={formData.display_order} onChange={e => setFormData({ ...formData, display_order: parseInt(e.target.value) || 0 })} className="mt-1" />
              </div>
            </div>
            <div>
              <Label>Name *</Label>
              <Input value={formData.category_name} onChange={e => setFormData({ ...formData, category_name: e.target.value })} placeholder="e.g., Allergy Testing" className="mt-1" />
            </div>
            <div>
              <Label>Description</Label>
              <Input value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} placeholder="Optional" className="mt-1" />
            </div>
            <div>
              <Label>Color Theme</Label>
              <div className="flex flex-wrap gap-2 mt-1">
                {colorOptions.map(c => (
                  <button key={c.label} type="button" onClick={() => setFormData({ ...formData, color_bg: c.bg, color_text: c.text })}
                    className={cn('px-3 py-1.5 rounded-md text-sm font-medium', c.bg, c.text, formData.color_bg === c.bg && 'ring-2 ring-offset-2 ring-primary')}>
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <Label>Active</Label>
              <Switch checked={formData.is_active} onCheckedChange={v => setFormData({ ...formData, is_active: v })} />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Preview</Label>
              <Badge className={`${formData.color_bg} ${formData.color_text} border-0 mt-1`}>{formData.category_name || 'Category'}</Badge>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default MasterLabCategories;
