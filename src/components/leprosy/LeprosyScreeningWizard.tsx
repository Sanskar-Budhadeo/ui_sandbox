import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Camera, Loader2, RefreshCw, Upload, AlertTriangle, ScanFace } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import { LeprosyQuestionnaire } from './LeprosyQuestionnaire';
import { LeprosyReport } from './LeprosyReport';
import { PHOTO_STEPS, type Lang, type LeprosyResult, type LeprosyView } from './leprosyTypes';

interface Props {
  patientId: string;
  patientName?: string;
  patientPhone?: string;
  doctorId?: string | null;
  sessionId?: string | null;
  branchId?: string | null;
  clinicId?: string | null;
  view: LeprosyView;
  source: string;
  onDone?: () => void;
  onCancel?: () => void;
}

type Quality = { ok: boolean; note?: string };

/** Cheap brightness + sharpness check on a downscaled copy. */
async function checkQuality(dataUrl: string): Promise<Quality> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const w = 160, h = Math.max(1, Math.round((img.height / img.width) * 160));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d'); if (!ctx) return resolve({ ok: true });
      ctx.drawImage(img, 0, 0, w, h);
      const d = ctx.getImageData(0, 0, w, h).data;
      const g = new Float32Array(w * h);
      let sum = 0;
      for (let i = 0; i < w * h; i++) { g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]; sum += g[i]; }
      const mean = sum / (w * h);
      let lap = 0, n = 0;
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const i = y * w + x; const v = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w]; lap += v * v; n++;
      }
      const sharp = n ? lap / n : 0;
      if (mean < 50) return resolve({ ok: false, note: 'Too dark' });
      if (mean > 235) return resolve({ ok: false, note: 'Too bright / glare' });
      if (sharp < 25) return resolve({ ok: false, note: 'Looks blurry' });
      resolve({ ok: true });
    };
    img.onerror = () => resolve({ ok: true });
    img.src = dataUrl;
  });
}

export const LeprosyScreeningWizard: React.FC<Props> = (p) => {
  const isKiosk = p.view === 'kiosk';
  const [lang, setLang] = useState<Lang>('en');
  // Callers don't always pass the name — look it up so the report never says just "Patient".
  const [fetchedName, setFetchedName] = useState<{ name?: string; phone?: string }>({});
  useEffect(() => {
    if (p.patientName || !p.patientId) return;
    supabase.from('profiles').select('full_name, phone').eq('id', p.patientId).maybeSingle()
      .then(({ data }) => { if (data) setFetchedName({ name: (data as any).full_name ?? undefined, phone: (data as any).phone ?? undefined }); });
  }, [p.patientId, p.patientName]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  // step: 0 = questionnaire, 1..N = photos, N+1 = review
  const [step, setStep] = useState(0);
  const [images, setImages] = useState<Record<string, string>>({});
  const [quality, setQuality] = useState<Record<string, Quality>>({});
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<{ id?: string; result: LeprosyResult } | null>(null);
  const reviewStep = PHOTO_STEPS.length + 1;
  const photo = step >= 1 && step <= PHOTO_STEPS.length ? PHOTO_STEPS[step - 1] : null;

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [camReady, setCamReady] = useState(false);

  const stopCam = () => { streamRef.current?.getTracks().forEach((t) => t.stop()); streamRef.current = null; setCamReady(false); };

  useEffect(() => {
    if (!photo || images[photo.key]) { stopCam(); return; }
    let cancelled = false;
    (async () => {
      try {
        stopCam();
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: photo.facing }, width: { ideal: 1920 } }, audio: false });
        if (cancelled) { s.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = s;
        if (videoRef.current) { videoRef.current.srcObject = s; await videoRef.current.play(); setCamReady(true); }
      } catch { toast({ title: 'Camera unavailable', description: 'Use Upload instead.' }); }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, photo?.key, images[photo?.key ?? '']]);
  useEffect(() => () => stopCam(), []);

  const setPhoto = async (key: string, url: string) => {
    setImages((m) => ({ ...m, [key]: url }));
    const q = await checkQuality(url);
    setQuality((m) => ({ ...m, [key]: q }));
  };

  const capture = () => {
    const v = videoRef.current; if (!v || !photo) return;
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d')!.drawImage(v, 0, 0);
    stopCam();
    void setPhoto(photo.key, c.toDataURL('image/jpeg', 0.9));
  };
  const onUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f || !photo) return;
    const r = new FileReader(); r.onload = () => void setPhoto(photo.key, r.result as string); r.readAsDataURL(f);
  };
  const retake = (key: string) => {
    setImages((m) => { const n = { ...m }; delete n[key]; return n; });
    setQuality((m) => { const n = { ...m }; delete n[key]; return n; });
  };

  const analyze = async () => {
    if (!Object.keys(images).length) { toast({ title: 'Add at least one photo', variant: 'destructive' }); return; }
    setAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke('analyze-leprosy-screening', {
        body: { images, patientId: p.patientId, doctorId: p.doctorId, sessionId: p.sessionId, branchId: p.branchId, clinicId: p.clinicId, source: p.source, questionnaire: answers },
      });
      if (error) {
        let msg = error.message;
        try { const ctx = (error as any).context; if (ctx?.json) { const j = await ctx.json(); msg = j.error || msg; } } catch { /* ignore */ }
        throw new Error(msg);
      }
      if ((data as any)?.error) throw new Error((data as any).error);
      setResult({ id: (data as any).id, result: (data as any).result });
    } catch (e: any) {
      toast({ title: 'Analysis failed', description: e.message ?? 'Please try again', variant: 'destructive' });
    } finally { setAnalyzing(false); }
  };

  if (result) {
    return (
      <LeprosyReport
        result={result.result}
        view={p.view}
        images={images}
        patientName={p.patientName || fetchedName.name}
        patientPhone={p.patientPhone || fetchedName.phone}
        screeningId={result.id}
        onRetake={() => { setResult(null); setStep(reviewStep); }}
        onDone={p.onDone}
      />
    );
  }

  const total = reviewStep + 1;
  const stepLabel = step === 0 ? 'Questions' : photo ? photo.title : 'Review';

  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ScanFace className="h-6 w-6 text-primary" />
          <div>
            <h2 className={cn('font-semibold text-foreground', isKiosk ? 'text-2xl' : 'text-lg')}>
              {isKiosk ? 'Skin Patch Check' : "Hansen's Disease Screening"}
            </h2>
            <p className="text-xs text-muted-foreground">Step {step + 1} of {total} · {stepLabel}</p>
          </div>
        </div>
        {isKiosk && step === 0 && (
          <div className="flex gap-1">
            {(['en', 'hi', 'mr'] as Lang[]).map((l) => (
              <Button key={l} size="sm" variant={lang === l ? 'default' : 'outline'} onClick={() => setLang(l)}>
                {l === 'en' ? 'EN' : l === 'hi' ? 'हिं' : 'मरा'}
              </Button>
            ))}
          </div>
        )}
      </div>
      <Progress value={((step + 1) / total) * 100} className="h-1.5" />

      {step === 0 && <LeprosyQuestionnaire view={p.view} lang={lang} answers={answers} onChange={(id, v) => setAnswers((a) => ({ ...a, [id]: v }))} />}

      {photo && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">{photo.hint}</p>
          <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-[#0a0a0a]">
            {images[photo.key] ? (
              <img src={images[photo.key]} alt={photo.title} className="h-full w-full object-cover" />
            ) : (
              <>
                <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className={cn('border-2 border-emerald-400/80',
                    photo.guide === 'circle' && 'h-2/3 w-2/3 rounded-full',
                    photo.guide === 'oval' && 'h-4/5 w-3/5 rounded-[50%]',
                    photo.guide === 'ear' && 'h-3/5 w-2/5 rounded-[45%_55%_50%_50%/40%_40%_60%_60%]')} />
                </div>
              </>
            )}
          </div>
          {quality[photo.key] && !quality[photo.key].ok && (
            <p className="flex items-center gap-1.5 text-sm text-scoring-average"><AlertTriangle className="h-4 w-4" /> {quality[photo.key].note} — consider retaking.</p>
          )}
          <div className="flex gap-2">
            {images[photo.key] ? (
              <Button variant="outline" onClick={() => retake(photo.key)} className="gap-2"><RefreshCw className="h-4 w-4" /> Retake</Button>
            ) : (
              <>
                <Button onClick={capture} disabled={!camReady} className="flex-1 gap-2"><Camera className="h-4 w-4" /> Capture</Button>
                <Button variant="outline" asChild>
                  <label className="cursor-pointer gap-2"><Upload className="h-4 w-4" /> Upload
                    <input type="file" accept="image/*" hidden onChange={onUpload} />
                  </label>
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      {step === reviewStep && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">Check every photo. Missing photos are allowed but lower the confidence.</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {PHOTO_STEPS.map((ps, i) => (
              <div key={ps.key} className="space-y-1">
                <button type="button" onClick={() => setStep(i + 1)} className="block w-full overflow-hidden rounded-xl border border-border bg-muted">
                  {images[ps.key] ? <img src={images[ps.key]} alt={ps.title} className="aspect-square w-full object-cover" />
                    : <div className="flex aspect-square items-center justify-center text-xs text-muted-foreground">{ps.optional ? 'Optional' : 'Missing'}</div>}
                </button>
                <p className="text-xs text-foreground">{ps.title}</p>
                {quality[ps.key] && !quality[ps.key].ok && <p className="text-[11px] text-scoring-average">{quality[ps.key].note}</p>}
              </div>
            ))}
          </div>
          <Button onClick={analyze} disabled={analyzing} className="h-11 w-full gap-2">
            {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanFace className="h-4 w-4" />}
            {analyzing ? 'Checking photos and answers…' : 'Analyze'}
          </Button>
        </div>
      )}

      <div className="flex justify-between gap-2">
        <Button variant="ghost" onClick={() => (step === 0 ? p.onCancel?.() : setStep(step - 1))} disabled={analyzing} className="gap-2">
          <ArrowLeft className="h-4 w-4" /> {step === 0 ? 'Cancel' : 'Back'}
        </Button>
        {step < reviewStep && (
          <Button onClick={() => setStep(step + 1)} className="gap-2">
            {photo && !images[photo.key] ? 'Skip' : 'Next'} <ArrowRight className="h-4 w-4" />
          </Button>
        )}
      </div>

      <p className="text-xs text-muted-foreground">AI screening support, not a diagnosis.</p>
    </div>
  );
};

export default LeprosyScreeningWizard;
