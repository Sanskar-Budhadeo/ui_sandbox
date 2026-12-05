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
import { Plus, Pencil, Trash2, Wrench, GripVertical, Zap } from 'lucide-react';
import { toast } from 'sonner';

interface ResourceType {
  id: string;
  type_code: string;
  type_name: string;
  description: string | null;
  icon_name: string | null;
  color_bg: string;
  color_text: string;
  requires_calibration: boolean;
  maintenance_interval_days: number | null;
  is_active: boolean;
  display_order: number;
}

const ResourceTypeManagement = () => {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingType, setEditingType] = useState<ResourceType | null>(null);
  const [formData, setFormData] = useState({
    type_code: '',
    type_name: '',
    description: '',
    icon_name: '',
    color_bg: 'bg-gray-100',
    color_text: 'text-gray-700',
    requires_calibration: false,
    maintenance_interval_days: 0,
    is_active: true,
    display_order: 0,
  });

  const { data: types = [], isLoading } = useQuery({
    queryKey: ['resource-types-admin'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('resource_types')
        .select('*')
        .order('display_order');
      if (error) throw error;
      return data as ResourceType[];
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (data: typeof formData & { id?: string }) => {
      const payload = {
        ...data,
        description: data.description || null,
        icon_name: data.icon_name || null,
        maintenance_interval_days: data.maintenance_interval_days || null,
      };
      if (data.id) {
        const { error } = await supabase
          .from('resource_types')
          .update(payload)
          .eq('id', data.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('resource_types')
          .insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resource-types-admin'] });
      toast.success(editingType ? 'Resource type updated' : 'Resource type created');
      handleCloseDialog();
    },
    onError: (error) => {
      toast.error('Failed to save: ' + error.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('resource_types')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resource-types-admin'] });
      toast.success('Resource type deleted');
    },
    onError: (error) => {
      toast.error('Failed to delete: ' + error.message);
    },
  });

  const handleOpenDialog = (type?: ResourceType) => {
    if (type) {
      setEditingType(type);
      setFormData({
        type_code: type.type_code,
        type_name: type.type_name,
        description: type.description || '',
        icon_name: type.icon_name || '',
        color_bg: type.color_bg,
        color_text: type.color_text,
        requires_calibration: type.requires_calibration,
        maintenance_interval_days: type.maintenance_interval_days || 0,
        is_active: type.is_active,
        display_order: type.display_order,
      });
    } else {
      setEditingType(null);
      setFormData({
        type_code: '',
        type_name: '',
        description: '',
        icon_name: '',
        color_bg: 'bg-gray-100',
        color_text: 'text-gray-700',
        requires_calibration: false,
        maintenance_interval_days: 0,
        is_active: true,
        display_order: types.length,
      });
    }
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingType(null);
  };

  const handleSave = () => {
    if (!formData.type_code || !formData.type_name) {
      toast.error('Type code and name are required');
      return;
    }
    saveMutation.mutate(editingType ? { ...formData, id: editingType.id } : formData);
  };

  const colorOptions = [
    { bg: 'bg-red-100', text: 'text-red-700', label: 'Red' },
    { bg: 'bg-blue-100', text: 'text-blue-700', label: 'Blue' },
    { bg: 'bg-green-100', text: 'text-green-700', label: 'Green' },
    { bg: 'bg-purple-100', text: 'text-purple-700', label: 'Purple' },
    { bg: 'bg-orange-100', text: 'text-orange-700', label: 'Orange' },
    { bg: 'bg-yellow-100', text: 'text-yellow-700', label: 'Yellow' },
    { bg: 'bg-cyan-100', text: 'text-cyan-700', label: 'Cyan' },
    { bg: 'bg-pink-100', text: 'text-pink-700', label: 'Pink' },
    { bg: 'bg-indigo-100', text: 'text-indigo-700', label: 'Indigo' },
    { bg: 'bg-gray-100', text: 'text-gray-700', label: 'Gray' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Resource Types</h1>
          <p className="text-muted-foreground">Manage equipment and resource categories</p>
        </div>
        <Button onClick={() => handleOpenDialog()}>
          <Plus className="h-4 w-4 mr-2" />
          Add Resource Type
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wrench className="h-5 w-5" />
            Resource Types ({types.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading...</div>
          ) : types.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No resource types found. Add your first type.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12"></TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Preview</TableHead>
                  <TableHead>Calibration</TableHead>
                  <TableHead>Maintenance</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {types.map((type) => (
                  <TableRow key={type.id}>
                    <TableCell>
                      <GripVertical className="h-4 w-4 text-muted-foreground cursor-move" />
                    </TableCell>
                    <TableCell className="font-mono text-sm">{type.type_code}</TableCell>
                    <TableCell className="font-medium">{type.type_name}</TableCell>
                    <TableCell>
                      <Badge className={`${type.color_bg} ${type.color_text} border-0`}>
                        {type.type_name}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {type.requires_calibration ? (
                        <Badge variant="outline" className="text-orange-600">
                          <Zap className="h-3 w-3 mr-1" />
                          Required
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {type.maintenance_interval_days ? (
                        <span>{type.maintenance_interval_days} days</span>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={type.is_active ? 'default' : 'secondary'}>
                        {type.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="icon" onClick={() => handleOpenDialog(type)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            if (confirm('Delete this resource type?')) {
                              deleteMutation.mutate(type.id);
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
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingType ? 'Edit Resource Type' : 'Add Resource Type'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Type Code *</Label>
                <Input
                  value={formData.type_code}
                  onChange={(e) => setFormData({ ...formData, type_code: e.target.value.toLowerCase() })}
                  placeholder="e.g., laser"
                />
              </div>
              <div className="space-y-2">
                <Label>Type Name *</Label>
                <Input
                  value={formData.type_name}
                  onChange={(e) => setFormData({ ...formData, type_name: e.target.value })}
                  placeholder="e.g., Laser Device"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Optional description"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Icon Name (Lucide)</Label>
                <Input
                  value={formData.icon_name}
                  onChange={(e) => setFormData({ ...formData, icon_name: e.target.value })}
                  placeholder="e.g., Zap"
                />
              </div>
              <div className="space-y-2">
                <Label>Maintenance Interval (days)</Label>
                <Input
                  type="number"
                  value={formData.maintenance_interval_days}
                  onChange={(e) => setFormData({ ...formData, maintenance_interval_days: parseInt(e.target.value) || 0 })}
                />
              </div>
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
              <div>
                <Label>Requires Calibration</Label>
                <p className="text-xs text-muted-foreground">Equipment needs periodic calibration</p>
              </div>
              <Switch
                checked={formData.requires_calibration}
                onCheckedChange={(checked) => setFormData({ ...formData, requires_calibration: checked })}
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

export default ResourceTypeManagement;
