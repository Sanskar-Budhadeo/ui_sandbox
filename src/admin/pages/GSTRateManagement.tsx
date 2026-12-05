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
import { Plus, Pencil, Trash2, Percent } from 'lucide-react';
import { toast } from 'sonner';
import { MasterBulkImportButton } from '@/components/bulk-upload';

interface GSTRate {
  id: string;
  rate_code: string;
  rate_percent: number;
  description: string | null;
  cgst_percent: number | null;
  sgst_percent: number | null;
  hsn_code: string | null;
  is_active: boolean;
  display_order: number;
}

const GSTRateManagement = () => {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRate, setEditingRate] = useState<GSTRate | null>(null);
  const [formData, setFormData] = useState({
    rate_code: '',
    rate_percent: 18,
    description: '',
    hsn_code: '',
    display_order: 0,
    is_active: true,
  });

  const { data: rates = [], isLoading } = useQuery({
    queryKey: ['gst-rates-admin'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('gst_rates')
        .select('*')
        .order('display_order');
      if (error) throw error;
      return data as GSTRate[];
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (data: typeof formData & { id?: string }) => {
      if (data.id) {
        const { error } = await supabase
          .from('gst_rates')
          .update(data)
          .eq('id', data.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('gst_rates')
          .insert(data);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gst-rates-admin'] });
      toast.success(editingRate ? 'GST Rate updated' : 'GST Rate created');
      handleCloseDialog();
    },
    onError: (error) => {
      toast.error('Failed to save: ' + error.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('gst_rates')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gst-rates-admin'] });
      toast.success('GST Rate deleted');
    },
    onError: (error) => {
      toast.error('Failed to delete: ' + error.message);
    },
  });

  const handleOpenDialog = (rate?: GSTRate) => {
    if (rate) {
      setEditingRate(rate);
      setFormData({
        rate_code: rate.rate_code,
        rate_percent: rate.rate_percent,
        description: rate.description || '',
        hsn_code: (rate as any).hsn_code || '',
        display_order: rate.display_order,
        is_active: rate.is_active,
      });
    } else {
      setEditingRate(null);
      setFormData({
        rate_code: '',
        rate_percent: 18,
        description: '',
        hsn_code: '',
        display_order: rates.length,
        is_active: true,
      });
    }
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingRate(null);
  };

  const handleSave = () => {
    if (!formData.rate_code) {
      toast.error('Rate code is required');
      return;
    }
    saveMutation.mutate(editingRate ? { ...formData, id: editingRate.id } : formData);
  };

  const rateColor = (percent: number) => {
    if (percent === 0) return 'bg-green-100 text-green-700';
    if (percent <= 5) return 'bg-blue-100 text-blue-700';
    if (percent <= 12) return 'bg-yellow-100 text-yellow-700';
    if (percent <= 18) return 'bg-orange-100 text-orange-700';
    return 'bg-red-100 text-red-700';
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">GST Rates</h1>
          <p className="text-muted-foreground">Manage standard GST tax rate slabs</p>
        </div>
        <div className="flex items-center gap-2">
          <MasterBulkImportButton
            entity="gst_rate"
            onComplete={() => queryClient.invalidateQueries({ queryKey: ['gst-rates'] })}
            label="Bulk Import"
            size="default"
          />
          <Button onClick={() => handleOpenDialog()}>
            <Plus className="h-4 w-4 mr-2" />
            Add GST Rate
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Percent className="h-5 w-5" />
            GST Rate Slabs ({rates.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading...</div>
          ) : rates.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No GST rates found. Add your first rate.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Total GST</TableHead>
                  <TableHead>CGST</TableHead>
                  <TableHead>SGST</TableHead>
                  <TableHead>HSN/SAC</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rates.map((rate) => (
                  <TableRow key={rate.id}>
                    <TableCell className="font-mono font-medium">{rate.rate_code}</TableCell>
                    <TableCell>
                      <Badge className={`${rateColor(rate.rate_percent)} border-0`}>
                        {rate.rate_percent}%
                      </Badge>
                    </TableCell>
                    <TableCell>{rate.cgst_percent}%</TableCell>
                    <TableCell>{rate.sgst_percent}%</TableCell>
                    <TableCell className="text-xs text-muted-foreground font-mono">{(rate as any).hsn_code || '-'}</TableCell>
                    <TableCell className="text-muted-foreground">{rate.description || '-'}</TableCell>
                    <TableCell>
                      <Badge variant={rate.is_active ? 'default' : 'secondary'}>
                        {rate.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="icon" onClick={() => handleOpenDialog(rate)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            if (confirm('Delete this GST rate?')) {
                              deleteMutation.mutate(rate.id);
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
            <DialogTitle>{editingRate ? 'Edit GST Rate' : 'Add GST Rate'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Rate Code *</Label>
                <Input
                  value={formData.rate_code}
                  onChange={(e) => setFormData({ ...formData, rate_code: e.target.value.toUpperCase() })}
                  placeholder="e.g., GST_18"
                />
              </div>
              <div className="space-y-2">
                <Label>Rate Percent *</Label>
                <Input
                  type="number"
                  value={formData.rate_percent}
                  onChange={(e) => setFormData({ ...formData, rate_percent: parseFloat(e.target.value) || 0 })}
                  min={0}
                  max={100}
                  step={0.01}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="e.g., 18% GST Rate (Standard)"
              />
            </div>
            <div className="space-y-2">
              <Label>HSN/SAC Code</Label>
              <Input
                value={formData.hsn_code}
                onChange={(e) => setFormData({ ...formData, hsn_code: e.target.value })}
                placeholder="e.g., 3004, 9993"
              />
              <p className="text-xs text-muted-foreground">Default HSN/SAC code auto-filled when this rate is selected</p>
            </div>
            <div className="space-y-2">
              <Label>Display Order</Label>
              <Input
                type="number"
                value={formData.display_order}
                onChange={(e) => setFormData({ ...formData, display_order: parseInt(e.target.value) || 0 })}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label>Active</Label>
              <Switch
                checked={formData.is_active}
                onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
              />
            </div>
            <div className="p-3 bg-muted rounded-md text-sm">
              <p className="font-medium">Auto-calculated splits:</p>
              <p className="text-muted-foreground">CGST: {formData.rate_percent / 2}% | SGST: {formData.rate_percent / 2}%</p>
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

export default GSTRateManagement;
