import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Plus, Sparkles, Trash2, Save } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { careStepLabel, sortCareSteps, type CarePhase } from '@/lib/careMessages';

type Step = { id?: string; phase: CarePhase; offset_days: number; message: string; source: 'manual' | 'ai'; is_active: boolean };
const db = supabase as any;

export function ProcedureCareMessages({ clinicId, procedureId, procedureName }: { clinicId: string; procedureId: string; procedureName: string }) {
  const qc = useQueryClient();
  const [steps, setSteps] = useState<Step[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [aiBusy, setAiBusy] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['procedure-care-messages', clinicId, procedureId],
    queryFn: async () => {
      const [s, set, d] = await Promise.all([
        db.from('procedure_care_messages').select('id,phase,offset_days,message,source,is_active').eq('clinic_id', clinicId).eq('procedure_id', procedureId),
        db.from('clinic_care_settings').select('pre_care_enabled,post_care_enabled,ai_care_fallback,care_send_hour').eq('clinic_id', clinicId).maybeSingle(),
        db.from('care_message_deliveries').select('id,phase,offset_days,due_at,status,error_message').eq('clinic_id', clinicId).eq('procedure_id', procedureId).order('due_at', { ascending: false }).limit(20),
      ]);
      if (s.error) throw s.error;
      return { steps: (s.data ?? []) as Step[], settings: set.data, deliveries: d.data ?? [] };
    },
  });
  useEffect(() => { if (data) { setSteps(sortCareSteps(data.steps)); setRemoved([]); } }, [data]);

  const settings = { pre_care_enabled: true, post_care_enabled: true, ai_care_fallback: true, care_send_hour: 10, ...(data?.settings ?? {}) };
  const saveSetting = async (patch: Record<string, unknown>) => {
    const { error } = await db.from('clinic_care_settings').upsert({ clinic_id: clinicId, ...patch }, { onConflict: 'clinic_id' });
    if (error) toast.error(error.message); else qc.invalidateQueries({ queryKey: ['procedure-care-messages', clinicId] });
  };

  const update = (i: number, patch: Partial<Step>) => setSteps((p) => p.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const add = (phase: CarePhase) => setSteps((p) => [...p, { phase, offset_days: phase === 'pre' ? 1 : (p.filter((s) => s.phase === 'post').length ? Math.max(...p.filter((s) => s.phase === 'post').map((s) => s.offset_days)) + 1 : 1), message: '', source: 'manual', is_active: true }]);
  const remove = (i: number) => setSteps((p) => { const s = p[i]; if (s.id) setRemoved((r) => [...r, s.id!]); return p.filter((_, j) => j !== i); });

  const generate = async (targets: { phase: CarePhase; offset_days: number }[], key: string) => {
    setAiBusy(key);
    try {
      const { data: res, error } = await supabase.functions.invoke('generate-care-messages', { body: { clinic_id: clinicId, procedure_id: procedureId, steps: targets } });
      if (error) throw error;
      const out = (res?.steps ?? []) as { phase: CarePhase; offset_days: number; message: string }[];
      if (!out.length) throw new Error('AI returned no messages');
      setSteps((p) => {
        const next = [...p];
        for (const o of out) {
          const i = next.findIndex((s) => s.phase === o.phase && s.offset_days === o.offset_days);
          if (i >= 0) next[i] = { ...next[i], message: o.message, source: 'ai' };
          else next.push({ ...o, source: 'ai', is_active: true });
        }
        return sortCareSteps(next);
      });
      toast.success('AI messages ready — review and press Save');
    } catch (e: any) { toast.error(e?.message || 'AI could not write messages'); }
    finally { setAiBusy(null); }
  };

  const save = async () => {
    const bad = steps.find((s) => !s.message.trim());
    if (bad) return toast.error(`Write a message for ${careStepLabel(bad.phase, bad.offset_days)}`);
    setSaving(true);
    try {
      if (removed.length) { const { error } = await db.from('procedure_care_messages').delete().in('id', removed).eq('clinic_id', clinicId); if (error) throw error; }
      for (const [i, s] of sortCareSteps(steps).entries()) {
        const row = { clinic_id: clinicId, procedure_id: procedureId, phase: s.phase, offset_days: s.offset_days, message: s.message.trim(), source: s.source, is_active: s.is_active, sort_order: i };
        const { error } = s.id ? await db.from('procedure_care_messages').update(row).eq('id', s.id).eq('clinic_id', clinicId) : await db.from('procedure_care_messages').insert(row);
        if (error) throw error;
      }
      toast.success('Care messages saved');
      qc.invalidateQueries({ queryKey: ['procedure-care-messages', clinicId, procedureId] });
    } catch (e: any) { toast.error(e?.message || 'Save failed'); }
    finally { setSaving(false); }
  };

  if (isLoading) return <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />;

  const section = (phase: CarePhase) => {
    const list = steps.map((s, i) => ({ s, i })).filter(({ s }) => s.phase === phase);
    return (
      <Card className="card-minimal">
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
          <CardTitle className="text-heading-sm">{phase === 'pre' ? 'Before the visit (pre-care)' : 'After the procedure (post-care)'}</CardTitle>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={!!aiBusy} onClick={() => generate(list.length ? list.map(({ s }) => ({ phase, offset_days: s.offset_days })) : (phase === 'pre' ? [{ phase, offset_days: 1 }] : [1, 3, 7].map((d) => ({ phase, offset_days: d }))), phase)}>
              {aiBusy === phase ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Sparkles className="h-3.5 w-3.5 mr-1" />} Generate with AI
            </Button>
            <Button size="sm" variant="outline" onClick={() => add(phase)}><Plus className="h-3.5 w-3.5 mr-1" /> Add day</Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {!list.length && <p className="text-body-sm text-muted-foreground">No messages yet. {settings.ai_care_fallback ? 'AI will write and send a default message automatically.' : 'Nothing will be sent.'}</p>}
          {list.map(({ s, i }) => (
            <div key={s.id ?? `new-${i}`} className="rounded-lg border border-border p-3 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Label className="text-body-xs">{phase === 'pre' ? 'Days before' : 'Day after'}</Label>
                <Input type="number" min={0} max={365} className="h-9 w-20" value={s.offset_days} onChange={(e) => update(i, { offset_days: Math.max(0, Math.min(365, Number(e.target.value) || 0)) })} />
                <Badge variant="secondary">{careStepLabel(phase, s.offset_days)}</Badge>
                {s.source === 'ai' && <Badge variant="outline">AI written</Badge>}
                <div className="ml-auto flex items-center gap-2">
                  <Switch checked={s.is_active} onCheckedChange={(v) => update(i, { is_active: v })} />
                  <Button size="icon" variant="ghost" disabled={!!aiBusy} onClick={() => generate([{ phase, offset_days: s.offset_days }], `${phase}-${i}`)} aria-label="Write with AI">
                    {aiBusy === `${phase}-${i}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => remove(i)} aria-label="Remove"><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>
              <Textarea rows={3} value={s.message} placeholder="Hello {patient_name}, ..." onChange={(e) => update(i, { message: e.target.value, source: 'manual' })} />
            </div>
          ))}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-4">
      <p className="text-body-xs text-muted-foreground">These messages go out on the clinic's WhatsApp number for {procedureName}. Use {'{patient_name}'}, {'{clinic_name}'}, {'{procedure}'} in messages. On/off switches, AI fallback and send time are in Settings → Communication → Care.</p>
      {section('pre')}
      {section('post')}
      <div className="flex justify-end"><Button onClick={save} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Save className="h-4 w-4 mr-1" />} Save care messages</Button></div>
      {!!data?.deliveries.length && (
        <Card className="card-minimal">
          <CardHeader><CardTitle className="text-heading-sm">Recent sends</CardTitle></CardHeader>
          <CardContent className="space-y-1">
            {data.deliveries.map((d: any) => (
              <div key={d.id} className="flex flex-wrap items-center gap-2 text-body-xs">
                <Badge variant={d.status === 'accepted' ? 'secondary' : d.status === 'scheduled' ? 'outline' : 'destructive'}>{d.status === 'accepted' ? 'sent' : d.status}</Badge>
                <span>{careStepLabel(d.phase, d.offset_days)}</span>
                <span className="text-muted-foreground">{new Date(d.due_at).toLocaleString('en-IN')}</span>
                {d.error_message && <span className="text-muted-foreground">· {d.error_message}</span>}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
