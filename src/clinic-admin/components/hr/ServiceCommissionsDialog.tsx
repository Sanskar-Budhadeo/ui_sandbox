import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Loader2, Trash2, Plus } from 'lucide-react';

interface Props {
  staff: any | null;
  clinicId: string | null;
  onOpenChange: (open: boolean) => void;
}

export function ServiceCommissionsDialog({ staff, clinicId, onOpenChange }: Props) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    procedure_id: '',
    commission_type: 'percentage',
    commission_value: '',
  });

  const { data: procedures } = useQuery({
    queryKey: ['procedures-for-commission', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('procedure_types')
        .select('id, type_name')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('type_name')
        .limit(500);
      if (error) throw error;
      return (data || []).map((p: any) => ({ id: p.id, name: p.type_name }));
    },
    enabled: !!clinicId,
  });

  const { data: overrides, isLoading } = useQuery({
    queryKey: ['staff-service-commissions', staff?.id],
    queryFn: async () => {
      if (!staff) return [];
      const { data, error } = await supabase
        .from('staff_service_commissions')
        .select('*')
        .eq('staff_id', staff.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!staff,
  });

  const procMap = new Map((procedures || []).map((p: any) => [p.id, p]));

  const addMutation = useMutation({
    mutationFn: async () => {
      if (!clinicId || !staff) throw new Error('Missing data');
      const { error } = await supabase.from('staff_service_commissions').upsert({
        clinic_id: clinicId,
        staff_id: staff.id,
        procedure_id: form.procedure_id,
        commission_type: form.commission_type,
        commission_value: parseFloat(form.commission_value) || 0,
        is_active: true,
      }, { onConflict: 'staff_id,procedure_id' });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Commission saved');
      queryClient.invalidateQueries({ queryKey: ['staff-service-commissions', staff?.id] });
      setForm({ procedure_id: '', commission_type: 'percentage', commission_value: '' });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('staff_service_commissions').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Override removed');
      queryClient.invalidateQueries({ queryKey: ['staff-service-commissions', staff?.id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={!!staff} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Service Commissions — {staff?.full_name}</DialogTitle>
          <DialogDescription>Override the default commission for specific services performed by this staff member.</DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => { e.preventDefault(); addMutation.mutate(); }}
          className="grid grid-cols-12 gap-3 border rounded-lg p-3 items-end"
        >
          <div className="col-span-6 space-y-2">
            <Label>Service</Label>
            <Select value={form.procedure_id} onValueChange={(v) => setForm({ ...form, procedure_id: v })}>
              <SelectTrigger><SelectValue placeholder="Select service" /></SelectTrigger>
              <SelectContent>
                {procedures?.map((p: any) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="col-span-3 space-y-2">
            <Label>Type</Label>
            <Select value={form.commission_type} onValueChange={(v) => setForm({ ...form, commission_type: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="percentage">%</SelectItem>
                <SelectItem value="fixed">Fixed ₹</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="col-span-2 space-y-2">
            <Label>Value</Label>
            <Input type="number" min="0" step="0.01" value={form.commission_value} onChange={(e) => setForm({ ...form, commission_value: e.target.value })} required />
          </div>
          <div className="col-span-1">
            <Button aria-label="Add" type="submit" size="icon" disabled={!form.procedure_id || !form.commission_value || addMutation.isPending}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </form>

        {isLoading ? (
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto my-6" />
        ) : overrides?.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">No service-level overrides yet. Defaults from base commission % apply.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Service</TableHead>
                <TableHead>Commission</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {overrides?.map((o: any) => {
                const proc: any = procMap.get(o.procedure_id);
                return (
                  <TableRow key={o.id}>
                    <TableCell>{proc?.name || o.procedure_id}</TableCell>
                    <TableCell className="font-medium">
                      {o.commission_type === 'percentage' ? `${o.commission_value}%` : `₹${Number(o.commission_value).toLocaleString()}`}
                    </TableCell>
                    <TableCell>
                      <Badge variant={o.is_active ? 'default' : 'outline'} className="text-xs">
                        {o.is_active ? 'Active' : 'Disabled'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => deleteMutation.mutate(o.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </DialogContent>
    </Dialog>
  );
}
