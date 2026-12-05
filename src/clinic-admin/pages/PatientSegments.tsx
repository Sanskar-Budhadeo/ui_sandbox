import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';
import { Users, Plus, Trash2, Hash, MoreVertical, Save, Pencil, Copy } from 'lucide-react';
import CustomersDrawer from '../components/segments/CustomersDrawer';
import { IconPicker, SegmentIcon } from '../components/segments/IconPicker';
import { fetchSegmentCount, useSegmentCount, type SegmentFilter } from '@/hooks/useSegmentCustomerCount';

function CountCell({ clinicId, segment, onClick }: { clinicId: string; segment: any; onClick: () => void }) {
  const { data, isLoading } = useSegmentCount(clinicId, segment.id, segment.filter_json || {});
  return (
    <Button variant="link" className="p-0 h-auto font-semibold" onClick={onClick}>
      {isLoading ? '…' : (data ?? 0).toLocaleString()}
    </Button>
  );
}

function PinControls({ segment, onSave }: { segment: any; onSave: (pinned: boolean, icon: string) => void }) {
  const [pinned, setPinned] = useState(!!segment.pinned_to_dashboard);
  const [icon, setIcon] = useState<string>(segment.dashboard_icon || 'users');
  const dirty = pinned !== !!segment.pinned_to_dashboard || icon !== (segment.dashboard_icon || 'users');
  return (
    <div className="flex items-center gap-2">
      <Checkbox checked={pinned} onCheckedChange={(v) => setPinned(!!v)} />
      <IconPicker value={icon} onChange={setIcon} />
      <Button size="sm" variant={dirty ? 'default' : 'ghost'} disabled={!dirty} onClick={() => onSave(pinned, icon)}>
        <Save className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}

export default function PatientSegments() {
  const { clinicId } = useClinicAdminAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const [counting, setCounting] = useState(false);
  const [drawer, setDrawer] = useState<any | null>(null);
  const [form, setForm] = useState<{ name: string; description: string; filter: SegmentFilter }>({
    name: '', description: '', filter: {},
  });

  // Auto-seed default segments
  useEffect(() => {
    if (!clinicId) return;
    (supabase as any).rpc('seed_default_patient_segments', { p_clinic_id: clinicId })
      .then(() => qc.invalidateQueries({ queryKey: ['patient-segments'] }));
  }, [clinicId, qc]);

  const fetchCount = async () => {
    if (!clinicId) return;
    setCounting(true);
    try {
      setCount(await fetchSegmentCount(clinicId, form.filter));
    } catch (e: any) {
      toast.error(e.message || 'Failed to count');
    } finally {
      setCounting(false);
    }
  };

  const { data: segments = [], isLoading } = useQuery({
    queryKey: ['patient-segments', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('patient_segments').select('*').eq('clinic_id', clinicId!)
        .order('is_system', { ascending: false })
        .order('name', { ascending: true });
      if (error) throw error;
      return data || [];
    },
  });

  // Resolve created_by / modified_by names
  const userIds = Array.from(new Set(
    segments.flatMap((s: any) => [s.created_by, s.modified_by]).filter(Boolean)
  ));
  const { data: userMap = {} } = useQuery({
    queryKey: ['segment-user-names', clinicId, userIds],
    enabled: !!clinicId && userIds.length > 0,
    queryFn: async () => {
      if (!clinicId) return {};
      const { data: people, error } = await supabase.from('profiles').select('id, full_name').in('id', userIds);
      if (error) throw error;
      const map: Record<string, string> = {};
      (people || []).forEach(p => { map[p.id] = p.full_name || 'Staff'; });
      return map;
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!form.name) throw new Error('Name required');
      const { error } = await supabase.from('patient_segments').insert({
        clinic_id: clinicId!,
        name: form.name,
        description: form.description || null,
        filter_json: form.filter as any,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Segment created');
      setOpen(false);
      setForm({ name: '', description: '', filter: {} });
      qc.invalidateQueries({ queryKey: ['patient-segments'] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('patient_segments').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Deleted'); qc.invalidateQueries({ queryKey: ['patient-segments'] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const duplicate = useMutation({
    mutationFn: async (s: any) => {
      const { error } = await supabase.from('patient_segments').insert({
        clinic_id: clinicId!,
        name: `${s.name} (copy)`,
        description: s.description,
        filter_json: s.filter_json,
      });
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Duplicated'); qc.invalidateQueries({ queryKey: ['patient-segments'] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const pin = useMutation({
    mutationFn: async ({ id, pinned, icon }: { id: string; pinned: boolean; icon: string }) => {
      const { error } = await supabase.from('patient_segments')
        .update({ pinned_to_dashboard: pinned, dashboard_icon: icon })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Saved'); qc.invalidateQueries({ queryKey: ['patient-segments'] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const renderFilter = (f: any) => {
    const parts: string[] = [];
    if (f?.gender) parts.push(f.gender);
    if (f?.has_membership) parts.push('member');
    if (f?.visited_within_days) parts.push(`visited ≤${f.visited_within_days}d`);
    if (f?.last_visit_before_days) parts.push(`inactive ≥${f.last_visit_before_days}d`);
    if (f?.avg_spend_min) parts.push(`avg ≥₹${f.avg_spend_min}`);
    if (f?.avg_spend_max) parts.push(`avg ≤₹${f.avg_spend_max}`);
    if (f?.visits_per_month_min) parts.push(`${f.visits_per_month_min}+/mo`);
    if (f?.has_birthday) parts.push('birthday');
    if (f?.has_anniversary) parts.push('anniversary');
    if (f?.visited_year) parts.push(`${f.visited_year}`);
    return parts.length ? parts.join(' · ') : 'all patients';
  };

  const labelFor = (id?: string | null, isSystem?: boolean) => {
    if (isSystem && !id) return 'Master Admin';
    if (!id) return '—';
    return userMap[id] || 'Staff';
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Users className="h-7 w-7 text-primary" />
          <div>
            <h1 className="sr-only">Patient Segments</h1>
            <p className="text-sm text-muted-foreground">Group customers by common traits for targeted marketing</p>
          </div>
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-2" />Add Segment</Button>
      </div>

      <Card>
        <CardHeader><CardTitle>Saved Segments</CardTitle></CardHeader>
        <CardContent>
          {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p>
          : segments.length === 0 ? <p className="text-sm text-muted-foreground py-8 text-center">No segments yet.</p>
          : (
            <Table>
              <TableHeader><TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Customer Count</TableHead>
                <TableHead>Filter</TableHead>
                <TableHead>Created By</TableHead>
                <TableHead>Modified By</TableHead>
                <TableHead>Pin To Dashboard</TableHead>
                <TableHead className="w-10"></TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {segments.map((s: any) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <SegmentIcon name={s.dashboard_icon} className="h-4 w-4 text-muted-foreground" />
                        {s.name}
                        {s.is_system && <Badge variant="secondary" className="text-[10px]">default</Badge>}
                      </div>
                      {s.description && <p className="text-xs text-muted-foreground mt-0.5">{s.description}</p>}
                    </TableCell>
                    <TableCell>
                      <CountCell clinicId={clinicId!} segment={s} onClick={() => setDrawer(s)} />
                    </TableCell>
                    <TableCell><Badge variant="outline">{renderFilter(s.filter_json)}</Badge></TableCell>
                    <TableCell className="text-sm text-muted-foreground">{labelFor(s.created_by, s.is_system)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{labelFor(s.modified_by)}</TableCell>
                    <TableCell>
                      <PinControls segment={s} onSave={(pinned, icon) => pin.mutate({ id: s.id, pinned, icon })} />
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button size="sm" variant="ghost"><MoreVertical className="h-4 w-4" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => duplicate.mutate(s)}>
                            <Copy className="h-4 w-4 mr-2" />Duplicate
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={s.is_system}
                            onClick={() => {
                              setForm({ name: s.name, description: s.description || '', filter: s.filter_json || {} });
                              setOpen(true);
                            }}
                          >
                            <Pencil className="h-4 w-4 mr-2" />Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={s.is_system}
                            className="text-destructive"
                            onClick={() => del.mutate(s.id)}
                          >
                            <Trash2 className="h-4 w-4 mr-2" />Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setCount(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>New Segment</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div><Label>Description</Label><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Gender</Label>
                <Select value={form.filter.gender || 'any'} onValueChange={(v) => setForm({ ...form, filter: { ...form.filter, gender: v === 'any' ? undefined : v as any } })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="any">Any</SelectItem>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Has Membership</Label>
                <Select value={form.filter.has_membership ? 'yes' : 'any'} onValueChange={(v) => setForm({ ...form, filter: { ...form.filter, has_membership: v === 'yes' ? true : undefined } })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="any">Any</SelectItem>
                    <SelectItem value="yes">Yes</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Age Min</Label><Input type="number" value={form.filter.age_min ?? ''} onChange={(e) => setForm({ ...form, filter: { ...form.filter, age_min: e.target.value ? Number(e.target.value) : undefined } })} /></div>
              <div><Label>Age Max</Label><Input type="number" value={form.filter.age_max ?? ''} onChange={(e) => setForm({ ...form, filter: { ...form.filter, age_max: e.target.value ? Number(e.target.value) : undefined } })} /></div>
              <div className="col-span-2"><Label>No visit in last (days)</Label><Input type="number" value={form.filter.last_visit_before_days ?? ''} onChange={(e) => setForm({ ...form, filter: { ...form.filter, last_visit_before_days: e.target.value ? Number(e.target.value) : undefined } })} /></div>
            </div>
          </div>
          <DialogFooter className="flex sm:justify-between sm:flex-row gap-2">
            <Button variant="secondary" onClick={fetchCount} disabled={counting}>
              <Hash className="h-4 w-4 mr-2" />
              {counting ? 'Counting…' : count != null ? `${count} customers match` : 'Customer Count'}
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={() => save.mutate()} disabled={save.isPending}>Save</Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {drawer && clinicId && (
        <CustomersDrawer
          open={!!drawer}
          onOpenChange={(v) => !v && setDrawer(null)}
          clinicId={clinicId}
          segmentName={drawer.name}
          filter={drawer.filter_json || {}}
        />
      )}
    </div>
  );
}
