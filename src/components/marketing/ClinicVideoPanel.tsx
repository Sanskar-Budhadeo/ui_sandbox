import { useEffect, useState } from 'react';
import { Film, Lock, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

async function call(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('clinic-video', { body });
  if (error || data?.error) {
    const detail = error?.context instanceof Response ? await error.context.json().catch(() => null) : null;
    throw new Error(data?.error || detail?.error || error?.message || 'Video request failed');
  }
  return data;
}

export function ClinicVideoPanel({ clinicId, admin = false, initialPrompt = '', image, onReady }: { clinicId: string; admin?: boolean; initialPrompt?: string; image?: string | null; onReady?: (url: string) => void }) {
  const [account, setAccount] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [prompt, setPrompt] = useState(initialPrompt);
  const [grant, setGrant] = useState(0);
  const [reference, setReference] = useState('');
  const [jobId, setJobId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [url, setUrl] = useState('');
  const [jobs, setJobs] = useState<any[]>([]);
  const [useImage, setUseImage] = useState(false);
  const load = async () => {
    setLoading(true); setError('');
    try {
      const result = await call({ action: 'account', clinic_id: clinicId });
      setAccount(result.account);
      const history = await call({ action: 'history', clinic_id: clinicId });
      setJobs(history.jobs || []);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load video access'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, [clinicId]);
  useEffect(() => { if (!prompt.trim() && initialPrompt.trim()) setPrompt(initialPrompt); }, [initialPrompt]);
  useEffect(() => {
    if (!jobId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const result = await call({ action: 'status', clinic_id: clinicId, job_id: jobId });
        if (cancelled) return;
        setProgress(result.progress || 0);
        if (result.status === 'completed') {
          setUrl(result.url); onReady?.(result.url); setJobId(null); setBusy(false); void load(); return;
        }
        if (result.status === 'failed' || result.status === 'unknown') throw new Error(result.error || 'Video generation failed');
        if (['reserved', 'submitting'].includes(result.status)) throw new Error('Submission is being tracked. Check Recent reels later; do not generate it again.');
        timer = setTimeout(poll, 8000);
      } catch (e) {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : 'Could not check video'); setJobId(null); setBusy(false);
      }
    };
    void poll();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [jobId, clinicId]);
  const save = async () => {
    setBusy(true); setError('');
    try {
      await call({ action: 'configure', clinic_id: clinicId, enabled: account.enabled, model: account.model, key_secret_name: account.key_secret_name, add_credits: grant, payment_reference: reference });
      setGrant(0); setReference(''); toast.success('Video add-on saved'); await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Save failed'); }
    finally { setBusy(false); }
  };
  const generate = async () => {
    setBusy(true); setError(''); setUrl(''); setProgress(0);
    try {
      const result = await call({ action: 'create', clinic_id: clinicId, prompt, request_id: crypto.randomUUID(), image: useImage && image ? image : undefined });
      setJobId(result.job_id);
    } catch (e) { setError(e instanceof Error ? e.message : 'Generation failed'); setBusy(false); }
  };
  if (loading) return <div className="flex gap-2 py-4 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading AI reels…</div>;
  return <section className="space-y-4 border-t border-border pt-4">
    <h3 className="flex items-center gap-2 font-semibold"><Film className="h-5 w-5 text-primary" />AI reels {account && <span className="ml-auto text-xs text-muted-foreground">{account.credits} video credits</span>}</h3>
    {error && <p role="alert" className="text-sm text-destructive break-words">{error}</p>}
    {admin && account && <>
      <div className="flex items-center justify-between"><Label htmlFor={`video-enabled-${clinicId}`}>Paid video add-on</Label><Switch id={`video-enabled-${clinicId}`} checked={account.enabled} onCheckedChange={(enabled) => setAccount({ ...account, enabled })} /></div>
      <Label>Video model</Label><Select value={account.model} onValueChange={(model) => setAccount({ ...account, model })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="google/gemini-omni-1.1-flash">Gemini Omni 1.1 Flash</SelectItem></SelectContent></Select>
      <Label htmlFor="video-secret">Secure video key reference</Label><Input id="video-secret" value={account.key_secret_name} onChange={e => setAccount({ ...account, key_secret_name: e.target.value })} />
      <span className="text-sm text-muted-foreground">Video keys are managed securely in server environment settings.</span>
      <div className="grid gap-3 sm:grid-cols-2"><div><Label htmlFor="video-grant">Add video credits</Label><Input id="video-grant" type="number" min="0" max="100000" value={grant} onChange={e => setGrant(Number(e.target.value))} /></div><div><Label htmlFor="video-reference">Payment reference</Label><Input id="video-reference" value={reference} onChange={e => setReference(e.target.value)} /></div></div>
      <Button onClick={save} disabled={busy || (grant > 0 && !reference.trim())}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save video access</Button>
    </>}
    {!admin && account && (!account.enabled ? <div className="flex gap-3 py-5 text-muted-foreground"><Lock className="h-5 w-5 shrink-0" /><div><p className="font-medium text-foreground">AI reels locked</p><p className="text-sm">Contact Medikno admin to activate the paid add-on.</p></div></div> : <>
      {account.paused_reason ? <p className="text-sm text-destructive">{account.paused_reason}</p> : account.credits < 1 && <p role="status" className="text-sm text-destructive">Out of video credits. Reach out to admin.</p>}
      <Label htmlFor="video-description">Reel description</Label><Textarea id="video-description" value={prompt} onChange={e => setPrompt(e.target.value)} rows={4} maxLength={4000} />
      {image && <div className="flex items-center justify-between"><Label htmlFor="video-image">Use poster image</Label><Switch id="video-image" checked={useImage} onCheckedChange={setUseImage} /></div>}
      <Button onClick={generate} disabled={busy || account.credits < 1 || !!account.paused_reason || prompt.trim().length < 3}><Film className="mr-2 h-4 w-4" />Generate 8-second reel · 1 video credit</Button>
      {busy && <div className="space-y-2"><Progress value={progress} /><p role="status" className="text-sm text-muted-foreground">Generating video… {progress}%</p></div>}
    </>)}
    {url && <video controls playsInline src={url} className="w-full max-h-96 rounded-lg" />}
    {!admin && jobs.length > 0 && <div className="space-y-2"><h4 className="text-sm font-medium">Recent reels</h4>{jobs.map(job => <div key={job.id} className="flex items-center justify-between gap-3 border-b border-border py-2"><div className="min-w-0"><p className="truncate text-sm">{job.prompt}</p><p className="text-xs text-muted-foreground">{job.status}{job.error_message ? ` · ${job.error_message}` : ''}</p></div><Button size="sm" variant="outline" disabled={busy || ['failed', 'unknown', 'reserved', 'submitting'].includes(job.status)} onClick={() => { setBusy(true); setJobId(job.id); }}><RefreshCw className="mr-1 h-3 w-3" />{job.status === 'completed' ? 'Open' : 'Check'}</Button></div>)}</div>}
  </section>;
}