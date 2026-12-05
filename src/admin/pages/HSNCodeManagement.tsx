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
import { Plus, Pencil, Trash2, Hash, Search } from 'lucide-react';
import { toast } from 'sonner';
import { MasterBulkImportButton } from '@/components/bulk-upload';

interface HSNCode {
  id: string;
  hsn_code: string;
  description: string;
  gst_rate: number;
  category: string | null;
  is_active: boolean;
}

const HSNCodeManagement = () => {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<HSNCode | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [formData, setFormData] = useState({
    hsn_code: '',
    description: '',
    gst_rate: 18,
    category: '',
    is_active: true,
  });

  // Reset page when search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const { data: codes = [], isLoading } = useQuery({
    queryKey: ['hsn-codes-admin'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('hsn_codes')
        .select('*')
        .order('hsn_code');
      if (error) throw error;
      return data as HSNCode[];
    },
  });

  const filteredCodes = codes.filter(code => 
    code.hsn_code.toLowerCase().includes(searchQuery.toLowerCase()) ||
    code.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (code.category?.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  // Pagination
  const paginatedCodes = filteredCodes.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const saveMutation = useMutation({
    mutationFn: async (data: typeof formData & { id?: string }) => {
      if (data.id) {
        const { error } = await supabase
          .from('hsn_codes')
          .update(data)
          .eq('id', data.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('hsn_codes')
          .insert(data);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hsn-codes-admin'] });
      toast.success(editingCode ? 'HSN Code updated' : 'HSN Code created');
      handleCloseDialog();
    },
    onError: (error) => {
      toast.error('Failed to save: ' + error.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('hsn_codes')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hsn-codes-admin'] });
      toast.success('HSN Code deleted');
    },
    onError: (error) => {
      toast.error('Failed to delete: ' + error.message);
    },
  });

  const handleOpenDialog = (code?: HSNCode) => {
    if (code) {
      setEditingCode(code);
      setFormData({
        hsn_code: code.hsn_code,
        description: code.description,
        gst_rate: code.gst_rate,
        category: code.category || '',
        is_active: code.is_active,
      });
    } else {
      setEditingCode(null);
      setFormData({
        hsn_code: '',
        description: '',
        gst_rate: 18,
        category: '',
        is_active: true,
      });
    }
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingCode(null);
  };

  const handleSave = () => {
    if (!formData.hsn_code || !formData.description) {
      toast.error('HSN Code and description are required');
      return;
    }
    saveMutation.mutate(editingCode ? { ...formData, id: editingCode.id } : formData);
  };

  const gstRateColor = (rate: number) => {
    if (rate === 0) return 'bg-green-100 text-green-700';
    if (rate <= 5) return 'bg-blue-100 text-blue-700';
    if (rate <= 12) return 'bg-yellow-100 text-yellow-700';
    if (rate <= 18) return 'bg-orange-100 text-orange-700';
    return 'bg-red-100 text-red-700';
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">HSN Codes</h1>
          <p className="text-muted-foreground">Manage Harmonized System of Nomenclature codes for GST</p>
        </div>
        <div className="flex items-center gap-2">
          <MasterBulkImportButton
            entity="hsn_code"
            onComplete={() => queryClient.invalidateQueries({ queryKey: ['hsn-codes'] })}
            label="Bulk Import"
            size="default"
          />
          <Button onClick={() => handleOpenDialog()}>
            <Plus className="h-4 w-4 mr-2" />
            Add HSN Code
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Hash className="h-5 w-5" />
              HSN Codes ({filteredCodes.length})
            </CardTitle>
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
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading...</div>
          ) : paginatedCodes.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {searchQuery ? 'No matching codes found' : 'No HSN codes found'}
            </div>
          ) : (
            <>
              <ScrollArea className="w-full whitespace-nowrap">
                <div className="min-w-[800px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>HSN Code</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>GST Rate</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedCodes.map((code) => (
                        <TableRow key={code.id}>
                          <TableCell className="font-mono font-medium">{code.hsn_code}</TableCell>
                          <TableCell className="max-w-[300px] truncate">{code.description}</TableCell>
                          <TableCell>
                            {code.category ? (
                              <Badge variant="outline">{code.category}</Badge>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge className={`${gstRateColor(code.gst_rate)} border-0`}>
                              {code.gst_rate}%
                            </Badge>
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
                                  if (confirm('Delete this HSN code?')) {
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
            <DialogTitle>{editingCode ? 'Edit HSN Code' : 'Add HSN Code'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>HSN Code *</Label>
                <Input
                  value={formData.hsn_code}
                  onChange={(e) => setFormData({ ...formData, hsn_code: e.target.value })}
                  placeholder="e.g., 3004"
                  maxLength={10}
                />
              </div>
              <div className="space-y-2">
                <Label>GST Rate (%) *</Label>
                <Input
                  type="number"
                  value={formData.gst_rate}
                  onChange={(e) => setFormData({ ...formData, gst_rate: parseFloat(e.target.value) || 0 })}
                  min={0}
                  max={28}
                  step={0.01}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Description *</Label>
              <Input
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="e.g., Medicaments (Mixed or Unmixed)"
              />
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Input
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                placeholder="e.g., Pharmaceuticals"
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

export default HSNCodeManagement;
