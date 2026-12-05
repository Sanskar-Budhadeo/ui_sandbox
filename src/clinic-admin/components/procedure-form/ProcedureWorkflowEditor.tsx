import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Loader2, Plus, Save, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { supabase } from '@/integrations/supabase/client';
import { CHECKIN_STEP_LABELS, DEFAULT_CHECKIN_CONFIG, loadCheckInConfig, resolveCheckInConfig, type CheckInStepKey, type ProcedureCheckInConfig } from '@/lib/procedureCheckInConfig';
import { reorderProtocol, type ProtocolStep } from '@/lib/procedureProtocol';

export function ProcedureWorkflowEditor({ clinicId, procedureId }: { clinicId: string; procedureId: string }) {
  const queryClient = useQueryClient();
  const [cfg, setCfg] = useState(DEFAULT_CHECKIN_CONFIG);
  const [inherit, setInherit] = useState(true);
  const [protocol, setProtocol] = useState<ProtocolStep[]>([]);
  const [legacy, setLegacy] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError('');
    Promise.all([loadCheckInConfig(clinicId), supabase.from('clinic_procedures').select('checkin_steps_override, protocol_steps').eq('clinic_id', clinicId).eq('id', procedureId).single()])
      .then(([base, result]) => {
        if (result.error) throw result.error;
        if (cancelled) return;
        setInherit(result.data.checkin_steps_override === null);
        setCfg(resolveCheckInConfig(base, result.data.checkin_steps_override as unknown as ProcedureCheckInConfig | null));
        setLegacy(result.data.protocol_steps === null);
        setProtocol((result.data.protocol_steps as unknown as ProtocolStep[] | null) ?? []);
      }).catch(e => { if (!cancelled) setError(e.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [clinicId, procedureId, reload]);
  const update = (id: string, patch: Partial<ProtocolStep>) => setProtocol(items => items.map(item => item.id === id ? { ...item, ...patch } : item));
  const save = async () => {
    if (!legacy && protocol.some(item => !item.label.trim())) { toast.error('Give every protocol step a title'); return; }
    setSaving(true);
    try {
      const { error } = await supabase.from('clinic_procedures').update({
        checkin_steps_override: inherit ? null : JSON.parse(JSON.stringify(cfg)),
        protocol_steps: legacy ? null : JSON.parse(JSON.stringify(protocol.map((item, order) => ({ ...item, label: item.label.trim(), order })))),
      }).eq('clinic_id', clinicId).eq('id', procedureId).select('id').single();
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ['clinic-admin-procedures'] });
      toast.success('Workflow and protocol steps saved');
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Could not save workflow'); }
    finally { setSaving(false); }
  };
  if (loading) return <Loader2 className="h-5 w-5 animate-spin" />;
  if (error) return <div role="alert" className="text-destructive">{error}<Button type="button" variant="outline" onClick={() => setReload(v => v + 1)}>Retry</Button></div>;
  return <div className="space-y-6">
    <label className="flex items-center justify-between gap-3 text-sm font-medium">Use clinic check-in defaults<Switch checked={inherit} onCheckedChange={setInherit} /></label>
    <div className="grid gap-3 sm:grid-cols-2">
      {(Object.keys(CHECKIN_STEP_LABELS) as CheckInStepKey[]).map(key => <label key={key} className="flex items-center justify-between gap-3 border-b border-border py-2 text-sm">
        {CHECKIN_STEP_LABELS[key].label}<Switch disabled={inherit} checked={cfg.steps[key]} onCheckedChange={value => setCfg(c => ({ ...c, steps: { ...c.steps, [key]: value } }))} />
      </label>)}
    </div>
    <label className="flex items-center justify-between gap-3 text-sm">Vitals optional<Switch disabled={inherit || !cfg.steps.vitals} checked={!!cfg.vitals_optional} onCheckedChange={value => setCfg(c => ({ ...c, vitals_optional: value }))} /></label>
    <label className="flex items-center justify-between gap-3 text-sm">Require signed consent<Switch disabled={inherit || !cfg.steps.consent} checked={cfg.block_without_consent} onCheckedChange={value => setCfg(c => ({ ...c, block_without_consent: value }))} /></label>
    <div className="border-t border-border pt-4 space-y-4">
      <h3 className="font-semibold">Clinical protocol checklist</h3>
      <label className="flex items-center justify-between gap-3 text-sm">Use existing doctor checklist<Switch checked={legacy} onCheckedChange={setLegacy} /></label>
      {!legacy && <>
        {protocol.map((item, index) => <div key={item.id} className="border-b border-border pb-4 space-y-3">
          <div className="flex items-center gap-2"><span className="text-sm text-muted-foreground">{index + 1}</span><Input aria-label={`Step ${index + 1} title`} value={item.label} onChange={e => update(item.id, { label: e.target.value })} /></div>
          <Textarea aria-label={`Step ${index + 1} description`} value={item.description ?? ''} onChange={e => update(item.id, { description: e.target.value })} />
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm">Enabled<Switch checked={item.is_active} onCheckedChange={value => update(item.id, { is_active: value })} /></label>
            <label className="flex items-center gap-2 text-sm">Required<Switch checked={item.required} onCheckedChange={value => update(item.id, { required: value })} /></label>
            <Button type="button" size="icon" variant="ghost" title="Move up" aria-label="Move up" disabled={index === 0} onClick={() => setProtocol(items => reorderProtocol(items, index, -1))}><ArrowUp className="h-4 w-4" /></Button>
            <Button type="button" size="icon" variant="ghost" title="Move down" aria-label="Move down" disabled={index === protocol.length - 1} onClick={() => setProtocol(items => reorderProtocol(items, index, 1))}><ArrowDown className="h-4 w-4" /></Button>
            <Button type="button" size="icon" variant="ghost" title="Delete step" aria-label="Delete step" onClick={() => setProtocol(items => items.filter(step => step.id !== item.id))}><Trash2 className="h-4 w-4" /></Button>
          </div>
        </div>)}
        <Button type="button" variant="outline" onClick={() => setProtocol(items => [...items, { id: crypto.randomUUID(), label: '', description: '', order: items.length, required: true, is_active: true }])}><Plus className="mr-2 h-4 w-4" />Add step</Button>
      </>}
    </div>
    <Button type="button" onClick={save} disabled={saving}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Save workflow & protocol</Button>
  </div>;
}