import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { Loader2, Sparkles, Plus, Save, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { invokeWhatsApp } from '@/lib/invokeWhatsApp';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type Persona = { bot_name: string | null; persona_tone: 'warm' | 'formal' | 'concise'; persona_instructions: string | null; forbidden_topics: string[]; price_inquiry_reply: string | null; closing_message: string | null };
const EMPTY: Persona = { bot_name: '', persona_tone: 'warm', persona_instructions: '', forbidden_topics: [], price_inquiry_reply: '', closing_message: '' };
const db = supabase as any;

async function call(clinicId: string, body: Record<string, unknown>) {
  const { data, error } = await invokeWhatsApp('clinic-whatsapp-bot', { body: { ...body, clinic_id: clinicId } });
  if (error) { let m = error.message; if (error instanceof FunctionsHttpError) { try { m = JSON.parse(await error.context.text()).error || m; } catch { /* keep */ } } throw new Error(m); }
  if (data?.error) throw new Error(data.error);
  return data;
}
const nul = (v: string | null) => (v && v.trim() ? v.trim() : null);

export function BotPersonaPanel({ clinicId }: { clinicId: string }) {
  const qc = useQueryClient();
  const [p, setP] = useState<Persona>(EMPTY);
  const [topics, setTopics] = useState('');
  const [saving, setSaving] = useState(false);
  const [q, setQ] = useState('');
  const [preview, setPreview] = useState<{ reply: string; sources: { type: string; title: string }[]; prices_removed: boolean } | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [faq, setFaq] = useState({ question: '', answer: '' });
  const [hint, setHint] = useState('');
  const [drafting, setDrafting] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<{ question: string; answer: string; pick: boolean }[]>([]);

  useEffect(() => {
    call(clinicId, { action: 'persona' }).then(d => {
      const v = { ...EMPTY, ...(d.persona ?? {}) } as Persona;
      setP(v); setTopics((v.forbidden_topics ?? []).join(', '));
    }).catch(e => toast.error(e.message));
  }, [clinicId]);

  const body = (): Persona => ({ bot_name: nul(p.bot_name), persona_tone: p.persona_tone, persona_instructions: nul(p.persona_instructions), price_inquiry_reply: nul(p.price_inquiry_reply), closing_message: nul(p.closing_message),
    forbidden_topics: topics.split(',').map(t => t.trim()).filter(Boolean).slice(0, 30) });

  const save = async () => {
    setSaving(true);
    try { await call(clinicId, { action: 'persona', persona: body() }); toast.success('Bot persona saved'); } catch (e: any) { toast.error(e.message); }
    setSaving(false);
  };
  const runPreview = async () => {
    if (!q.trim()) return;
    setPreviewing(true);
    try { setPreview(await call(clinicId, { action: 'preview', question: q.trim(), persona: body() })); } catch (e: any) { toast.error(e.message); }
    setPreviewing(false);
  };

  const draftPersona = async () => {
    setDrafting('persona');
    try {
      const { draft: d } = await call(clinicId, { action: 'ai_draft', target: 'persona', ...(hint.trim() ? { hint: hint.trim() } : {}) });
      const tone = ['warm', 'formal', 'concise'].includes(d?.persona_tone) ? d.persona_tone : p.persona_tone;
      const s = (v: any, n: number) => (typeof v === 'string' ? v.slice(0, n) : '');
      setP({ ...p, bot_name: p.bot_name || s(d?.bot_name, 80), persona_tone: tone, persona_instructions: s(d?.persona_instructions, 3000), price_inquiry_reply: s(d?.price_inquiry_reply, 600), closing_message: s(d?.closing_message, 300) });
      if (Array.isArray(d?.forbidden_topics)) setTopics(d.forbidden_topics.map(String).slice(0, 30).join(', '));
      toast.success('AI draft filled in — review, edit and Save');
    } catch (e: any) { toast.error(e.message); }
    setDrafting(null);
  };
  const draftFaqs = async () => {
    setDrafting('faqs');
    try {
      const { faqs } = await call(clinicId, { action: 'ai_draft', target: 'faqs', ...(hint.trim() ? { hint: hint.trim() } : {}) });
      setDrafts((faqs ?? []).map((f: any) => ({ ...f, pick: true })));
      if (!faqs?.length) toast.info('No new answers suggested');
    } catch (e: any) { toast.error(e.message); }
    setDrafting(null);
  };
  const saveDrafts = async () => {
    const rows = drafts.filter(d => d.pick && d.question.trim() && d.answer.trim());
    if (!rows.length) return;
    const { data: u } = await supabase.auth.getUser();
    const { error } = await db.from('clinic_bot_knowledge').insert(rows.map(d => ({ clinic_id: clinicId, kind: 'faq', question: d.question.trim(), answer: d.answer.trim(), created_by: u.user?.id ?? null })));
    if (error) return toast.error(error.message);
    toast.success(`${rows.length} answers saved`); setDrafts([]); refresh();
  };
  const setDraft = (i: number, patch: any) => setDrafts(ds => ds.map((d, j) => (j === i ? { ...d, ...patch } : d)));

  const { data: kb = [], isLoading } = useQuery({
    queryKey: ['clinic-bot-knowledge', clinicId],
    queryFn: async () => {
      const { data, error } = await db.from('clinic_bot_knowledge').select('id,kind,question,answer,is_active').eq('clinic_id', clinicId).order('created_at', { ascending: false });
      if (error) throw error; return data as { id: string; kind: string; question: string; answer: string; is_active: boolean }[];
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['clinic-bot-knowledge', clinicId] });
  const addFaq = async () => {
    if (!faq.question.trim() || !faq.answer.trim()) return;
    const { data: u } = await supabase.auth.getUser();
    const { error } = await db.from('clinic_bot_knowledge').insert({ clinic_id: clinicId, kind: 'faq', question: faq.question.trim(), answer: faq.answer.trim(), created_by: u.user?.id ?? null });
    if (error) return toast.error(error.message);
    setFaq({ question: '', answer: '' }); refresh();
  };
  const toggle = async (id: string, is_active: boolean) => { const { error } = await db.from('clinic_bot_knowledge').update({ is_active }).eq('id', id).eq('clinic_id', clinicId); if (error) toast.error(error.message); refresh(); };
  const remove = async (id: string) => { const { error } = await db.from('clinic_bot_knowledge').delete().eq('id', id).eq('clinic_id', clinicId); if (error) toast.error(error.message); refresh(); };

  return (
    <div className="space-y-4">
      <Card className="card-minimal"><CardContent className="pt-6 space-y-2">
        <Label htmlFor="bp-hint">Notes for AI (optional)</Label>
        <Textarea id="bp-hint" rows={2} maxLength={2000} placeholder="e.g. Open Mon–Sat 10 AM–8 PM, free parking, we speak Hindi and Marathi, UPI and cards accepted" value={hint} onChange={e => setHint(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={draftPersona} disabled={!!drafting}>{drafting === 'persona' ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Sparkles className="h-4 w-4 mr-1" />}Write persona with AI</Button>
          <Button variant="secondary" size="sm" onClick={draftFaqs} disabled={!!drafting}>{drafting === 'faqs' ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Sparkles className="h-4 w-4 mr-1" />}Suggest missing FAQs with AI</Button>
        </div>
        <p className="text-body-xs text-muted-foreground">Review the draft before saving. Unknown clinic details are referred to reception.</p>
      </CardContent></Card>
      <Card className="card-minimal">
        <CardHeader><CardTitle className="text-heading-sm">Bot persona</CardTitle>
          <CardDescription>How your WhatsApp assistant introduces itself, sounds and behaves. Safety rules (no prices, no diagnosis, no guessing) always apply.</CardDescription></CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="bp-name">Bot name</Label><Input id="bp-name" maxLength={80} placeholder="e.g. Riya from Glow Clinic" value={p.bot_name ?? ''} onChange={e => setP({ ...p, bot_name: e.target.value })} /></div>
          <div className="space-y-2"><Label>Tone</Label>
            <Select value={p.persona_tone} onValueChange={v => setP({ ...p, persona_tone: v as Persona['persona_tone'] })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="warm">Warm & friendly</SelectItem><SelectItem value="formal">Formal & polite</SelectItem><SelectItem value="concise">Short & clear</SelectItem></SelectContent>
            </Select></div>
          <div className="space-y-2 md:col-span-2"><Label htmlFor="bp-ins">How the bot should behave</Label>
            <Textarea id="bp-ins" rows={6} maxLength={3000} placeholder="e.g. Always offer a consultation first. Mention we are open Sunday till 2 PM. Suggest the nearest branch." value={p.persona_instructions ?? ''} onChange={e => setP({ ...p, persona_instructions: e.target.value })} /></div>
          <div className="space-y-2 md:col-span-2"><Label htmlFor="bp-price">Reply when someone asks about prices</Label>
            <Textarea id="bp-price" rows={2} maxLength={600} placeholder="Pricing depends on your consultation and treatment plan, so our team shares it at the clinic. Shall I book a consultation?" value={p.price_inquiry_reply ?? ''} onChange={e => setP({ ...p, price_inquiry_reply: e.target.value })} />
            <p className="text-body-xs text-muted-foreground">The bot never shares any price, fee, discount or balance. Any amount it tries to write is removed before sending.</p></div>
          <div className="space-y-2"><Label htmlFor="bp-topics">Never discuss (comma separated)</Label><Input id="bp-topics" placeholder="competitor clinics, discounts" value={topics} onChange={e => setTopics(e.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="bp-close">Closing line</Label><Input id="bp-close" maxLength={300} placeholder="Thank you for choosing us! 🌿" value={p.closing_message ?? ''} onChange={e => setP({ ...p, closing_message: e.target.value })} /></div>
          <div className="md:col-span-2"><Button onClick={save} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}Save persona</Button></div>
        </CardContent>
      </Card>

      <Card className="card-minimal">
        <CardHeader><CardTitle className="text-heading-sm">Test a reply</CardTitle><CardDescription>Ask a question as a patient would. Uses the persona above (even unsaved) and your knowledge. Nothing is sent.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2"><Input placeholder="e.g. How much is laser hair removal? Do you have parking?" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') runPreview(); }} />
            <Button onClick={runPreview} disabled={previewing || !q.trim()}>{previewing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}</Button></div>
          {preview && (
            <div className="space-y-2">
              <div className="rounded-xl bg-accent p-3 text-body-sm whitespace-pre-wrap">{preview.reply}</div>
              <div className="flex flex-wrap gap-1">
                {preview.prices_removed && <Badge variant="destructive">Price removed</Badge>}
                {preview.sources.length ? preview.sources.map((s, i) => <Badge key={i} variant="outline">{s.type}: {s.title}</Badge>) : <Badge variant="outline">No clinic knowledge matched</Badge>}
              </div>
            </div>)}
        </CardContent>
      </Card>

      <Card className="card-minimal">
        <CardHeader><CardTitle className="text-heading-sm">Clinic answers (FAQ)</CardTitle><CardDescription>The bot answers from these first — timings, parking, payment modes, what to bring, policies. Procedure pre/post-care notes are used automatically.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-2 md:grid-cols-[1fr_2fr_auto]">
            <Input placeholder="Question" maxLength={500} value={faq.question} onChange={e => setFaq({ ...faq, question: e.target.value })} />
            <Textarea rows={2} placeholder="Answer" maxLength={3000} value={faq.answer} onChange={e => setFaq({ ...faq, answer: e.target.value })} />
            <Button onClick={addFaq} disabled={!faq.question.trim() || !faq.answer.trim()}><Plus className="h-4 w-4 mr-1" />Add</Button>
          </div>
          {drafts.length > 0 && (
            <div className="space-y-2 rounded-xl border border-primary/40 p-3">
              <div className="flex items-center gap-2"><span className="font-medium text-body-sm">AI suggestions — edit, untick any you don't want, then save</span>
                <Button size="sm" className="ml-auto" onClick={saveDrafts}>Save {drafts.filter(d => d.pick).length} answers</Button>
                <Button size="sm" variant="ghost" onClick={() => setDrafts([])}>Discard</Button></div>
              {drafts.map((d, i) => (
                <div key={i} className="grid gap-2 md:grid-cols-[auto_1fr_2fr] items-start">
                  <Switch checked={d.pick} onCheckedChange={v => setDraft(i, { pick: v })} aria-label="Include" />
                  <Input value={d.question} maxLength={500} onChange={e => setDraft(i, { question: e.target.value })} />
                  <Textarea rows={2} value={d.answer} maxLength={3000} onChange={e => setDraft(i, { answer: e.target.value })} />
                </div>))}
            </div>)}
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : kb.length === 0 ? <p className="text-body-sm text-muted-foreground">No answers yet.</p> : kb.map(k => (
            <div key={k.id} className="flex items-start gap-3 rounded-lg border border-border p-3">
              <div className="flex-1 min-w-0"><div className="font-medium text-body-sm">{k.question}</div><div className="text-body-sm text-muted-foreground whitespace-pre-wrap">{k.answer}</div></div>
              <Switch checked={k.is_active} onCheckedChange={v => toggle(k.id, v)} aria-label="Active" />
              <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={() => remove(k.id)} aria-label="Delete"><Trash2 className="h-4 w-4" /></Button>
            </div>))}
        </CardContent>
      </Card>
    </div>
  );
}
