import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { MasterBulkImportButton } from '@/components/bulk-upload';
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
import { Plus, Pencil, Trash2, Stethoscope, Search, Filter } from 'lucide-react';
import { toast } from 'sonner';

interface ICDCode {
  id: string;
  icd_code: string;
  description: string;
  category: string | null;
  subcategory: string | null;
  is_dermatology_specific: boolean;
  is_active: boolean;
  display_order: number;
}

const ICDCodeManagement = () => {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<ICDCode | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showDermaOnly, setShowDermaOnly] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [formData, setFormData] = useState({
    icd_code: '',
    description: '',
    category: '',
    subcategory: '',
    is_dermatology_specific: true,
    is_active: true,
    display_order: 0,
  });

  // Reset page when search or filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, showDermaOnly]);

  const { data: codes = [], isLoading } = useQuery({
    queryKey: ['icd-codes-admin'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('icd_codes')
        .select('*')
        .order('icd_code');
      if (error) throw error;
      return data as ICDCode[];
    },
  });

  const filteredCodes = codes.filter(code => {
    const matchesSearch = 
      code.icd_code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      code.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      code.category?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDerma = !showDermaOnly || code.is_dermatology_specific;
    return matchesSearch && matchesDerma;
  });

  // Pagination
  const paginatedCodes = filteredCodes.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const saveMutation = useMutation({
    mutationFn: async (data: typeof formData & { id?: string }) => {
      const payload = {
        ...data,
        category: data.category || null,
        subcategory: data.subcategory || null,
      };
      if (data.id) {
        const { error } = await supabase
          .from('icd_codes')
          .update(payload)
          .eq('id', data.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('icd_codes')
          .insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['icd-codes-admin'] });
      toast.success(editingCode ? 'ICD Code updated' : 'ICD Code created');
      handleCloseDialog();
    },
    onError: (error) => {
      toast.error('Failed to save: ' + error.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('icd_codes')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['icd-codes-admin'] });
      toast.success('ICD Code deleted');
    },
    onError: (error) => {
      toast.error('Failed to delete: ' + error.message);
    },
  });

  const handleOpenDialog = (code?: ICDCode) => {
    if (code) {
      setEditingCode(code);
      setFormData({
        icd_code: code.icd_code,
        description: code.description,
        category: code.category || '',
        subcategory: code.subcategory || '',
        is_dermatology_specific: code.is_dermatology_specific,
        is_active: code.is_active,
        display_order: code.display_order,
      });
    } else {
      setEditingCode(null);
      setFormData({
        icd_code: '',
        description: '',
        category: '',
        subcategory: '',
        is_dermatology_specific: true,
        is_active: true,
        display_order: codes.length,
      });
    }
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingCode(null);
  };

  const handleSave = () => {
    if (!formData.icd_code || !formData.description) {
      toast.error('ICD code and description are required');
      return;
    }
    saveMutation.mutate(editingCode ? { ...formData, id: editingCode.id } : formData);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">ICD-10 Codes</h1>
          <p className="text-muted-foreground">Manage diagnosis codes for clinical documentation</p>
        </div>
        <div className="flex items-center gap-2">
          <MasterBulkImportButton
            entity="icd_code"
            onComplete={() => queryClient.invalidateQueries({ queryKey: ['icd-codes-admin'] })}
            label="Bulk Import"
            size="default"
          />
          <Button onClick={() => handleOpenDialog()}>
            <Plus className="h-4 w-4 mr-2" />
            Add ICD Code
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <CardTitle className="flex items-center gap-2">
              <Stethoscope className="h-5 w-5" />
              ICD-10 Codes ({filteredCodes.length})
            </CardTitle>
            <div className="flex items-center gap-3">
              <Button
                variant={showDermaOnly ? 'default' : 'outline'}
                size="sm"
                onClick={() => setShowDermaOnly(!showDermaOnly)}
              >
                <Filter className="h-4 w-4 mr-2" />
                Dermatology Only
              </Button>
              <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search codes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading...</div>
          ) : paginatedCodes.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {searchQuery ? 'No matching codes found' : 'No ICD codes in database'}
            </div>
          ) : (
            <>
              <ScrollArea className="w-full whitespace-nowrap">
                <div className="min-w-[900px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Code</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Subcategory</TableHead>
                        <TableHead>Derma</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedCodes.map((code) => (
                        <TableRow key={code.id}>
                          <TableCell className="font-mono font-medium">{code.icd_code}</TableCell>
                          <TableCell className="max-w-[250px] truncate">{code.description}</TableCell>
                          <TableCell>
                            {code.category ? (
                              <Badge variant="outline">{code.category}</Badge>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell className="text-muted-foreground">{code.subcategory || '-'}</TableCell>
                          <TableCell>
                            {code.is_dermatology_specific ? (
                              <Badge className="bg-green-100 text-green-700 border-0">Yes</Badge>
                            ) : (
                              <Badge variant="secondary">No</Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant={code.is_active ? 'default' : 'secondary'}>
                              {code.is_active ? 'Active' : 'Inactive'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button variant="ghost" size="icon" onClick={() => handleOpenDialog(code)}>
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  if (confirm('Delete this ICD code?')) {
                                    deleteMutation.mutate(code.id);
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
                totalItems={filteredCodes.length}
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
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingCode ? 'Edit ICD Code' : 'Add ICD Code'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>ICD Code *</Label>
                <Input
                  value={formData.icd_code}
                  onChange={(e) => setFormData({ ...formData, icd_code: e.target.value.toUpperCase() })}
                  placeholder="e.g., L70.0"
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
              <Label>Description *</Label>
              <Input
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="e.g., Acne vulgaris"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Category</Label>
                <Input
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  placeholder="e.g., Follicular Disorders"
                />
              </div>
              <div className="space-y-2">
                <Label>Subcategory</Label>
                <Input
                  value={formData.subcategory}
                  onChange={(e) => setFormData({ ...formData, subcategory: e.target.value })}
                  placeholder="e.g., Acne"
                />
              </div>
            </div>
            <div className="flex items-center justify-between">
              <Label>Dermatology Specific</Label>
              <Switch
                checked={formData.is_dermatology_specific}
                onCheckedChange={(checked) => setFormData({ ...formData, is_dermatology_specific: checked })}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label>Active</Label>
              <Switch
                checked={formData.is_active}
                onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
              />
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

export default ICDCodeManagement;
