import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Loader2, RotateCcw, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAppointmentStatuses } from '@/hooks/useAppointmentStatuses';
import { useClinicSettingsPermission } from '@/clinic-admin/hooks/useClinicSettingsPermission';
import { supabase } from '@/integrations/supabase/client';
import { logClinicSettingsChange } from '@/lib/audit/clinicSettingsAudit';
import { CalendarStatus, HEX_PALETTES, STATUS_PALETTES, StatusOverrides, hexToStatusClass, statusClassToHex, toStoredColor } from '@/lib/appointmentStatusSettings';
import { cn } from '@/lib/utils';

export function CalendarStatusSettingsCard({ clinicId }: { clinicId: string }) {
  const { allStatuses, isLoading, error } = useAppointmentStatuses(clinicId);
  const { canEdit, loading: permissionLoading, reason } = useClinicSettingsPermission(clinicId);
  const qc = useQueryClient();
  const [draft, setDraft] = useState<CalendarStatus[]>([]);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const signature = JSON.stringify(allStatuses);
  useEffect(() => { if (!dirty) setDraft(JSON.parse(signature)); }, [signature, dirty]);
  const update = (code: string, patch: Partial<CalendarStatus>) => {
    setDirty(true);
    setDraft(rows => rows.map(s => s.status_code === code ? { ...s, ...patch } : s));
  };
  const move = (index: number, delta: number) => {
    const rows = [...draft];
    const target = index + delta;
    if (target < 0 || target >= rows.length) return;
    [rows[index], rows[target]] = [rows[target], rows[index]];
    setDraft(rows.map((s, i) => ({ ...s, display_order: i })));
    setDirty(true);
  };
  const save = async (reset = false) => {
    if (!canEdit || saving) return;
    if (!reset && draft.some(s => !s.status_name.trim())) { toast.error('Every status needs a label.'); return; }
    setSaving(true);
    try {
      const { data, error: loadError } = await supabase.from('clinics').select('settings').eq('id', clinicId).single();
      if (loadError) throw loadError;
      const before = data.settings && typeof data.settings === 'object' && !Array.isArray(data.settings) ? data.settings : {};
      const overrides: StatusOverrides = {};
      if (!reset) draft.forEach((s, i) => { overrides[s.status_code] = {
        status_name: s.status_name.trim(), color_bg: toStoredColor(s.color_bg) ?? undefined, color_text: toStoredColor(s.color_text),
        color_border: toStoredColor(s.color_border), is_active: s.is_active, display_order: i,
      }; });
      const { error: saveError } = await supabase.from('clinics').update({
        settings: { ...before, appointment_status_colors: overrides },
      }).eq('id', clinicId);
      if (saveError) throw saveError;
      await logClinicSettingsChange({ clinicId, area: 'clinic_settings', action: 'updated', targetTable: 'clinics', targetId: clinicId,
        summary: 'Calendar status appearance', before, after: { appointment_status_colors: overrides } });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['calendar-status-settings', clinicId] }),
        qc.invalidateQueries({ queryKey: ['clinic-bootstrap'] }),
      ]);
      setDirty(false);
      toast.success(reset ? 'Platform defaults restored.' : 'Calendar statuses saved.');
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Could not save calendar statuses.'); }
    finally { setSaving(false); }
  };
  if (isLoading || permissionLoading) return <Loader2 className="h-5 w-5 animate-spin" />;
  if (error) return <div role="alert" className="text-destructive">Could not load statuses. <Button variant="outline" onClick={() => qc.invalidateQueries({ queryKey: ['calendar-status-settings', clinicId] })}>Retry</Button></div>;
  const disabled = saving || !canEdit;
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">Calendar & appointment statuses</h2>
    </div>
    {!canEdit && <p role="alert" className="text-sm text-muted-foreground">{reason}</p>}
    <div className="overflow-x-auto">
      <table className="w-full min-w-[980px] text-sm">
        <thead className="border-b text-left text-muted-foreground"><tr>{['Status', 'Label', 'Theme', 'Background', 'Text', 'Border', 'Show', 'Order', 'Preview'].map(label => <th key={label} className="p-2 font-medium">{label}</th>)}</tr></thead>
        <tbody>{draft.map((s, index) => <tr key={s.status_code} className="border-b">
          <td className="p-2 text-xs text-muted-foreground">{s.status_code}</td>
          <td className="p-2"><Input aria-label={`${s.status_code} label`} className="min-w-[130px]" disabled={disabled} value={s.status_name} onChange={e => update(s.status_code, { status_name: e.target.value })} /></td>
          <td className="p-2"><Select disabled={disabled} value="" onValueChange={name => {
            const t = STATUS_PALETTES.find(p => p.name === name);
            if (t) { update(s.status_code, { color_bg: t.bg, color_text: t.text, color_border: t.border }); return; }
            const h = HEX_PALETTES.find(p => p.name === name);
            if (h) update(s.status_code, { color_bg: hexToStatusClass('bg', h.bg), color_text: hexToStatusClass('text', h.text), color_border: hexToStatusClass('border', h.border) });
          }}>
            <SelectTrigger aria-label={`${s.status_code} theme`} className="w-[120px]"><SelectValue placeholder="Pick theme" /></SelectTrigger>
            <SelectContent className="max-h-80">
              {STATUS_PALETTES.map(p => <SelectItem key={p.name} value={p.name}><span className="flex items-center gap-2"><span className={cn('h-3 w-3 rounded-sm border-2', p.bg, p.border)} />{p.name} (brand)</span></SelectItem>)}
              {HEX_PALETTES.map(p => <SelectItem key={p.name} value={p.name}><span className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm border-2" style={{ backgroundColor: p.bg, borderColor: p.border }} />{p.name}</span></SelectItem>)}
            </SelectContent>
          </Select></td>
          {(['bg', 'text', 'border'] as const).map(part => {
            const field = part === 'bg' ? 'color_bg' : part === 'text' ? 'color_text' : 'color_border';
            const hex = statusClassToHex(s[field]) ?? '#ffffff';
            return <td key={part} className="p-2"><div className="flex items-center gap-1">
              <input type="color" aria-label={`${s.status_code} ${part} colour`} disabled={disabled} value={hex}
                className="h-8 w-8 cursor-pointer rounded border border-border bg-transparent p-0.5"
                onChange={e => update(s.status_code, { [field]: hexToStatusClass(part, e.target.value) })} />
              <Input aria-label={`${s.status_code} ${part} hex`} disabled={disabled} className="h-8 w-[88px] font-mono text-xs" placeholder="#hex"
                key={s[field] ?? ''} defaultValue={statusClassToHex(s[field]) ?? ''}
                onBlur={e => { const c = hexToStatusClass(part, e.target.value); if (c) update(s.status_code, { [field]: c }); else if (e.target.value) toast.error('Use a hex colour like #1a73e8'); }} />
            </div></td>;
          })}
          <td className="p-2"><Switch aria-label={`Show ${s.status_code} in legend`} disabled={disabled} checked={s.is_active} onCheckedChange={is_active => update(s.status_code, { is_active })} /></td>
          <td className="p-2"><div className="flex"><Button title="Move up" aria-label={`Move ${s.status_code} up`} size="icon" variant="ghost" disabled={disabled || index === 0} onClick={() => move(index, -1)}><ArrowUp className="h-4 w-4" /></Button><Button title="Move down" aria-label={`Move ${s.status_code} down`} size="icon" variant="ghost" disabled={disabled || index === draft.length - 1} onClick={() => move(index, 1)}><ArrowDown className="h-4 w-4" /></Button></div></td>
          <td className="p-2"><div className={cn('w-40 rounded-md border-l-4 p-2', s.color_bg, s.color_text, s.color_border)}><div className="text-xs font-semibold break-words">{s.status_name}</div><div className="text-xs opacity-75">10:00 · 30 min</div></div></td>
        </tr>)}</tbody>
      </table>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-[#FEFEFD] px-5 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
      <p className="text-xs text-stone-600">
        {dirty ? 'Unsaved calendar status changes.' : 'Calendar status colors and order are synced.'}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={disabled} className="border-stone-200 bg-white" onClick={() => { if (window.confirm('Restore platform status labels and colours?')) void save(true); }}><RotateCcw className="mr-2 h-4 w-4" />Restore defaults</Button>
        <Button disabled={disabled || !dirty} className="bg-slate-900 hover:bg-slate-800 text-white" onClick={() => save()}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Save statuses</Button>
      </div>
    </div>
  </section>;
}