import { invokeWhatsApp } from '@/lib/invokeWhatsApp';
import { PatientBotPreferences } from '@/components/marketing/PatientBotPreferences';
import { useAuth } from '@/contexts/AuthContext';
import { useCallback, useEffect, useState } from 'react';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { Bot, Loader2, Plus, RefreshCw, Sparkles, Trash2, Wifi, WifiOff } from 'lucide-react';
import { toast } from 'sonner';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ClinicBotInbox } from '@/components/marketing/ClinicBotInbox';
import { ClinicWhatsAppBotPanel } from '@/components/marketing/ClinicWhatsAppBotPanel';
import { BotPersonaPanel } from '@/components/marketing/bot-persona/BotPersonaPanel';
import { ReceptionistSettingsPanel } from '../components/receptionist/ReceptionistSettingsPanel';

type Q = { q: string; type: 'text' | 'single' | 'multi' | 'yes_no'; options: string[]; required: boolean };
type Step = { day: number; message: string };
type Questionnaire = { id: string; procedure_id: string | null; treatment_key: string; title: string; questions: Q[]; is_active: boolean; source: 'manual' | 'ai' };
type Sequence = { id: string; treatment_key: string; title: string; steps: Step[]; is_active: boolean };
type Lead = { id: string; phone: string; patient_name: string | null; treatment_key: string; inquiry: string | null; answers: Record<string, string>; stage: string; followup_day: number; next_followup_at: string | null; followup_history: { day: number; at: string; status: string }[]; opted_out: boolean; updated_at: string };
type HubData = { questionnaires: Questionnaire[]; sequences: Sequence[]; leads: Lead[]; procedures: { id: string; procedure_name: string }[]; bot: { enabled: boolean; bot_enabled: boolean; credits: number; followups_enabled: boolean } | null; green: { connected: boolean; state: string; instance_id?: string; phone?: string | null; mapped_to_bot?: boolean }; conversation_counts: Record<string, number> };

const toKey = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 60);
const STAGES = ['interested', 'questionnaire_completed', 'pending', 'converted', 'lost'];

async function call(body: Record<string, unknown>) {
  const { data, error } = await invokeWhatsApp('clinic-whatsapp-hub', { body });
  if (error) {
    let m = error.message;
    if (error instanceof FunctionsHttpError) { const raw = await error.context.text(); try { m = JSON.parse(raw).error || raw; } catch { m = raw; } }
    throw new Error(m);
  }
  return data;
}

export default function WhatsAppAIChatbotHub() {
  const { session, loading: authLoading } = useAuth();
  const { clinicId } = useClinicAdminAuth();
  const [data, setData] = useState<HubData | null>(null);
  const [loading, setLoading] = useState(false);
  const [editQ, setEditQ] = useState<Partial<Questionnaire> | null>(null);
  const [editS, setEditS] = useState<Partial<Sequence> | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!clinicId || authLoading || !session?.access_token) return;
    setLoading(true);
    try { setData(await call({ action: 'load', clinic_id: clinicId })); } catch (e) { toast.error((e as Error).message); } finally { setLoading(false); }
  }, [clinicId,authLoading,session?.access_token]);
  useEffect(() => { setData(null); load(); }, [load]);

  const generate = async (kind: 'questionnaire' | 'sequence', treatment: string) => {
    if (!treatment.trim()) return toast.error('Enter the treatment name first');
    setBusy(true);
    try {
      const r = await call({ action: 'generate', clinic_id: clinicId, kind, treatment });
      if (kind === 'questionnaire') setEditQ((q) => ({ ...q, questions: r.questions, source: 'ai' }));
      else setEditS((s) => ({ ...s, steps: r.steps }));
      toast.success('Draft generated — review before saving');
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const saveQ = async () => {
    if (!editQ?.title || !editQ.questions?.length) return toast.error('Title and at least one question required');
    setBusy(true);
    try {
      await call({ action: 'save_questionnaire', clinic_id: clinicId, id: editQ.id ?? null, procedure_id: editQ.procedure_id ?? null, treatment_key: editQ.treatment_key || toKey(editQ.title), title: editQ.title, questions: editQ.questions.filter((q) => q.q.trim()), is_active: editQ.is_active ?? true, source: editQ.source ?? 'manual' });
      setEditQ(null); toast.success('Questionnaire saved'); load();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const saveS = async () => {
    if (!editS?.title || !editS.steps?.length) return toast.error('Title and at least one day required');
    setBusy(true);
    try {
      await call({ action: 'save_sequence', clinic_id: clinicId, id: editS.id ?? null, treatment_key: editS.treatment_key || toKey(editS.title), title: editS.title, steps: editS.steps.filter((s) => s.message.trim()), is_active: editS.is_active ?? true });
      setEditS(null); toast.success('Follow-up sequence saved'); load();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const remove = async (kind: 'questionnaire' | 'sequence', id: string) => {
    if (!confirm('Delete this ' + kind + '?')) return;
    try { await call({ action: 'delete', clinic_id: clinicId, kind, id }); load(); } catch (e) { toast.error((e as Error).message); }
  };
  const setStage = async (lead: Lead, stage: string) => {
    try { await call({ action: 'lead_stage', clinic_id: clinicId, id: lead.id, stage }); load(); } catch (e) { toast.error((e as Error).message); }
  };

  if (!clinicId) return <div className="p-6 text-muted-foreground">Select a clinic first.</div>;
  const counts = (k: string) => data?.leads.filter((l) => l.stage === k).length ?? 0;

  return (
    <div className="space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2"><Bot className="h-6 w-6 text-primary" /><h1 className="text-xl font-semibold">WhatsApp AI Chatbot</h1></div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>{loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Refresh</Button>
      </div>
      <Tabs defaultValue="overview">
        <TabsList className="flex h-auto flex-wrap justify-start">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="inbox">Conversations</TabsTrigger>
          <TabsTrigger value="patients">Patient bot preferences</TabsTrigger>
          <TabsTrigger value="leads">Leads</TabsTrigger>
          <TabsTrigger value="questionnaires">Questionnaires</TabsTrigger>
          <TabsTrigger value="followups">7-day follow-ups</TabsTrigger>
          <TabsTrigger value="persona">Persona & knowledge</TabsTrigger>
          <TabsTrigger value="receptionist">Virtual receptionist</TabsTrigger>
          <TabsTrigger value="settings">Settings & welcome</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="grid gap-3 md:grid-cols-3">
          <Card><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm">{data?.green.connected ? <Wifi className="h-4 w-4 text-primary" /> : <WifiOff className="h-4 w-4 text-destructive" />} Green API WhatsApp</CardTitle></CardHeader>
            <CardContent className="space-y-1 text-sm">
              <div>Status: <Badge variant={data?.green.connected ? 'default' : 'destructive'}>{data?.green.state ?? '—'}</Badge></div>
              <div className="text-muted-foreground">Instance: {data?.green.instance_id ?? 'Not connected'}{data?.green.phone ? ` · ${data.green.phone}` : ''}</div>
              {data?.green.instance_id && !data.green.mapped_to_bot && <div className="text-destructive">This number is not yet linked to the chatbot (Super Admin step).</div>}
              {!data?.green.instance_id && <div className="text-muted-foreground">Next step: scan the QR in Settings → Communications → WhatsApp, then ask Super Admin to enable the add-on.</div>}
              {data?.green.instance_id && !data.green.connected && <div className="text-destructive">Phone is disconnected — rescan the QR in Settings → Communications → WhatsApp.</div>}
            </CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Chatbot</CardTitle></CardHeader>
            <CardContent className="space-y-1 text-sm">
              <div>Add-on: <Badge variant={data?.bot?.enabled ? 'default' : 'secondary'}>{data?.bot?.enabled ? 'Enabled' : 'Not enabled'}</Badge></div>
              <div>Automatic replies: <Badge variant={data?.bot?.bot_enabled ? 'default' : 'secondary'}>{data?.bot?.bot_enabled ? 'On' : 'Off'}</Badge></div>
              <div>Follow-ups: <Badge variant={data?.bot?.followups_enabled ? 'default' : 'secondary'}>{data?.bot?.followups_enabled ? 'On' : 'Off'}</Badge></div>
              <div className="text-muted-foreground">Credits left: {data?.bot?.credits ?? 0}</div>
            </CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Activity</CardTitle></CardHeader>
            <CardContent className="space-y-1 text-sm">
              <div>Conversations: {Object.values(data?.conversation_counts ?? {}).reduce((a, b) => a + b, 0)} (with staff: {data?.conversation_counts?.human ?? 0})</div>
              <div>Leads: {data?.leads.length ?? 0} · Interested {counts('interested')} · Pending {counts('pending')} · Converted {counts('converted')}</div>
              <div className="text-muted-foreground">Questionnaires: {data?.questionnaires.length ?? 0} · Sequences: {data?.sequences.length ?? 0}</div>
            </CardContent></Card>
        </TabsContent>

        <TabsContent value="inbox" className="mt-2 focus-visible:outline-none focus-visible:ring-0">
          <ClinicBotInbox clinicId={clinicId} />
        </TabsContent>
        <TabsContent value="patients"><PatientBotPreferences clinicId={clinicId} /></TabsContent>

        <TabsContent value="leads">
          <Card><CardContent className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead className="bg-muted text-left"><tr><th className="p-2">Patient</th><th className="p-2">Treatment</th><th className="p-2">Answers</th><th className="p-2">Follow-ups</th><th className="p-2">Stage</th></tr></thead>
              <tbody>
                {(data?.leads ?? []).map((l) => (
                  <tr key={l.id} className="border-t align-top">
                    <td className="p-2"><div className="font-medium">{l.patient_name ?? 'Unregistered'}</div><div className="text-muted-foreground">{l.phone}</div></td>
                    <td className="p-2">{l.treatment_key.replace(/_/g, ' ')}{l.inquiry && <div className="text-xs text-muted-foreground">{l.inquiry}</div>}</td>
                    <td className="p-2 text-xs">{Object.entries(l.answers ?? {}).map(([k, v]) => <div key={k}><span className="text-muted-foreground">{k}:</span> {v}</div>)}</td>
                    <td className="p-2 text-xs">Day {l.followup_day}/7{l.opted_out && ' · opted out'}{l.next_followup_at && <div className="text-muted-foreground">Next {new Date(l.next_followup_at).toLocaleString()}</div>}</td>
                    <td className="p-2"><Select value={l.stage} onValueChange={(v) => setStage(l, v)}><SelectTrigger className="h-8 w-44"><SelectValue /></SelectTrigger><SelectContent>{STAGES.map((s) => <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>)}</SelectContent></Select></td>
                  </tr>
                ))}
                {!data?.leads.length && <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">No WhatsApp inquiries yet.</td></tr>}
              </tbody>
            </table>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="questionnaires" className="space-y-3">
          <div className="flex items-center justify-between"><p className="text-sm text-muted-foreground">The bot asks these one question at a time when a patient shows interest in the treatment. Without one, it asks a few short general questions.</p>
            <Button size="sm" onClick={() => setEditQ({ title: '', questions: [], is_active: true, source: 'manual' })}><Plus className="h-4 w-4" /> New</Button></div>
          {(data?.questionnaires ?? []).map((q) => (
            <Card key={q.id}><CardContent className="flex items-center justify-between gap-2 p-3">
              <div><div className="font-medium">{q.title} {q.source === 'ai' && <Badge variant="secondary">AI</Badge>} {!q.is_active && <Badge variant="outline">Inactive</Badge>}</div><div className="text-xs text-muted-foreground">{q.questions.length} questions</div></div>
              <div className="flex gap-1"><Button size="sm" variant="outline" onClick={() => setEditQ(q)}>Edit</Button><Button size="icon" variant="ghost" aria-label="Delete" onClick={() => remove('questionnaire', q.id)}><Trash2 className="h-4 w-4" /></Button></div>
            </CardContent></Card>
          ))}
        </TabsContent>

        <TabsContent value="followups" className="space-y-3">
          <div className="flex items-center justify-between"><p className="text-sm text-muted-foreground">One message per day for 7 days after an inquiry, per treatment. Stops when the patient books, replies STOP or staff take over.</p>
            <Button size="sm" onClick={() => setEditS({ title: '', steps: [], is_active: true })}><Plus className="h-4 w-4" /> New</Button></div>
          {(data?.sequences ?? []).map((s) => (
            <Card key={s.id}><CardContent className="flex items-center justify-between gap-2 p-3">
              <div><div className="font-medium">{s.title} {!s.is_active && <Badge variant="outline">Inactive</Badge>}</div><div className="text-xs text-muted-foreground">{s.steps.length} messages</div></div>
              <div className="flex gap-1"><Button size="sm" variant="outline" onClick={() => setEditS(s)}>Edit</Button><Button size="icon" variant="ghost" aria-label="Delete" onClick={() => remove('sequence', s.id)}><Trash2 className="h-4 w-4" /></Button></div>
            </CardContent></Card>
          ))}
        </TabsContent>

        <TabsContent value="persona">{clinicId && <BotPersonaPanel clinicId={clinicId} />}</TabsContent>
        <TabsContent value="receptionist">{clinicId && <ReceptionistSettingsPanel clinicId={clinicId} />}</TabsContent>
        <TabsContent value="settings"><ClinicWhatsAppBotPanel clinicId={clinicId} clinicMode /></TabsContent>
      </Tabs>

      <Dialog open={!!editQ} onOpenChange={(o) => !o && setEditQ(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader><DialogTitle>Treatment questionnaire</DialogTitle></DialogHeader>
          {editQ && <div className="space-y-3">
            <div className="grid gap-2 md:grid-cols-2">
              <div><Label>Treatment name</Label><Input value={editQ.title ?? ''} onChange={(e) => setEditQ({ ...editQ, title: e.target.value })} placeholder="Laser Hair Reduction" /></div>
              <div><Label>Linked service (optional)</Label>
                <Select value={editQ.procedure_id ?? 'none'} onValueChange={(v) => { const p = data?.procedures.find((x) => x.id === v); setEditQ({ ...editQ, procedure_id: v === 'none' ? null : v, title: editQ.title || p?.procedure_name || '' }); }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="none">None</SelectItem>{data?.procedures.map((p) => <SelectItem key={p.id} value={p.id}>{p.procedure_name}</SelectItem>)}</SelectContent>
                </Select></div>
            </div>
            <div className="flex items-center justify-between"><div className="flex items-center gap-2"><Switch checked={editQ.is_active ?? true} onCheckedChange={(v) => setEditQ({ ...editQ, is_active: v })} /><Label>Active</Label></div>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => generate('questionnaire', editQ.title ?? '')}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Generate with AI</Button></div>
            {(editQ.questions ?? []).map((q, i) => (
              <div key={i} className="space-y-1 rounded-md border p-2">
                <div className="flex gap-2"><Input value={q.q} onChange={(e) => { const qs = [...editQ.questions!]; qs[i] = { ...q, q: e.target.value }; setEditQ({ ...editQ, questions: qs }); }} placeholder={`Question ${i + 1}`} />
                  <Select value={q.type} onValueChange={(v) => { const qs = [...editQ.questions!]; qs[i] = { ...q, type: v as Q['type'] }; setEditQ({ ...editQ, questions: qs }); }}><SelectTrigger className="w-32"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="text">Text</SelectItem><SelectItem value="single">Single choice</SelectItem><SelectItem value="multi">Multi choice</SelectItem><SelectItem value="yes_no">Yes / No</SelectItem></SelectContent></Select>
                  <Button size="icon" variant="ghost" aria-label="Remove question" onClick={() => setEditQ({ ...editQ, questions: editQ.questions!.filter((_, j) => j !== i) })}><Trash2 className="h-4 w-4" /></Button></div>
                {(q.type === 'single' || q.type === 'multi') && <Input value={q.options.join(', ')} onChange={(e) => { const qs = [...editQ.questions!]; qs[i] = { ...q, options: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) }; setEditQ({ ...editQ, questions: qs }); }} placeholder="Options, comma separated" />}
              </div>
            ))}
            <Button size="sm" variant="outline" onClick={() => setEditQ({ ...editQ, questions: [...(editQ.questions ?? []), { q: '', type: 'text', options: [], required: true }] })}><Plus className="h-4 w-4" /> Add question</Button>
          </div>}
          <DialogFooter><Button variant="outline" onClick={() => setEditQ(null)}>Cancel</Button><Button onClick={saveQ} disabled={busy}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editS} onOpenChange={(o) => !o && setEditS(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader><DialogTitle>7-day follow-up sequence</DialogTitle></DialogHeader>
          {editS && <div className="space-y-3">
            <div><Label>Treatment name (must match the questionnaire/treatment)</Label>
              <Input value={editS.title ?? ''} onChange={(e) => setEditS({ ...editS, title: e.target.value })} placeholder="Laser Hair Reduction" list="hub-treatments" />
              <datalist id="hub-treatments">{data?.questionnaires.map((q) => <option key={q.id} value={q.title} />)}</datalist></div>
            <div className="flex items-center justify-between"><div className="flex items-center gap-2"><Switch checked={editS.is_active ?? true} onCheckedChange={(v) => setEditS({ ...editS, is_active: v })} /><Label>Active</Label></div>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => generate('sequence', editS.title ?? '')}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Generate with AI</Button></div>
            <p className="text-xs text-muted-foreground">Placeholders: {'{{patient_name}} {{clinic_name}} {{treatment_name}}'}</p>
            {[1, 2, 3, 4, 5, 6, 7].map((d) => {
              const st = editS.steps?.find((s) => s.day === d);
              return <div key={d}><Label>Day {d}</Label><Textarea rows={2} value={st?.message ?? ''} onChange={(e) => { const rest = (editS.steps ?? []).filter((s) => s.day !== d); setEditS({ ...editS, steps: [...rest, { day: d, message: e.target.value }].sort((a, b) => a.day - b.day) }); }} /></div>;
            })}
          </div>}
          <DialogFooter><Button variant="outline" onClick={() => setEditS(null)}>Cancel</Button><Button onClick={saveS} disabled={busy}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
