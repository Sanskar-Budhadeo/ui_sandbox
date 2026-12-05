import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { DataPagination } from '@/components/ui/data-pagination';
import { Plus, Pencil, Trash2, Tag, GripVertical, Search } from 'lucide-react';
import { toast } from 'sonner';

interface ServiceCategory {
  id: string;
  category_code: string;
  category_name: string;
  description: string | null;
  icon_name: string | null;
  color_bg: string;
  color_text: string;
  parent_category_id: string | null;
  is_active: boolean;
  display_order: number;
}

const ServiceCategoryManagement = () => {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ServiceCategory | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [formData, setFormData] = useState({
    category_code: '',
    category_name: '',
    description: '',
    icon_name: '',
    color_bg: 'bg-blue-100',
    color_text: 'text-blue-700',
    parent_category_id: '',
    is_active: true,
    display_order: 0,
  });

  // Reset page when search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const { data: categories = [], isLoading } = useQuery({
    queryKey: ['service-categories-admin'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('service_categories')
        .select('*')
        .order('display_order');
      if (error) throw error;
      return data as ServiceCategory[];
    },
  });

  // Filter and paginate
  const filteredCategories = categories.filter(cat =>
    cat.category_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    cat.category_code.toLowerCase().includes(searchQuery.toLowerCase()) ||
    cat.description?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const paginatedCategories = filteredCategories.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const saveMutation = useMutation({
    mutationFn: async (data: typeof formData & { id?: string }) => {
      const payload = {
        ...data,
        description: data.description || null,
        icon_name: data.icon_name || null,
        parent_category_id: data.parent_category_id || null,
      };
      if (data.id) {
        const { error } = await supabase
          .from('service_categories')
          .update(payload)
          .eq('id', data.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('service_categories')
          .insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['service-categories-admin'] });
      toast.success(editingCategory ? 'Category updated' : 'Category created');
      handleCloseDialog();
    },
    onError: (error) => {
      toast.error('Failed to save: ' + error.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('service_categories')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['service-categories-admin'] });
      toast.success('Category deleted');
    },
    onError: (error) => {
      toast.error('Failed to delete: ' + error.message);
    },
  });

  const handleOpenDialog = (category?: ServiceCategory) => {
    if (category) {
      setEditingCategory(category);
      setFormData({
        category_code: category.category_code,
        category_name: category.category_name,
        description: category.description || '',
        icon_name: category.icon_name || '',
        color_bg: category.color_bg,
        color_text: category.color_text,
        parent_category_id: category.parent_category_id || '',
        is_active: category.is_active,
        display_order: category.display_order,
      });
    } else {
      setEditingCategory(null);
      setFormData({
        category_code: '',
        category_name: '',
        description: '',
        icon_name: '',
        color_bg: 'bg-blue-100',
        color_text: 'text-blue-700',
        parent_category_id: '',
        is_active: true,
        display_order: categories.length,
      });
    }
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingCategory(null);
  };

  const handleSave = () => {
    if (!formData.category_code || !formData.category_name) {
      toast.error('Category code and name are required');
      return;
    }
    saveMutation.mutate(editingCategory ? { ...formData, id: editingCategory.id } : formData);
  };

  const colorOptions = [
    { bg: 'bg-blue-100', text: 'text-blue-700', label: 'Blue' },
    { bg: 'bg-red-100', text: 'text-red-700', label: 'Red' },
    { bg: 'bg-green-100', text: 'text-green-700', label: 'Green' },
    { bg: 'bg-purple-100', text: 'text-purple-700', label: 'Purple' },
    { bg: 'bg-orange-100', text: 'text-orange-700', label: 'Orange' },
    { bg: 'bg-yellow-100', text: 'text-yellow-700', label: 'Yellow' },
    { bg: 'bg-cyan-100', text: 'text-cyan-700', label: 'Cyan' },
    { bg: 'bg-pink-100', text: 'text-pink-700', label: 'Pink' },
    { bg: 'bg-amber-100', text: 'text-amber-700', label: 'Amber' },
    { bg: 'bg-gray-100', text: 'text-gray-700', label: 'Gray' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Service Categories</h1>
          <p className="text-muted-foreground">Manage global service classification taxonomy</p>
        </div>
        <Button onClick={() => handleOpenDialog()}>
          <Plus className="h-4 w-4 mr-2" />
          Add Category
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Tag className="h-5 w-5" />
              Service Categories ({filteredCategories.length})
            </CardTitle>
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search categories..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading...</div>
          ) : paginatedCategories.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {searchQuery ? 'No matching categories found' : 'No categories found. Add your first category.'}
            </div>
          ) : (
            <>
              <ScrollArea className="w-full whitespace-nowrap">
                <div className="min-w-[900px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-12"></TableHead>
                        <TableHead>Code</TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead>Preview</TableHead>
                        <TableHead>Order</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedCategories.map((category) => (
                        <TableRow key={category.id}>
                          <TableCell>
                            <GripVertical className="h-4 w-4 text-muted-foreground cursor-move" />
                          </TableCell>
                          <TableCell className="font-mono text-sm">{category.category_code}</TableCell>
                          <TableCell className="font-medium">{category.category_name}</TableCell>
                          <TableCell className="text-muted-foreground max-w-[200px] truncate">
                            {category.description || '-'}
                          </TableCell>
                          <TableCell>
                            <Badge className={`${category.color_bg} ${category.color_text} border-0`}>
                              {category.category_name}
                            </Badge>
                          </TableCell>
                          <TableCell>{category.display_order}</TableCell>
                          <TableCell>
                            <Badge variant={category.is_active ? 'default' : 'secondary'}>
                              {category.is_active ? 'Active' : 'Inactive'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button variant="ghost" size="icon" onClick={() => handleOpenDialog(category)}>
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  if (confirm('Delete this category?')) {
                                    deleteMutation.mutate(category.id);
                                  }
                                }}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <ScrollBar orientation="horizontal" />
              </ScrollArea>

              <DataPagination
                currentPage={currentPage}
                totalItems={filteredCategories.length}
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

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingCategory ? 'Edit Category' : 'Add Category'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Category Code *</Label>
                <Input
                  value={formData.category_code}
                  onChange={(e) => setFormData({ ...formData, category_code: e.target.value.toLowerCase() })}
                  placeholder="e.g., laser_treatment"
                />
              </div>
              <div className="space-y-2">
                <Label>Display Order</Label>
                <Input
                  type="number"
                  value={formData.display_order}
                  onChange={(e) => setFormData({ ...formData, display_order: parseInt(e.target.value) || 0 })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Category Name *</Label>
              <Input
                value={formData.category_name}
                onChange={(e) => setFormData({ ...formData, category_name: e.target.value })}
                placeholder="e.g., Laser Treatment"
              />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Optional description"
              />
            </div>
            <div className="space-y-2">
              <Label>Icon Name (Lucide)</Label>
              <Input
                value={formData.icon_name}
                onChange={(e) => setFormData({ ...formData, icon_name: e.target.value })}
                placeholder="e.g., Zap"
              />
            </div>
            <div className="space-y-2">
              <Label>Color Theme</Label>
              <div className="flex flex-wrap gap-2">
                {colorOptions.map((color) => (
                  <button
                    key={color.label}
                    type="button"
                    onClick={() => setFormData({ ...formData, color_bg: color.bg, color_text: color.text })}
                    className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${color.bg} ${color.text} ${
                      formData.color_bg === color.bg ? 'ring-2 ring-offset-2 ring-primary' : ''
                    }`}
                  >
                    {color.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between">
              <Label>Active</Label>
              <Switch
                checked={formData.is_active}
                onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
              />
            </div>
            <div className="pt-2">
              <Label className="text-muted-foreground text-xs">Preview</Label>
              <Badge className={`${formData.color_bg} ${formData.color_text} border-0 mt-1`}>
                {formData.category_name || 'Category Name'}
              </Badge>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={handleCloseDialog}>Cancel</Button>
            <Button onClick={handleSave} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ServiceCategoryManagement;
