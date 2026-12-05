import { useState } from 'react';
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
import { Plus, Pencil, Trash2, Ruler, GripVertical } from 'lucide-react';
import { toast } from 'sonner';

interface UnitOfMeasure {
  id: string;
  unit_code: string;
  unit_name: string;
  unit_symbol: string | null;
  plural_name: string | null;
  category: string | null;
  base_unit_code: string | null;
  conversion_factor: number | null;
  is_active: boolean;
  display_order: number;
}

const UnitOfMeasureManagement = () => {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<UnitOfMeasure | null>(null);
  const [formData, setFormData] = useState({
    unit_code: '',
    unit_name: '',
    unit_symbol: '',
    plural_name: '',
    category: '',
    base_unit_code: '',
    conversion_factor: 1,
    is_active: true,
    display_order: 0,
  });

  const { data: units = [], isLoading } = useQuery({
    queryKey: ['units-of-measure-admin'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('units_of_measure')
        .select('*')
        .order('display_order');
      if (error) throw error;
      return data as UnitOfMeasure[];
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (data: typeof formData & { id?: string }) => {
      const payload = {
        ...data,
        unit_symbol: data.unit_symbol || null,
        plural_name: data.plural_name || null,
        category: data.category || null,
        base_unit_code: data.base_unit_code || null,
      };
      if (data.id) {
        const { error } = await supabase
          .from('units_of_measure')
          .update(payload)
          .eq('id', data.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('units_of_measure')
          .insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['units-of-measure-admin'] });
      toast.success(editingUnit ? 'Unit updated' : 'Unit created');
      handleCloseDialog();
    },
    onError: (error) => {
      toast.error('Failed to save: ' + error.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('units_of_measure')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['units-of-measure-admin'] });
      toast.success('Unit deleted');
    },
    onError: (error) => {
      toast.error('Failed to delete: ' + error.message);
    },
  });

  const handleOpenDialog = (unit?: UnitOfMeasure) => {
    if (unit) {
      setEditingUnit(unit);
      setFormData({
        unit_code: unit.unit_code,
        unit_name: unit.unit_name,
        unit_symbol: unit.unit_symbol || '',
        plural_name: unit.plural_name || '',
        category: unit.category || '',
        base_unit_code: unit.base_unit_code || '',
        conversion_factor: unit.conversion_factor || 1,
        is_active: unit.is_active,
        display_order: unit.display_order,
      });
    } else {
      setEditingUnit(null);
      setFormData({
        unit_code: '',
        unit_name: '',
        unit_symbol: '',
        plural_name: '',
        category: '',
        base_unit_code: '',
        conversion_factor: 1,
        is_active: true,
        display_order: units.length,
      });
    }
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingUnit(null);
  };

  const handleSave = () => {
    if (!formData.unit_code || !formData.unit_name) {
      toast.error('Unit code and name are required');
      return;
    }
    saveMutation.mutate(editingUnit ? { ...formData, id: editingUnit.id } : formData);
  };

  // Group by category
  const groupedUnits = units.reduce((acc, unit) => {
    const cat = unit.category || 'Other';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(unit);
    return acc;
  }, {} as Record<string, UnitOfMeasure[]>);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Units of Measure</h1>
          <p className="text-muted-foreground">Manage standard measurement units for inventory</p>
        </div>
        <Button onClick={() => handleOpenDialog()}>
          <Plus className="h-4 w-4 mr-2" />
          Add Unit
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Ruler className="h-5 w-5" />
            Units ({units.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading...</div>
          ) : units.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No units found. Add your first unit.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12"></TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Symbol</TableHead>
                  <TableHead>Plural</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {units.map((unit) => (
                  <TableRow key={unit.id}>
                    <TableCell>
                      <GripVertical className="h-4 w-4 text-muted-foreground cursor-move" />
                    </TableCell>
                    <TableCell className="font-mono font-medium">{unit.unit_code}</TableCell>
                    <TableCell>{unit.unit_name}</TableCell>
                    <TableCell>{unit.unit_symbol || '-'}</TableCell>
                    <TableCell className="text-muted-foreground">{unit.plural_name || '-'}</TableCell>
                    <TableCell>
                      {unit.category ? (
                        <Badge variant="outline">{unit.category}</Badge>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={unit.is_active ? 'default' : 'secondary'}>
                        {unit.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="icon" onClick={() => handleOpenDialog(unit)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            if (confirm('Delete this unit?')) {
                              deleteMutation.mutate(unit.id);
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
          )}
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingUnit ? 'Edit Unit' : 'Add Unit'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Unit Code *</Label>
                <Input
                  value={formData.unit_code}
                  onChange={(e) => setFormData({ ...formData, unit_code: e.target.value.toLowerCase() })}
                  placeholder="e.g., mg"
                />
              </div>
              <div className="space-y-2">
                <Label>Unit Name *</Label>
                <Input
                  value={formData.unit_name}
                  onChange={(e) => setFormData({ ...formData, unit_name: e.target.value })}
                  placeholder="e.g., Milligram"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Symbol</Label>
                <Input
                  value={formData.unit_symbol}
                  onChange={(e) => setFormData({ ...formData, unit_symbol: e.target.value })}
                  placeholder="e.g., mg"
                />
              </div>
              <div className="space-y-2">
                <Label>Plural Name</Label>
                <Input
                  value={formData.plural_name}
                  onChange={(e) => setFormData({ ...formData, plural_name: e.target.value })}
                  placeholder="e.g., Milligrams"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Input
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                placeholder="e.g., Weight, Volume, Count"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Base Unit Code</Label>
                <Input
                  value={formData.base_unit_code}
                  onChange={(e) => setFormData({ ...formData, base_unit_code: e.target.value })}
                  placeholder="e.g., g (for mg)"
                />
              </div>
              <div className="space-y-2">
                <Label>Conversion Factor</Label>
                <Input
                  type="number"
                  value={formData.conversion_factor}
                  onChange={(e) => setFormData({ ...formData, conversion_factor: parseFloat(e.target.value) || 1 })}
                  step={0.0001}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Display Order</Label>
                <Input
                  type="number"
                  value={formData.display_order}
                  onChange={(e) => setFormData({ ...formData, display_order: parseInt(e.target.value) || 0 })}
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-6">
                <Switch
                  checked={formData.is_active}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                />
                <Label>Active</Label>
              </div>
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

export default UnitOfMeasureManagement;
