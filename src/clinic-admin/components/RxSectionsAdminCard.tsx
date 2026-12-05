import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Settings2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RxSectionSettingsDialog } from '@/doctor/components/RxSectionSettingsDialog';
import { normalizeRxLayout, type RxSection } from '@/lib/prescriptions/rxSectionLayout';
import { loadClinicDoctors } from '@/lib/clinicDoctors';

const ALL = 'all';

/** Clinic admin control of prescription sections (clinic-wide or per doctor). */
export function RxSectionsAdminCard({ clinicId }: { clinicId?: string | null }) {
  const [doctors, setDoctors] = useState<{ id: string; name: string }[]>([]);
  const [scope, setScope] = useState<string>(ALL);
  const [layout, setLayout] = useState<RxSection[]>(normalizeRxLayout(null));
  const [allowOverride, setAllowOverride] = useState(true);
  const [workspaceMode, setWorkspaceMode] = useState<'single' | 'steps'>('steps');
  const [grouping, setGrouping] = useState(false);
  const [rowId, setRowId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!clinicId) return;
    loadClinicDoctors(clinicId).then((list: any[]) =>
      setDoctors((list || []).filter((d) => d.user_id).map((d) => ({ id: d.user_id, name: d.full_name || d.name || 'Doctor' }))),
    ).catch(() => setDoctors([]));
  }, [clinicId]);

  useEffect(() => {
    if (!clinicId) return;
    let q = (supabase as any).from('clinic_rx_section_layouts').select('id, layout, allow_doctor_override, workspace_mode, group_by_category').eq('clinic_id', clinicId);
    q = scope === ALL ? q.is('doctor_user_id', null) : q.eq('doctor_user_id', scope);
    q.maybeSingle().then(({ data }: any) => {
      setRowId(data?.id ?? null);
      setLayout(normalizeRxLayout(data?.layout));
      setAllowOverride(data?.allow_doctor_override ?? true);
      setWorkspaceMode(data?.workspace_mode === 'single' ? 'single' : 'steps');
      setGrouping(!!data?.group_by_category);
    });
  }, [clinicId, scope]);

  const persist = async (nextLayout: RxSection[], nextAllow: boolean, extra: { workspace_mode?: 'single' | 'steps'; group_by_category?: boolean } = {}) => {
    if (!clinicId) return new Error('No clinic');
    const { data: u } = await supabase.auth.getUser();
    const payload = { layout: normalizeRxLayout(nextLayout), allow_doctor_override: nextAllow, workspace_mode: extra.workspace_mode ?? workspaceMode, group_by_category: extra.group_by_category ?? grouping, updated_by: u.user?.id };
    const res = rowId
      ? await (supabase as any).from('clinic_rx_section_layouts').update(payload).eq('id', rowId).select('id').single()
      : await (supabase as any).from('clinic_rx_section_layouts')
          .insert({ ...payload, clinic_id: clinicId, doctor_user_id: scope === ALL ? null : scope }).select('id').single();
    if (res.error) { toast.error('Could not save sections'); return res.error; }
    setRowId(res.data.id); setLayout(payload.layout); setAllowOverride(nextAllow); setWorkspaceMode(payload.workspace_mode); setGrouping(payload.group_by_category);
    toast.success('Prescription sections saved');
    return null;
  };

  const shown = layout.filter((s) => s.enabled).map((s) => s.title.split(' (')[0]);

  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Settings2 className="h-5 w-5 text-primary" />Prescription Sections</CardTitle>
        <CardDescription>Choose which sections appear on prescriptions and in what order. Applies to manual and AI Scribe prescriptions.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Apply to</Label>
            <Select value={scope} onValueChange={setScope}>
              <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All doctors (clinic default)</SelectItem>
                {doctors.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center justify-between rounded-md border border-border px-3">
            <Label htmlFor="rx-allow-override">Let doctors change their own sections</Label>
            <Switch id="rx-allow-override" checked={allowOverride} onCheckedChange={(v) => void persist(layout, v)} />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Prescription screen</Label>
            <Select value={workspaceMode} onValueChange={(v) => void persist(layout, allowOverride, { workspace_mode: v as 'single' | 'steps' })}>
              <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="steps">Step by step (choose, then edit)</SelectItem>
                <SelectItem value="single">Single page (everything on one screen)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center justify-between rounded-md border border-border px-3">
            <Label htmlFor="rx-group-category">Group medicines by category</Label>
            <Switch id="rx-group-category" checked={grouping} onCheckedChange={(v) => void persist(layout, allowOverride, { group_by_category: v })} />
          </div>
        </div>
        <p className="text-sm text-muted-foreground">Showing: {shown.join(' · ')}</p>
        <Button onClick={() => setOpen(true)}>Edit sections</Button>
        <RxSectionSettingsDialog open={open} onOpenChange={setOpen} layout={layout} onSave={(n) => persist(n, allowOverride)} />
      </CardContent>
    </Card>
  );
}
