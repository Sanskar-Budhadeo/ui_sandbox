import { useState } from 'react';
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
import { Plus, Pencil, Trash2, CalendarCheck, GripVertical } from 'lucide-react';
import { toast } from 'sonner';

interface AppointmentStatus {
  id: string;
  status_code: string;
  status_name: string;
  description: string | null;
  color_bg: string;
  color_text: string | null;
  color_border: string | null;
  display_order: number | null;
  is_active: boolean | null;
  is_terminal: boolean | null;
}

const AppointmentStatusManagement = () => {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingStatus, setEditingStatus] = useState<AppointmentStatus | null>(null);
  const [formData, setFormData] = useState({
    status_code: '',
    status_name: '',
    description: '',
    color_bg: 'bg-blue-100',
    color_text: 'text-blue-700',
    color_border: 'border-blue-300',
    display_order: 0,
    is_active: true,
    is_terminal: false,
  });

  const { data: statuses = [], isLoading } = useQuery({
    queryKey: ['appointment-statuses-admin'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('appointment_statuses')
        .select('*')
        .order('display_order');
      if (error) throw error;
      return data as AppointmentStatus[];
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (data: typeof formData & { id?: string }) => {
      if (data.id) {
        const { error } = await supabase
          .from('appointment_statuses')
          .update(data)
          .eq('id', data.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('appointment_statuses')
          .insert(data);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointment-statuses-admin'] });
      toast.success(editingStatus ? 'Status updated' : 'Status created');
      handleCloseDialog();
    },
    onError: (error) => {
      toast.error('Failed to save status: ' + error.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('appointment_statuses')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointment-statuses-admin'] });
      toast.success('Status deleted');
    },
    onError: (error) => {
      toast.error('Failed to delete status: ' + error.message);
    },
  });

  const handleOpenDialog = (status?: AppointmentStatus) => {
    if (status) {
      setEditingStatus(status);
      setFormData({
        status_code: status.status_code,
        status_name: status.status_name,
        description: status.description || '',
        color_bg: status.color_bg,
        color_text: status.color_text || 'text-gray-700',
        color_border: status.color_border || '',
        display_order: status.display_order || 0,
        is_active: status.is_active ?? true,
        is_terminal: status.is_terminal ?? false,
      });
    } else {
      setEditingStatus(null);
      setFormData({
        status_code: '',
        status_name: '',
        description: '',
        color_bg: 'bg-blue-100',
        color_text: 'text-blue-700',
        color_border: 'border-blue-300',
        display_order: statuses.length,
        is_active: true,
        is_terminal: false,
      });
    }
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingStatus(null);
  };

  const handleSave = () => {
    if (!formData.status_code || !formData.status_name) {
      toast.error('Code and name are required');
      return;
    }
    saveMutation.mutate(editingStatus ? { ...formData, id: editingStatus.id } : formData);
  };

  const colorOptions = [
    { bg: 'bg-yellow-100', text: 'text-yellow-700', border: 'border-yellow-300', label: 'Yellow' },
    { bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-300', label: 'Blue' },
    { bg: 'bg-green-100', text: 'text-green-700', border: 'border-green-300', label: 'Green' },
    { bg: 'bg-purple-100', text: 'text-purple-700', border: 'border-purple-300', label: 'Purple' },
    { bg: 'bg-orange-100', text: 'text-orange-700', border: 'border-orange-300', label: 'Orange' },
    { bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-300', label: 'Red' },
    { bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-300', label: 'Gray' },
    { bg: 'bg-cyan-100', text: 'text-cyan-700', border: 'border-cyan-300', label: 'Cyan' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Appointment Statuses</h1>
          <p className="text-muted-foreground">Configure appointment workflow status codes</p>
        </div>
        <div className="flex items-center gap-2">
          <MasterBulkImportButton
            entity="appointment_status"
            onComplete={() => queryClient.invalidateQueries({ queryKey: ['appointment-statuses-admin'] })}
            label="Bulk Import"
            size="default"
          />
          <Button onClick={() => handleOpenDialog()}>
            <Plus className="h-4 w-4 mr-2" />
            Add Status
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarCheck className="h-5 w-5" />
            Statuses ({statuses.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading...</div>
          ) : statuses.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No statuses found. Add your first status.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12"></TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Preview</TableHead>
                  <TableHead>Terminal</TableHead>
                  <TableHead>Order</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {statuses.map((status) => (
                  <TableRow key={status.id}>
                    <TableCell>
                      <GripVertical className="h-4 w-4 text-muted-foreground cursor-move" />
                    </TableCell>
                    <TableCell className="font-mono text-sm">{status.status_code}</TableCell>
                    <TableCell className="font-medium">{status.status_name}</TableCell>
                    <TableCell>
                      <Badge className={`${status.color_bg} ${status.color_text} border-0`}>
                        {status.status_name}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {status.is_terminal ? (
                        <Badge variant="outline">Terminal</Badge>
                      ) : (
                        <span className="text-muted-foreground text-sm">-</span>
                      )}
                    </TableCell>
                    <TableCell>{status.display_order}</TableCell>
                    <TableCell>
                      <Badge variant={status.is_active ? 'default' : 'secondary'}>
                        {status.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleOpenDialog(status)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            if (confirm('Delete this status?')) {
                              deleteMutation.mutate(status.id);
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
            <DialogTitle>
              {editingStatus ? 'Edit Status' : 'Add Status'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Status Code *</Label>
                <Input
                  value={formData.status_code}
                  onChange={(e) => setFormData({ ...formData, status_code: e.target.value.toLowerCase() })}
                  placeholder="e.g., confirmed"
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
              <Label>Status Name *</Label>
              <Input
                value={formData.status_name}
                onChange={(e) => setFormData({ ...formData, status_name: e.target.value })}
                placeholder="e.g., Confirmed"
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
              <Label>Color Theme</Label>
              <div className="flex flex-wrap gap-2">
                {colorOptions.map((color) => (
                  <button
                    key={color.label}
                    type="button"
                    onClick={() => setFormData({ 
                      ...formData, 
                      color_bg: color.bg, 
                      color_text: color.text,
                      color_border: color.border 
                    })}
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
                <Label>Terminal Status</Label>
                <p className="text-xs text-muted-foreground">End state (completed, cancelled, etc.)</p>
              </div>
              <Switch
                checked={formData.is_terminal}
                onCheckedChange={(checked) => setFormData({ ...formData, is_terminal: checked })}
              />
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
                {formData.status_name || 'Status Name'}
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

export default AppointmentStatusManagement;
