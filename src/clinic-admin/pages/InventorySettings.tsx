import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Settings2, Plus, Trash2, Zap } from 'lucide-react';
import { toast } from 'sonner';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { invalidateClinicState } from '@/lib/clinicStateInvalidation';

const InventorySettings: React.FC = () => {
  const qc = useQueryClient();
  const { clinicId } = useClinicAdminAuth();
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ service_id: '', default_quantity: '1', default_unit: '', notes: '' });

  const { data: clinic } = useQuery({
    queryKey: ['clinic-inv-settings', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return null;
      const { data, error } = await supabase
        .from('clinics')
        .select('id, auto_consumption_enabled')
        .eq('id', clinicId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: services = [] } = useQuery({
    queryKey: ['clinic-procedures-for-issue', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('clinic_procedures')
        .select('id, name:procedure_name')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .is('deleted_at', null)
        .order('procedure_name');
      if (error) throw error;
      return (data || []) as Array<{ id: string; name: string }>;
    },
  });

  const { data: settings = [] } = useQuery({
    queryKey: ['service-default-issue', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('service_default_issue_settings')
        .select('*')
        .eq('clinic_id', clinicId);
      if (error) throw error;
      return data || [];
    },
  });

  const toggleAuto = useMutation({
    mutationFn: async (enabled: boolean) => {
      if (!clinicId) throw new Error('Select a clinic');
      const { error } = await supabase
        .from('clinics')
        .update({ auto_consumption_enabled: enabled })
        .eq('id', clinicId);
      if (error) throw error;
    },
    onSuccess: () => {
      void invalidateClinicState(qc, clinicId);
      toast.success('Auto-consumption setting updated');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const addSetting = useMutation({
    mutationFn: async () => {
      if (!clinicId) throw new Error('Select a clinic');
      if (!form.service_id || !form.default_unit) throw new Error('Service and unit required');
      const { error } = await supabase.from('service_default_issue_settings').insert({
        clinic_id: clinicId,
        service_id: form.service_id,
        default_quantity: parseFloat(form.default_quantity) || 1,
        default_unit: form.default_unit,
        notes: form.notes || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['service-default-issue'] });
      setAddOpen(false);
      setForm({ service_id: '', default_quantity: '1', default_unit: '', notes: '' });
      toast.success('Default issue setting added');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteSetting = useMutation({
    mutationFn: async (id: string) => {
      if (!clinicId) throw new Error('Select a clinic');
      const { error } = await supabase.from('service_default_issue_settings').delete().eq('id', id).eq('clinic_id', clinicId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['service-default-issue'] });
      toast.success('Removed');
    },
  });

  const serviceMap = new Map(services.map((s: any) => [s.id, s.name]));

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Zap className="h-5 w-5 text-primary" /> Auto-Consumption
          </CardTitle>
          <CardDescription>
            When enabled, procedure consumables are automatically deducted from stock as procedures are performed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <Label htmlFor="auto-consume" className="font-medium">
              Enable Auto-Consumption
            </Label>
            <Switch
              id="auto-consume"
              checked={!!clinic?.auto_consumption_enabled}
              onCheckedChange={(v) => toggleAuto.mutate(v)}
              disabled={toggleAuto.isPending}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Settings2 className="h-5 w-5 text-primary" /> Default Issue Settings
            </CardTitle>
            <CardDescription>Pre-configure default issue quantity and unit per service.</CardDescription>
          </div>
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4 mr-1" /> Add Setting
          </Button>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Service</TableHead>
                <TableHead>Default Qty</TableHead>
                <TableHead>Unit</TableHead>
                <TableHead>Notes</TableHead>
                <TableHead className="w-16"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {settings.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-6">
                    No default issue settings configured.
                  </TableCell>
                </TableRow>
              )}
              {settings.map((s: any) => (
                <TableRow key={s.id}>
                  <TableCell>{serviceMap.get(s.service_id) || 'Service'}</TableCell>
                  <TableCell>{s.default_quantity}</TableCell>
                  <TableCell>{s.default_unit}</TableCell>
                  <TableCell className="text-muted-foreground text-xs">{s.notes || '—'}</TableCell>
                  <TableCell>
                    <Button size="icon" variant="ghost" onClick={() => deleteSetting.mutate(s.id)}>
                      <Trash2 className="h-4 w-4 text-scoring-poor" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Default Issue Setting</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Service *</Label>
              <Select value={form.service_id} onValueChange={(v) => setForm({ ...form, service_id: v })}>
                <SelectTrigger><SelectValue placeholder="Select service" /></SelectTrigger>
                <SelectContent>
                  {services.map((s: any) => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Default Quantity *</Label>
                <Input type="number" step="0.01" value={form.default_quantity}
                  onChange={(e) => setForm({ ...form, default_quantity: e.target.value })} />
              </div>
              <div>
                <Label>Unit *</Label>
                <Input value={form.default_unit} placeholder="ml, g, pcs"
                  onChange={(e) => setForm({ ...form, default_unit: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>Notes</Label>
              <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={() => addSetting.mutate()} disabled={addSetting.isPending}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default InventorySettings;
