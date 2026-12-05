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
import { Plus, Pencil, Trash2, Search, Loader2, TestTube } from 'lucide-react';
import { toast } from 'sonner';

interface SampleType {
  id: string;
  clinic_id: string;
  lookup_type: string;
  value_code: string;
  value_label: string;
  display_order: number;
  is_active: boolean;
}

const DEFAULT_SAMPLE_TYPES = [
  'Blood', 'Urine', 'Serum', 'Plasma', 'Swab', 'Tissue', 'Saliva', 'Stool', 'Hair', 'Nail', 'CSF', 'Sputum', 'Aspirate',
];

const emptyForm = { value_code: '', value_label: '', display_order: 0, is_active: true };

const MasterSampleTypes = () => {
  const { clinic } = useClinic();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [formData, setFormData] = useState(emptyForm);

  const { data: sampleTypes = [], isLoading } = useQuery({
    queryKey: ['lookup-values', clinic?.id, 'lab_sample_type'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('lookup_values' as any)
        .select('*')
        .eq('clinic_id', clinic!.id)
        .eq('lookup_type', 'lab_sample_type')
        .order('display_order');
      if (error) throw error;
      return (data || []) as unknown as SampleType[];
    },
    enabled: !!clinic?.id,
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: any) => {
      if (editingId) {
        const { error } = await supabase
          .from('lookup_values' as any)
          .update({ value_code: payload.value_code, value_label: payload.value_label, display_order: payload.display_order, is_active: payload.is_active })
          .eq('id', editingId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('lookup_values' as any)
          .insert({ ...payload, clinic_id: clinic!.id, lookup_type: 'lab_sample_type', metadata: {} });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lookup-values', clinic?.id, 'lab_sample_type'] });
      toast.success(editingId ? 'Sample type updated' : 'Sample type added');
      setDialogOpen(false);
    },
    onError: (e: any) => toast.error(e.message || 'Failed to save'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('lookup_values' as any).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lookup-values', clinic?.id, 'lab_sample_type'] });
      toast.success('Sample type deleted');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData({ ...emptyForm, display_order: sampleTypes.length });
    setDialogOpen(true);
  };

  const handleOpenEdit = (st: SampleType) => {
    setEditingId(st.id);
    setFormData({ value_code: st.value_code, value_label: st.value_label, display_order: st.display_order, is_active: st.is_active });
    setDialogOpen(true);
  };

  const handleSave = () => {
    if (!formData.value_code || !formData.value_label) {
      toast.error('Code and label are required');
      return;
    }
    saveMutation.mutate(formData);
  };

  const handleSeedDefaults = async () => {
    const existingCodes = sampleTypes.map(s => s.value_code.toLowerCase());
    const toSeed = DEFAULT_SAMPLE_TYPES.filter(st => !existingCodes.includes(st.toLowerCase()));
    if (toSeed.length === 0) {
      toast.info('All default sample types already exist');
      return;
    }
    const rows = toSeed.map((st, i) => ({
      clinic_id: clinic!.id,
      lookup_type: 'lab_sample_type',
      value_code: st,
      value_label: st,
      display_order: sampleTypes.length + i,
      is_active: true,
      metadata: {},
    }));
    const { error } = await supabase.from('lookup_values' as any).insert(rows);
    if (error) {
      toast.error(error.message);
    } else {
      toast.success(`Added ${toSeed.length} default sample types`);
      queryClient.invalidateQueries({ queryKey: ['lookup-values', clinic?.id, 'lab_sample_type'] });
    }
  };

  const filtered = sampleTypes.filter(s =>
    s.value_label.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.value_code.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const { paginatedData: paginatedSamples, currentPage, pageSize, totalItems, setCurrentPage, setPageSize: handlePageSizeChange } = useTablePagination(filtered);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground">Manage sample types available for lab test ordering</p>
        <div className="flex items-center gap-2">
          {sampleTypes.length === 0 && (
            <Button variant="outline" onClick={handleSeedDefaults}>
              <TestTube className="h-4 w-4 mr-2" />
              Seed Defaults
            </Button>
          )}
          <Button onClick={handleOpenAdd}>
            <Plus className="h-4 w-4 mr-2" />
            Add Sample Type
          </Button>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search sample types..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-9" />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : (
        <>
        <ScrollArea className="w-full whitespace-nowrap rounded-md border">
          <div style={{ minWidth: '500px' }}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Label</TableHead>
                  <TableHead>Display Order</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center">
                      <div className="flex flex-col items-center gap-2">
                        <TestTube className="h-8 w-8 text-muted-foreground opacity-40" />
                        <p className="text-muted-foreground">No sample types configured</p>
                        <Button variant="outline" size="sm" onClick={handleSeedDefaults}>
                          <TestTube className="h-4 w-4 mr-2" />
                          Seed Defaults
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedSamples.map(st => (
                    <TableRow key={st.id} className={!st.is_active ? 'opacity-50' : ''}>
                      <TableCell><span className="font-mono text-xs">{st.value_code}</span></TableCell>
                      <TableCell className="font-medium">{st.value_label}</TableCell>
                      <TableCell>{st.display_order}</TableCell>
                      <TableCell>
                        <Badge variant={st.is_active ? 'default' : 'secondary'} className="text-xs">
                          {st.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="icon" onClick={() => handleOpenEdit(st)}><Pencil className="h-4 w-4" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => { if (confirm('Delete this sample type?')) deleteMutation.mutate(st.id); }}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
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
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edit Sample Type' : 'Add Sample Type'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>Code *</Label>
              <Input value={formData.value_code} onChange={e => setFormData({ ...formData, value_code: e.target.value })} placeholder="e.g., Blood" className="mt-1" />
            </div>
            <div>
              <Label>Label *</Label>
              <Input value={formData.value_label} onChange={e => setFormData({ ...formData, value_label: e.target.value })} placeholder="e.g., Blood" className="mt-1" />
            </div>
            <div>
              <Label>Display Order</Label>
              <Input type="number" value={formData.display_order} onChange={e => setFormData({ ...formData, display_order: parseInt(e.target.value) || 0 })} className="mt-1" />
            </div>
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <Label>Active</Label>
              <Switch checked={formData.is_active} onCheckedChange={v => setFormData({ ...formData, is_active: v })} />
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

export default MasterSampleTypes;
