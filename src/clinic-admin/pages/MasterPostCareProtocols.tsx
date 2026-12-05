import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Camera, Clock, Heart } from 'lucide-react';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';

interface PostCareSchedule {
  id: string;
  clinic_id: string;
  procedure_id: string | null;
  schedule_name: string;
  follow_up_days: number[];
  questions: any;
  require_photo: boolean;
  is_active: boolean;
  created_at: string;
  procedure?: { procedure_name: string } | null;
}

const MasterPostCareProtocols = () => {
  const { clinicId } = useClinicAdminAuth();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    schedule_name: '',
    procedure_id: '',
    follow_up_days: '1,3,7',
    require_photo: true,
    is_active: true,
  });

  const { data: schedules, isLoading } = useQuery({
    queryKey: ['post-care-schedules', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('post_care_schedules')
        .select('*, procedure:clinic_procedures(procedure_name)')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as unknown as PostCareSchedule[];
    },
    enabled: !!clinicId,
  });

  const { data: procedures } = useQuery({
    queryKey: ['clinic-procedures-for-postcare', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('clinic_procedures')
        .select('id, procedure_name')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('procedure_name');
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!clinicId) throw new Error('No clinic');
      const days = form.follow_up_days.split(',').map(d => parseInt(d.trim())).filter(d => !isNaN(d));
      if (days.length === 0) throw new Error('At least one follow-up day is required');

      const payload = {
        clinic_id: clinicId,
        schedule_name: form.schedule_name.trim(),
        procedure_id: form.procedure_id || null,
        follow_up_days: days,
        require_photo: form.require_photo,
        is_active: form.is_active,
      };

      if (editingId) {
        const { error } = await supabase.from('post_care_schedules').update(payload).eq('id', editingId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('post_care_schedules').insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['post-care-schedules'] });
      toast.success(editingId ? 'Protocol updated' : 'Protocol created');
      resetForm();
    },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('post_care_schedules').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['post-care-schedules'] });
      toast.success('Protocol deleted');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const resetForm = () => {
    setForm({ schedule_name: '', procedure_id: '', follow_up_days: '1,3,7', require_photo: true, is_active: true });
    setEditingId(null);
    setDialogOpen(false);
  };

  const openEdit = (s: PostCareSchedule) => {
    setForm({
      schedule_name: s.schedule_name,
      procedure_id: s.procedure_id || '',
      follow_up_days: s.follow_up_days.join(', '),
      require_photo: s.require_photo,
      is_active: s.is_active,
    });
    setEditingId(s.id);
    setDialogOpen(true);
  };

  if (!clinicId) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Post-Care Protocols</h2>
          <p className="text-sm text-muted-foreground">Configure follow-up schedules and photo requirements for procedures</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={(open) => { if (!open) resetForm(); else setDialogOpen(true); }}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-2"><Plus className="h-4 w-4" /> Add Protocol</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingId ? 'Edit' : 'New'} Post-Care Protocol</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Protocol Name *</Label>
                <Input value={form.schedule_name} onChange={e => setForm(f => ({ ...f, schedule_name: e.target.value }))} placeholder="e.g. Post-Laser Follow-up" />
              </div>
              <div className="space-y-2">
                <Label>Linked Procedure</Label>
                <Select value={form.procedure_id} onValueChange={v => setForm(f => ({ ...f, procedure_id: v === '_none' ? '' : v }))}>
                  <SelectTrigger><SelectValue placeholder="Select procedure (optional)" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">No specific procedure</SelectItem>
                    {procedures?.map(p => (
                      <SelectItem key={p.id} value={p.id}>{p.procedure_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {form.procedure_id && (
                  <AiGenerateButton
                    masterType="post_care_protocol"
                    context={{
                      procedure_name: procedures?.find(p => p.id === form.procedure_id)?.procedure_name || '',
                    }}
                    hint={`Post-care protocol for ${procedures?.find(p => p.id === form.procedure_id)?.procedure_name || 'procedure'}`}
                    placeholder="e.g. standard follow-up with photo monitoring"
                    buttonLabel="Generate with AI"
                    onGenerated={(data) => {
                      setForm(f => ({
                        ...f,
                        schedule_name: data.schedule_name || data.name || f.schedule_name,
                        follow_up_days: data.follow_up_days || f.follow_up_days,
                        require_photo: typeof data.require_photo === 'boolean' ? data.require_photo : f.require_photo,
                      }));
                    }}
                  />
                )}
              </div>
              <div className="space-y-2">
                <Label>Follow-up Days (comma-separated) *</Label>
                <Input value={form.follow_up_days} onChange={e => setForm(f => ({ ...f, follow_up_days: e.target.value }))} placeholder="1, 3, 7, 14" />
                <p className="text-xs text-muted-foreground">Days after procedure when follow-up reminders are sent</p>
              </div>
              <div className="flex items-center justify-between">
                <Label>Require Photo Upload</Label>
                <Switch checked={form.require_photo} onCheckedChange={v => setForm(f => ({ ...f, require_photo: v }))} />
              </div>
              <div className="flex items-center justify-between">
                <Label>Active</Label>
                <Switch checked={form.is_active} onCheckedChange={v => setForm(f => ({ ...f, is_active: v }))} />
              </div>
              <Button onClick={() => saveMutation.mutate()} disabled={!form.schedule_name.trim() || saveMutation.isPending} className="w-full">
                {saveMutation.isPending ? 'Saving...' : editingId ? 'Update' : 'Create'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="text-sm text-muted-foreground animate-pulse py-8 text-center">Loading protocols…</div>
      ) : !schedules?.length ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Heart className="h-12 w-12 text-muted-foreground/30 mb-4" />
            <h3 className="font-medium mb-1">No post-care protocols yet</h3>
            <p className="text-sm text-muted-foreground mb-4">Create protocols to automate patient follow-ups after procedures</p>
            <Button size="sm" onClick={() => setDialogOpen(true)}><Plus className="h-4 w-4 mr-2" /> Add First Protocol</Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Protocol Name</TableHead>
                <TableHead>Procedure</TableHead>
                <TableHead>Follow-up Days</TableHead>
                <TableHead>Photo</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-24">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {schedules.map(s => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.schedule_name}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">{s.procedure?.procedure_name || '—'}</TableCell>
                  <TableCell>
                    <div className="flex gap-1 flex-wrap">
                      {s.follow_up_days.map(d => (
                        <Badge key={d} variant="outline" className="gap-1 text-xs">
                          <Clock className="h-3 w-3" /> Day {d}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    {s.require_photo ? <Camera className="h-4 w-4 text-primary" /> : <span className="text-muted-foreground text-xs">No</span>}
                  </TableCell>
                  <TableCell>
                    <Badge variant={s.is_active ? 'default' : 'secondary'}>{s.is_active ? 'Active' : 'Inactive'}</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(s)}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => deleteMutation.mutate(s.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
};

export default MasterPostCareProtocols;
