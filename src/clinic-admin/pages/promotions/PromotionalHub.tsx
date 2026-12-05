import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Megaphone, Send, Paperclip, Sparkles, KeyRound, Loader2, RefreshCw, Image as ImageIcon, Video, Download, X } from 'lucide-react';
import { format } from 'date-fns';

const db = supabase as any;
const errText = async (error: any) => { try { return (await error?.context?.json())?.error ?? error.message; } catch { return error?.message ?? 'Failed'; } };
const downloadAsset = async (url: string, filename: string) => {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Download failed');
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objectUrl);
  } catch {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
};

const IMAGE_PROVIDERS = [
  { id: 'openai', label: 'OpenAI Images', models: ['gpt-image-1'] },
  { id: 'ideogram', label: 'Ideogram (best text on posters)', models: ['ideogram-v3'] },
];
const VIDEO_PROVIDERS = [
  { id: 'luma', label: 'Luma Dream Machine', models: ['ray-2', 'ray-flash-2'] },
  { id: 'openai', label: 'OpenAI Sora', models: ['sora-2', 'sora-2-pro'] },
];

function CampaignsTab({ clinicId }: { clinicId: string }) {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [message, setMessage] = useState('Hi {{name}}, ');
  const [audience, setAudience] = useState<'all' | 'inactive' | 'phones'>('all');
  const [days, setDays] = useState('90');
  const [phones, setPhones] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const { data: campaigns = [] } = useQuery({
    queryKey: ['promo-campaigns', clinicId],
    queryFn: async () => (await db.from('promo_campaigns').select('*').eq('clinic_id', clinicId).order('created_at', { ascending: false }).limit(50)).data ?? [],
    refetchInterval: busy ? 4000 : false,
  });

  const create = async () => {
    if (!name.trim() || message.trim().length < 5) return toast.error('Add a name and message');
    const parsedPhones = phones.split(/[\n,;]+/).map((p) => p.trim()).filter((p) => p.replace(/\D/g, '').length >= 10);
    if (audience === 'phones' && parsedPhones.length === 0) return toast.error('Enter at least one valid phone number');
    setBusy('create');
    try {
      let media_path: string | null = null;
      if (file) {
        if (file.size > 15 * 1024 * 1024) throw new Error('Attachment must be under 15 MB');
        media_path = `${clinicId}/uploads/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]/g, '_')}`;
        const { error } = await supabase.storage.from('promo-media').upload(media_path, file, { contentType: file.type });
        if (error) throw error;
      }
      const aud = audience === 'phones' ? { type: 'phones', phones: parsedPhones }
        : audience === 'inactive' ? { type: 'all', inactive_days: Number(days) || 90 } : { type: 'all' };
      const { data: c, error } = await db.from('promo_campaigns').insert({ clinic_id: clinicId, name, message, media_path, media_type: file?.type ?? null, media_name: file?.name ?? null, audience: aud }).select().single();
      if (error) throw error;
      const { data: count, error: pErr } = await db.rpc('prepare_promo_campaign', { p_campaign_id: c.id });
      if (pErr) throw pErr;
      toast.success(count ? `Campaign ready for ${count} patients (opted-out numbers skipped)` : 'Campaign created, but no eligible recipients matched');
      setName(''); setMessage('Hi {{name}}, '); setFile(null); if (fileRef.current) fileRef.current.value = ''; setPhones('');
      qc.invalidateQueries({ queryKey: ['promo-campaigns', clinicId] });
    } catch (e: any) { toast.error(e.message ?? 'Could not create campaign'); }
    setBusy(null);
  };

  const send = async (id: string) => {
    setBusy(id);
    try {
      for (let i = 0; i < 400; i++) {
        const { data, error } = await supabase.functions.invoke('promo-campaign-send', { body: { campaignId: id } });
        if (error) throw new Error(await errText(error));
        qc.invalidateQueries({ queryKey: ['promo-campaigns', clinicId] });
        if (!data?.remaining) break;
      }
      toast.success('Campaign sent');
    } catch (e: any) { toast.error(e.message); }
    setBusy(null);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[420px_1fr]">
      <Card className="rounded-2xl">
        <CardHeader><CardTitle className="text-heading-sm flex items-center gap-2"><Megaphone className="h-4 w-4 text-primary" />New WhatsApp promotion</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div><Label>Campaign name</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Winter Glow Offer" /></div>
          <div><Label>Message</Label><Textarea rows={5} value={message} onChange={(e) => setMessage(e.target.value)} />
            <p className="text-body-xs text-muted-foreground mt-1">Use {'{{name}}'} for the patient's name. A "Reply STOP PROMO" line is added automatically.</p></div>
          <div><Label className="flex items-center gap-1"><Paperclip className="h-3 w-3" />Flyer / attachment (image, PDF, video)</Label>
            <div className="flex items-center gap-2">
              <Input ref={fileRef} type="file" accept="image/*,application/pdf,video/mp4" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              {file && <Button type="button" size="icon" variant="ghost" onClick={() => { setFile(null); if (fileRef.current) fileRef.current.value = ''; }} aria-label="Clear attachment"><X className="h-4 w-4" /></Button>}
            </div></div>
          <div><Label>Send to</Label>
            <Select value={audience} onValueChange={(v: any) => setAudience(v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All clinic patients</SelectItem>
                <SelectItem value="inactive">Patients not visited recently</SelectItem>
                <SelectItem value="phones">Paste phone numbers</SelectItem>
              </SelectContent>
            </Select></div>
          {audience === 'inactive' && <div><Label>No visit in last (days)</Label><Input type="number" value={days} onChange={(e) => setDays(e.target.value)} /></div>}
          {audience === 'phones' && <Textarea rows={4} placeholder="One number per line" value={phones} onChange={(e) => setPhones(e.target.value)} />}
          <Button className="w-full" onClick={create} disabled={!!busy}>{busy === 'create' && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Create campaign</Button>
        </CardContent>
      </Card>
      <Card className="rounded-2xl">
        <CardHeader><CardTitle className="text-heading-sm">Campaigns</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {campaigns.length === 0 && <p className="text-body-sm text-muted-foreground">No campaigns yet.</p>}
          {campaigns.map((c: any) => {
            const done = c.sent_count + c.failed_count;
            return (
              <div key={c.id} className="border border-border rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div><p className="font-medium">{c.name}</p><p className="text-body-xs text-muted-foreground">{format(new Date(c.created_at), 'dd MMM yyyy, h:mm a')} · {c.total_count} patients{c.media_name ? ` · ${c.media_name}` : ''}</p></div>
                  <Badge variant="outline">{c.status}</Badge>
                </div>
                {c.total_count > 0 && <Progress value={(done / c.total_count) * 100} />}
                <div className="flex items-center justify-between text-body-xs text-muted-foreground">
                  <span>Sent {c.sent_count} · Failed {c.failed_count}</span>
                  {['draft', 'sending'].includes(c.status) && c.total_count > 0 && (
                    <Button size="sm" onClick={() => send(c.id)} disabled={!!busy}>{busy === c.id ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Send className="h-4 w-4 mr-1" />}{c.status === 'sending' ? 'Resume' : 'Send now'}</Button>)}
                </div>
              </div>);
          })}
          <p className="text-body-xs text-muted-foreground">Messages go out a few seconds apart to keep your WhatsApp number safe. Keep this page open while sending.</p>
        </CardContent>
      </Card>
    </div>
  );
}

function StudioTab({ clinicId }: { clinicId: string }) {
  const qc = useQueryClient();
  const [kind, setKind] = useState<'image' | 'video'>('image');
  const [prompt, setPrompt] = useState('');
  const [ratio, setRatio] = useState('1:1');
  const [busy, setBusy] = useState(false);
  const { data: jobs = [] } = useQuery({
    queryKey: ['promo-media-jobs', clinicId],
    queryFn: async () => {
      const rows = (await db.from('promo_media_jobs').select('*').eq('clinic_id', clinicId).order('created_at', { ascending: false }).limit(30)).data ?? [];
      return Promise.all(rows.map(async (j: any) => ({ ...j, url: j.output_path ? (await supabase.storage.from('promo-media').createSignedUrl(j.output_path, 3600)).data?.signedUrl : null })));
    },
    refetchInterval: (q) => (q.state.data?.some((j: any) => j.status === 'processing') ? 5000 : false),
  });
  const { data: credits } = useQuery({ queryKey: ['promo-credits', clinicId], queryFn: async () => (await db.from('clinic_video_accounts').select('credits').eq('clinic_id', clinicId).maybeSingle()).data?.credits ?? 0 });

  const generate = async () => {
    if (prompt.trim().length < 5) return toast.error('Describe the flyer or video');
    setBusy(true);
    const { error } = await supabase.functions.invoke('promo-media-generate', { body: { clinicId, kind, prompt, aspectRatio: ratio } });
    if (error) toast.error(await errText(error)); else toast.success(kind === 'video' ? 'Video started — refresh in a minute' : 'Flyer ready');
    qc.invalidateQueries({ queryKey: ['promo-media-jobs', clinicId] }); qc.invalidateQueries({ queryKey: ['promo-credits', clinicId] });
    setBusy(false);
  };
  const refresh = async (id: string) => {
    const { error } = await supabase.functions.invoke('promo-media-generate', { body: { action: 'refresh', jobId: id } });
    if (error) toast.error(await errText(error));
    qc.invalidateQueries({ queryKey: ['promo-media-jobs', clinicId] });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[420px_1fr]">
      <Card className="rounded-2xl">
        <CardHeader><CardTitle className="text-heading-sm flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" />Create with AI</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <Tabs value={kind} onValueChange={(v: any) => setKind(v)}><TabsList className="w-full">
            <TabsTrigger value="image" className="flex-1"><ImageIcon className="h-4 w-4 mr-1" />Flyer</TabsTrigger>
            <TabsTrigger value="video" className="flex-1"><Video className="h-4 w-4 mr-1" />Video</TabsTrigger></TabsList></Tabs>
          <Textarea rows={5} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="e.g. Diwali offer: 20% off HydraFacial, clinic name, phone, elegant emerald and gold" />
          <Select value={ratio} onValueChange={setRatio}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>
            <SelectItem value="1:1">Square 1:1 (feed)</SelectItem><SelectItem value="4:5">Portrait 4:5 (WhatsApp)</SelectItem>
            <SelectItem value="9:16">Reels / Status 9:16</SelectItem><SelectItem value="16:9">Landscape 16:9</SelectItem></SelectContent></Select>
          <Button className="w-full" onClick={generate} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Generate</Button>
          <p className="text-body-xs text-muted-foreground">Uses your own API key from AI Providers. Without a key, flyers use Medikno credits (1 per flyer, balance {credits ?? 0}). Videos need your own key.</p>
        </CardContent>
      </Card>
      <Card className="rounded-2xl"><CardHeader><CardTitle className="text-heading-sm">Library</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {jobs.length === 0 && <p className="text-body-sm text-muted-foreground">Nothing generated yet.</p>}
          {jobs.map((j: any) => (
            <div key={j.id} className="border border-border rounded-xl p-2 space-y-2">
              {j.url ? (j.kind === 'video' ? <video src={j.url} controls className="w-full rounded-lg" /> : <img src={j.url} alt={j.prompt} className="w-full rounded-lg" />)
                : <div className="aspect-square bg-muted rounded-lg flex items-center justify-center text-body-xs text-muted-foreground p-2 text-center">{j.status === 'failed' ? j.error : 'Processing…'}</div>}
              <p className="text-body-xs line-clamp-2">{j.prompt}</p>
              <div className="flex items-center justify-between"><Badge variant="outline">{j.provider} · {j.status}</Badge>
                {j.status === 'processing' && <Button size="sm" variant="ghost" onClick={() => refresh(j.id)}><RefreshCw className="h-4 w-4" /></Button>}
                {j.url && <Button size="sm" variant="ghost" className="h-auto px-2 py-1 text-body-xs text-primary" onClick={() => downloadAsset(j.url, `promo-${j.id}.${j.kind === 'video' ? 'mp4' : 'png'}`)}><Download className="h-3.5 w-3.5 mr-1" />Download</Button>}</div>
            </div>))}
        </CardContent></Card>
    </div>
  );
}

function ProviderForm({ clinicId, kind, current }: { clinicId: string; kind: 'image' | 'video'; current?: any }) {
  const qc = useQueryClient();
  const list = kind === 'image' ? IMAGE_PROVIDERS : VIDEO_PROVIDERS;
  const [provider, setProvider] = useState(current?.provider ?? list[0].id);
  const [model, setModel] = useState(current?.model ?? list[0].models[0]);
  const [key, setKey] = useState('');
  useEffect(() => { if (current) { setProvider(current.provider); setModel(current.model); } }, [current?.provider, current?.model]);
  const models = list.find((p) => p.id === provider)?.models ?? [];
  const save = async () => {
    const { error } = await db.rpc('set_clinic_ai_media_provider', { p_clinic_id: clinicId, p_kind: kind, p_provider: provider, p_model: model, p_api_key: key || null });
    if (error) return toast.error(error.message);
    setKey(''); toast.success('Saved'); qc.invalidateQueries({ queryKey: ['ai-media-providers', clinicId] });
  };
  const clear = async () => {
    const { error } = await db.rpc('clear_clinic_ai_media_key', { p_clinic_id: clinicId, p_kind: kind });
    if (error) return toast.error(error.message);
    toast.success('Key removed'); qc.invalidateQueries({ queryKey: ['ai-media-providers', clinicId] });
  };
  return (
    <Card className="rounded-2xl"><CardHeader><CardTitle className="text-heading-sm flex items-center gap-2"><KeyRound className="h-4 w-4 text-primary" />{kind === 'image' ? 'Flyer / image model' : 'Video model'}</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <div><Label>Provider</Label><Select value={provider} onValueChange={(v) => { setProvider(v); setModel(list.find((p) => p.id === v)!.models[0]); }}>
          <SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{list.map((p) => <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>)}</SelectContent></Select></div>
        <div><Label>Model</Label><Select value={model} onValueChange={setModel}><SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{models.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent></Select></div>
        <div><Label>API key {current?.key_hint && <span className="text-muted-foreground">(saved {current.key_hint})</span>}</Label>
          <Input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder={current?.key_hint ? 'Leave blank to keep current key' : 'Paste your key'} /></div>
        <div className="flex gap-2"><Button onClick={save}>Save</Button>{current?.key_hint && <Button variant="outline" onClick={clear}>Remove key</Button>}</div>
        <p className="text-body-xs text-muted-foreground">Keys are stored in a secure vault and never shown again. Usage is billed by the provider to your account.</p>
      </CardContent></Card>
  );
}

function ProvidersTab({ clinicId }: { clinicId: string }) {
  const { data = [] } = useQuery({ queryKey: ['ai-media-providers', clinicId], queryFn: async () => (await db.from('clinic_ai_media_providers').select('id, kind, provider, model, key_hint').eq('clinic_id', clinicId)).data ?? [] });
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <ProviderForm clinicId={clinicId} kind="image" current={data.find((d: any) => d.kind === 'image')} />
      <ProviderForm clinicId={clinicId} kind="video" current={data.find((d: any) => d.kind === 'video')} />
    </div>
  );
}

function OptOutsTab({ clinicId }: { clinicId: string }) {
  const qc = useQueryClient();
  const [phone, setPhone] = useState('');
  const { data = [] } = useQuery({ queryKey: ['promo-opt-outs', clinicId], queryFn: async () => (await db.from('promo_opt_outs').select('*').eq('clinic_id', clinicId).order('created_at', { ascending: false }).limit(200)).data ?? [] });
  const add = async () => {
    if (phone.replace(/\D/g, '').length < 10) return toast.error('Enter a valid number');
    const { error } = await db.from('promo_opt_outs').insert({ clinic_id: clinicId, phone: phone.trim(), reason: 'staff' });
    if (error) return toast.error(error.message ?? 'Could not add opt-out');
    setPhone('');
    toast.success('Number added to opt-out list');
    qc.invalidateQueries({ queryKey: ['promo-opt-outs', clinicId] });
  };
  const remove = async (p: string) => {
    const { error } = await db.from('promo_opt_outs').delete().eq('clinic_id', clinicId).eq('phone', p);
    if (error) return toast.error(error.message ?? 'Could not remove opt-out');
    toast.success('Number removed from opt-out list');
    qc.invalidateQueries({ queryKey: ['promo-opt-outs', clinicId] });
  };
  return (
    <Card className="rounded-2xl"><CardHeader><CardTitle className="text-heading-sm">Do not send promotions</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2"><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone number" /><Button onClick={add}>Add</Button></div>
        {data.map((o: any) => <div key={o.phone} className="flex justify-between border-b border-border py-1 text-body-sm"><span>{o.phone}</span><Button size="sm" variant="ghost" onClick={() => remove(o.phone)}>Remove</Button></div>)}
        <p className="text-body-xs text-muted-foreground">These numbers are always skipped in promotions. Appointment reminders still go out.</p>
      </CardContent></Card>
  );
}

export default function PromotionalHub() {
  const { clinicId } = useClinicAdminAuth();
  if (!clinicId) return null;
  return (
    <div className="p-4 md:p-6 space-y-4">
      <div><h1 className="text-heading-lg">Promotional Hub</h1><p className="text-body-sm text-muted-foreground">Bulk WhatsApp offers with flyers, AI flyers and videos, and your own AI model keys.</p></div>
      <Tabs defaultValue="campaigns">
        <TabsList className="flex-wrap h-auto"><TabsTrigger value="campaigns">WhatsApp campaigns</TabsTrigger><TabsTrigger value="studio">Flyers & videos</TabsTrigger>
          <TabsTrigger value="providers">AI providers</TabsTrigger><TabsTrigger value="optouts">Opt-outs</TabsTrigger></TabsList>
        <TabsContent value="campaigns"><CampaignsTab clinicId={clinicId} /></TabsContent>
        <TabsContent value="studio"><StudioTab clinicId={clinicId} /></TabsContent>
        <TabsContent value="providers"><ProvidersTab clinicId={clinicId} /></TabsContent>
        <TabsContent value="optouts"><OptOutsTab clinicId={clinicId} /></TabsContent>
      </Tabs>
    </div>
  );
}
