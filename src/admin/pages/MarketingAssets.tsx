import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Upload, Trash2, ExternalLink, Megaphone, Sparkles, Wand2, RefreshCw } from 'lucide-react';
import MarketingPagesSection from './MarketingPagesSection';

const KNOWN_ASSETS: { key: string; label: string; defaultSrc: string; hint: string }[] = [
  { key: 'marketed-by-logo.png', label: 'Marketed By Logo', defaultSrc: '', hint: 'Optional logo of the marketing partner brand, displayed alongside Medikno logo' },
  { key: 'medikno-logo.png', label: 'Brand Logo', defaultSrc: '/medikno-logo.png', hint: 'Minimal monogram logo for Medikno on transparent background' },
  { key: 'medikno-device-angle.png', label: 'Dermatoscope — Angle', defaultSrc: '/marketing/images/medikno-device-angle.png', hint: 'Premium product shot of the Medikno dermatoscope, 3/4 angle, studio lighting, soft shadow, white background' },
  { key: 'medikno-device-front.png', label: 'Dermatoscope — Front', defaultSrc: '/marketing/images/medikno-device-front.png', hint: 'Front-facing product shot of the Medikno dermatoscope, clinical white background' },
  { key: 'medikno-device-portrait.png', label: 'Dermatoscope — Portrait', defaultSrc: '/marketing/images/medikno-device-portrait.png', hint: 'Vertical hero shot of the Medikno dermatoscope, dramatic studio lighting' },
  { key: 'medikno-device-landscape.png', label: 'Dermatoscope — Landscape', defaultSrc: '/marketing/images/medikno-device-landscape.png', hint: 'Wide landscape product banner of the Medikno dermatoscope' },
  { key: 'medikno-device-stand.png', label: 'Dermatoscope — Stand', defaultSrc: '/marketing/images/medikno-device-stand.png', hint: 'Medikno dermatoscope resting on its charging stand on a clinic countertop' },
  { key: 'medikno-device.png', label: 'Dermatoscope — Default', defaultSrc: '/marketing/images/medikno-device.png', hint: 'Hero product image of the Medikno dermatoscope' },
  { key: 'medikno-doctor-consultation.png', label: 'Doctor Consultation', defaultSrc: '/marketing/images/medikno-doctor-consultation.png', hint: 'Dermatologist consulting a patient using the Medikno dermatoscope, warm clinic lighting, editorial style' },
  { key: 'medikno-patient-interaction.png', label: 'Patient Interaction', defaultSrc: '/marketing/images/medikno-patient-interaction.png', hint: 'Doctor and patient reviewing skin analysis on a tablet, soft natural light' },
  { key: 'clinic-integration.jpg', label: 'Clinic Integration', defaultSrc: '/marketing/images/clinic-integration.jpg', hint: 'Modern dermatology clinic reception with subtle Medikno branding' },
  { key: 'doctor-dashboard.jpg', label: 'Doctor Dashboard', defaultSrc: '/marketing/images/doctor-dashboard.jpg', hint: 'Dermatologist working on a clean EMR dashboard on a laptop, over-shoulder shot' },
  { key: 'india-tech.jpg', label: 'India Tech', defaultSrc: '/marketing/images/india-tech.jpg', hint: 'Editorial photo representing Indian healthtech innovation, modern and aspirational' },
  { key: 'safety-shield.jpg', label: 'Safety Shield', defaultSrc: '/marketing/images/safety-shield.jpg', hint: 'Conceptual image of data security and patient trust, abstract shield motif' },
  { key: 'skin-ai.jpg', label: 'Skin AI', defaultSrc: '/marketing/images/skin-ai.jpg', hint: 'Concept image of AI-assisted skin analysis, glowing overlay on skin texture, futuristic and clinical' },

  // ---- Feature images (used by the 8-pager and other brochures) ----
  { key: 'feature-dermatoscope.jpg', label: 'Feature · Dermatoscope', defaultSrc: '/marketing/images/feature-dermatoscope.jpg', hint: 'Editorial close-up of a dermatologist holding a sleek dermatoscope to patient skin, premium clinical photography, soft lighting, emerald accent' },
  { key: 'feature-emr-dermasheet.jpg', label: 'Feature · DermaSheet EMR', defaultSrc: '/marketing/images/feature-emr-dermasheet.jpg', hint: 'Over-shoulder shot of a doctor working on a clean modern dermatology EMR dashboard with patient chart, skin photos and scoring graphs on screen' },
  { key: 'feature-ai-cdss.jpg', label: 'Feature · AI / CDSS', defaultSrc: '/marketing/images/feature-ai-cdss.jpg', hint: 'Futuristic AI skin analysis concept — abstract glowing data overlay on facial skin, neural network lines, dark teal and emerald palette' },
  { key: 'feature-voice-scribe.jpg', label: 'Feature · Voice Scribe', defaultSrc: '/marketing/images/feature-voice-scribe.jpg', hint: 'Doctor dictating clinical notes via voice into a tablet, soundwave visualization overlay, modern clinic' },
  { key: 'feature-patient-app.jpg', label: 'Feature · Patient App', defaultSrc: '/marketing/images/feature-patient-app.jpg', hint: 'Smiling patient using a branded clinic mobile app showing appointments and skin photo journey, warm lifestyle photography' },
  { key: 'feature-social-content.jpg', label: 'Feature · Social Media Content Generator', defaultSrc: '/marketing/images/feature-social-content.jpg', hint: 'Flatlay of a smartphone showing an Instagram reel for a dermatology clinic with before-after results, hashtags, engagement icons, vibrant editorial flatlay' },
  { key: 'feature-marketing-crm.jpg', label: 'Feature · Marketing CRM & ROI', defaultSrc: '/marketing/images/feature-marketing-crm.jpg', hint: 'Modern marketing analytics dashboard on a laptop with UTM funnel, ROAS by channel and conversion charts for a healthcare clinic, clean UI' },
  { key: 'feature-billing-ops.jpg', label: 'Feature · Billing & Operations', defaultSrc: '/marketing/images/feature-billing-ops.jpg', hint: 'Clinic front desk generating a GST invoice on a tablet with a patient, modern minimal clinic interior, soft daylight' },
  { key: 'feature-inventory.jpg', label: 'Feature · Inventory Management', defaultSrc: '/marketing/images/feature-inventory.jpg', hint: 'Modern clinic inventory dashboard on a laptop with stock levels, barcode scanner and shelves of medical products in background' },
  { key: 'feature-patient-360.jpg', label: 'Feature · Patient 360° View', defaultSrc: '/marketing/images/feature-patient-360.jpg', hint: 'Patient 360 degree profile dashboard on a tablet showing timeline of visits, photos, prescriptions, labs and billing around a central patient avatar' },
  { key: 'feature-mis-reports.jpg', label: 'Feature · MIS Reports', defaultSrc: '/marketing/images/feature-mis-reports.jpg', hint: 'Modern executive MIS analytics dashboard on a laptop for a dermatology clinic with revenue line chart, branch comparison bar chart, KPI tiles and conversion funnel, clean minimal UI, soft blue and emerald accents' },
  { key: 'feature-multi-branch.jpg', label: 'Feature · Multi-Branch', defaultSrc: '/marketing/images/feature-multi-branch.jpg', hint: 'Multi-branch dermatology clinic chain — stylized India map with glowing branch pins connected by network lines, per-branch dashboard panels around it, dark teal and emerald editorial illustration' },
  { key: 'feature-hr-roster.jpg', label: 'Feature · HR & Roster', defaultSrc: '/marketing/images/feature-hr-roster.jpg', hint: 'HR and staff roster dashboard on a tablet for a healthcare clinic with color-coded shifts, attendance heatmap and payroll summary, soft daylight, clean minimal UI' },
  { key: 'feature-packages.jpg', label: 'Feature · Packages & Memberships', defaultSrc: '/marketing/images/feature-packages.jpg', hint: 'Aesthetic treatment packages and memberships dashboard on a tablet with package cards, wallet balance, membership tiers, set on a clinic counter with skincare products, soft warm light' },
];

const MAX_BYTES = 650 * 1024; // keep Supabase data-url uploads safely under request/body limits
const MAX_INPUT_BYTES = 25 * 1024 * 1024; // hard limit on raw uploads

interface OverrideRow {
  asset_key: string;
  data_url: string;
  content_type: string | null;
  size_bytes: number | null;
  updated_at: string;
}

const fileToDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

// Resize + compress an image File to fit under `maxBytes` (data-URL size).
const compressImage = async (
  file: File,
  maxBytes: number,
  initialMaxDim = 1400,
): Promise<{ dataUrl: string; contentType: string }> => {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    const dataUrl = await fileToDataUrl(file);
    return { dataUrl, contentType: file.type || 'image/png' };
  }

  let bitmap: any;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    const url = URL.createObjectURL(file);
    bitmap = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    }).finally(() => URL.revokeObjectURL(url));
  }

  const srcW = bitmap.width as number;
  const srcH = bitmap.height as number;
  const hasVisibleTransparency = (() => {
    if (file.type !== 'image/png' && file.type !== 'image/webp') return false;
    const probe = document.createElement('canvas');
    const sampleW = Math.min(80, srcW);
    const sampleH = Math.min(80, srcH);
    probe.width = sampleW;
    probe.height = sampleH;
    const ctx = probe.getContext('2d', { willReadFrequently: true });
    if (!ctx) return false;
    ctx.drawImage(bitmap, 0, 0, sampleW, sampleH);
    const pixels = ctx.getImageData(0, 0, sampleW, sampleH).data;
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] < 250) return true;
    }
    return false;
  })();
  const outType = hasVisibleTransparency ? 'image/png' : 'image/jpeg';

  let maxDim = Math.min(initialMaxDim, Math.max(srcW, srcH));
  let quality = 0.82;

  const render = (dim: number, q: number) => {
    const scale = Math.min(1, dim / Math.max(srcW, srcH));
    const w = Math.max(1, Math.round(srcW * scale));
    const h = Math.max(1, Math.round(srcH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h);
    return canvas.toDataURL(outType, q);
  };

  for (let attempt = 0; attempt < 16; attempt++) {
    const dataUrl = render(maxDim, quality);
    const bytes = Math.round((dataUrl.length * 3) / 4);
    if (bytes <= maxBytes) return { dataUrl, contentType: outType };
    if (outType === 'image/jpeg' && quality > 0.38) {
      quality = Math.max(0.38, quality - 0.08);
    } else {
      maxDim = Math.round(maxDim * 0.78);
    }
  }
  let finalDataUrl = render(maxDim, outType === 'image/jpeg' ? 0.38 : quality);
  while (Math.round((finalDataUrl.length * 3) / 4) > maxBytes && maxDim > 520) {
    maxDim = Math.round(maxDim * 0.82);
    finalDataUrl = render(maxDim, outType === 'image/jpeg' ? 0.38 : quality);
  }
  return { dataUrl: finalDataUrl, contentType: outType };
};

const urlToDataUrl = async (url: string): Promise<string> => {
  if (url.startsWith('data:')) return url;
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Could not load image URL (${res.status})`);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
};

const imageSrcToCompressedDataUrl = async (src: string, key: string) => {
  const dataUrl = await urlToDataUrl(src);
  const blob = await (await fetch(dataUrl)).blob();
  const file = new File([blob], key, { type: blob.type || 'image/png' });
  return compressImage(file, MAX_BYTES);
};

export default function MarketingAssets() {
  const { user, isSuperAdmin, loading: authLoading } = useAdminAuth();
  const { toast } = useToast();
  const [marketedByName, setMarketedByName] = useState('');
  const [marketedByAddress, setMarketedByAddress] = useState('');
  const [savingPartner, setSavingPartner] = useState(false);
  const [rows, setRows] = useState<OverrideRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  // AI dialog state
  const [aiOpen, setAiOpen] = useState(false);
  const [aiAsset, setAiAsset] = useState<{ key: string; label: string; defaultSrc: string; hint: string } | null>(null);
  const [aiMode, setAiMode] = useState<'generate' | 'edit'>('generate');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiPreview, setAiPreview] = useState<string | null>(null);
  const [aiSourceSrc, setAiSourceSrc] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const { data, error } = await (supabase as any)
      .from('marketing_assets')
      .select('asset_key, data_url, content_type, size_bytes, updated_at');
    if (error) {
      toast({ title: 'Failed to load overrides', description: error.message, variant: 'destructive' });
    }
    const dataRows = (data ?? []) as OverrideRow[];
    setRows(dataRows);
    
    // Extract partner co-branding text assets
    const nameRow = dataRows.find(r => r.asset_key === 'marketed-by-name.txt');
    const addrRow = dataRows.find(r => r.asset_key === 'marketed-by-address.txt');
    setMarketedByName(nameRow?.data_url || '');
    setMarketedByAddress(addrRow?.data_url || '');
    
    setLoading(false);
  };

  const savePartnerDetails = async () => {
    if (!isSuperAdmin) {
      toast({ title: 'Only Super Admins can save partner details', variant: 'destructive' });
      return;
    }
    setSavingPartner(true);
    try {
      await saveDataUrl('marketed-by-name.txt', marketedByName.trim(), 'text/plain');
      await saveDataUrl('marketed-by-address.txt', marketedByAddress.trim(), 'text/plain');
      toast({ title: 'Partner details saved successfully' });
      await load();
    } catch (e: any) {
      toast({ title: 'Failed to save details', description: e.message, variant: 'destructive' });
    } finally {
      setSavingPartner(false);
    }
  };

  useEffect(() => { load(); }, []);

  const overrideMap = useMemo(() => {
    const m = new Map<string, OverrideRow>();
    rows.forEach((r) => m.set(r.asset_key, r));
    return m;
  }, [rows]);

  const saveDataUrl = async (key: string, dataUrl: string, contentType = 'image/png') => {
    const sizeBytes = Math.round((dataUrl.length * 3) / 4);
    const { error } = await (supabase as any).from('marketing_assets').upsert({
      asset_key: key,
      data_url: dataUrl,
      content_type: contentType,
      size_bytes: sizeBytes,
      updated_by: user?.id,
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
  };

  const handleUpload = async (key: string, file: File) => {
    if (!isSuperAdmin) {
      toast({ title: 'Only Super Admins can update marketing assets', variant: 'destructive' });
      return;
    }
    if (file.size > MAX_INPUT_BYTES) {
      toast({
        title: 'File too large',
        description: `Max ${Math.round(MAX_INPUT_BYTES / 1024 / 1024)} MB. Yours: ${(file.size / 1024 / 1024).toFixed(1)} MB.`,
        variant: 'destructive',
      });
      return;
    }
    setUploadingKey(key);
    try {
      const { dataUrl, contentType } = await compressImage(file, MAX_BYTES);
      await saveDataUrl(key, dataUrl, contentType);
      const finalKb = Math.round((dataUrl.length * 3) / 4 / 1024);
      toast({ title: 'Uploaded', description: `${key} · ${finalKb} KB (auto-compressed)` });
      await load();
    } catch (e: any) {
      toast({ title: 'Upload failed', description: e.message, variant: 'destructive' });
    } finally {
      setUploadingKey(null);
    }
  };

  const handleReset = async (key: string) => {
    if (!isSuperAdmin) return;
    if (!confirm(`Reset "${key}" to the default image?`)) return;
    const { error } = await (supabase as any).from('marketing_assets').delete().eq('asset_key', key);
    if (error) {
      toast({ title: 'Reset failed', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Reset to default', description: key });
    await load();
  };

  const openAi = (
    asset: { key: string; label: string; defaultSrc: string; hint: string },
    mode: 'generate' | 'edit',
    currentSrc: string,
  ) => {
    setAiAsset(asset);
    setAiMode(mode);
    setAiPrompt(mode === 'generate' ? asset.hint : '');
    setAiPreview(null);
    setAiSourceSrc(currentSrc);
    setAiOpen(true);
  };

  const runAi = async () => {
    if (!aiAsset || !aiPrompt.trim()) return;
    setAiBusy(true);
    setAiPreview(null);
    try {
      let sourceImage: string | undefined;
      if (aiMode === 'edit' && aiSourceSrc) {
        sourceImage = await urlToDataUrl(aiSourceSrc);
      }
      const { data, error } = await supabase.functions.invoke('generate-marketing-asset', {
        body: { prompt: aiPrompt, mode: aiMode, sourceImage },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      const imageUrl = (data as any)?.imageUrl;
      if (!imageUrl) throw new Error('No image returned');
      setAiPreview(imageUrl);
    } catch (e: any) {
      toast({ title: 'AI generation failed', description: e.message, variant: 'destructive' });
    } finally {
      setAiBusy(false);
    }
  };

  const acceptAi = async () => {
    if (!aiAsset || !aiPreview) return;
    setAiBusy(true);
    try {
      const { dataUrl, contentType } = await imageSrcToCompressedDataUrl(aiPreview, aiAsset.key);
      await saveDataUrl(aiAsset.key, dataUrl, contentType);
      toast({ title: 'Saved AI image', description: aiAsset.key });
      setAiOpen(false);
      setAiPreview(null);
      await load();
    } catch (e: any) {
      toast({ title: 'Save failed', description: e.message, variant: 'destructive' });
    } finally {
      setAiBusy(false);
    }
  };

  if (authLoading) {
    return <div className="py-12 flex justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  }

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="sr-only">Marketing Assets</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Upload, generate, or edit marketing images with AI. Changes replace the defaults across the Marketing Hub, pitch deck, brochures and social posts.
          </p>
        </div>
        <Button variant="outline" asChild>
          <a href="/marketing/index.html" target="_blank" rel="noopener noreferrer">
            Open Marketing Hub <ExternalLink className="ml-2 h-4 w-4" />
          </a>
        </Button>
      </div>

      {!isSuperAdmin && (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="py-4 text-sm text-amber-900">
            Read-only view. Only Super Admins can upload, generate, or reset assets.
          </CardContent>
        </Card>
      )}

      {/* Partner / Marketed By Branding Card */}
      <Card className="border-primary/20 bg-primary/5">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" /> Co-Branding / Marketed By Details
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Optional: Add a marketing partner. If provided, brochures will display dual logos and "Marketed by: [Name], [Address]". If left blank, these sections are hidden.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="partner-name" className="text-xs font-semibold">Marketed By Company Name</Label>
              <Input
                id="partner-name"
                value={marketedByName}
                onChange={(e) => setMarketedByName(e.target.value)}
                placeholder="e.g. Acme Pharma Pvt Ltd"
                disabled={!isSuperAdmin || savingPartner}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="partner-address" className="text-xs font-semibold">Marketed By Address</Label>
              <Input
                id="partner-address"
                value={marketedByAddress}
                onChange={(e) => setMarketedByAddress(e.target.value)}
                placeholder="e.g. 123 Health Street, Tech Park, Bangalore - 560001"
                disabled={!isSuperAdmin || savingPartner}
                className="h-9 text-xs"
              />
            </div>
          </div>
          <Button
            size="sm"
            onClick={savePartnerDetails}
            disabled={!isSuperAdmin || savingPartner}
            className="w-full sm:w-auto"
          >
            {savingPartner && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
            Save Partner Details
          </Button>
        </CardContent>
      </Card>

      {loading ? (
        <div className="p-8 flex justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {KNOWN_ASSETS.map((asset) => {
            const { key, label, defaultSrc } = asset;
            const override = overrideMap.get(key);
            const currentSrc = override?.data_url ?? defaultSrc;
            return (
              <Card key={key}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center justify-between gap-2">
                    <span className="truncate">{label}</span>
                    {override && <span className="text-xs px-2 py-0.5 rounded bg-emerald-100 text-emerald-700">Custom</span>}
                  </CardTitle>
                  <p className="text-xs text-muted-foreground font-mono truncate">{key}</p>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="h-32 bg-muted rounded-md flex items-center justify-center overflow-hidden border">
                    {currentSrc ? (
                      <img src={currentSrc} alt={label} className="max-h-full max-w-full object-contain" />
                    ) : (
                      <span className="text-xs text-muted-foreground">No image uploaded</span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      size="sm"
                      variant="default"
                      className="bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:opacity-90 text-white"
                      disabled={!isSuperAdmin}
                      onClick={() => openAi(asset, 'generate', currentSrc)}
                    >
                      <Sparkles className="h-3.5 w-3.5 mr-1" /> Generate AI
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!isSuperAdmin}
                      onClick={() => openAi(asset, 'edit', currentSrc)}
                    >
                      <Wand2 className="h-3.5 w-3.5 mr-1" /> Edit with AI
                    </Button>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor={`file-${key}`} className="text-xs">Or upload manually (auto-compressed, up to 25 MB)</Label>
                    <Input
                      id={`file-${key}`}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      disabled={!isSuperAdmin || uploadingKey === key}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUpload(key, f);
                        e.currentTarget.value = '';
                      }}
                    />
                    <div className="flex gap-2 pt-1 min-h-[24px]">
                      {uploadingKey === key && (
                        <span className="text-xs flex items-center gap-1 text-muted-foreground">
                          <Loader2 className="h-3 w-3 animate-spin" /> Uploading…
                        </span>
                      )}
                      {override && uploadingKey !== key && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive h-7 px-2"
                          onClick={() => handleReset(key)}
                          disabled={!isSuperAdmin}
                        >
                          <Trash2 className="h-3 w-3 mr-1" /> Reset to default
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <div className="pt-4 border-t">
        <div className="mb-4">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Megaphone className="h-5 w-5" /> Marketing Pages & Brochures
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Preview, generate or edit any marketing page (pitch deck, brochures, social posts) with AI. Saved changes go live instantly on the Marketing Hub.
          </p>
        </div>
        <MarketingPagesSection
          overrideMap={overrideMap as any}
          onReload={load}
          isSuperAdmin={isSuperAdmin}
          userId={user?.id}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Upload className="h-4 w-4" /> How it works
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p><b>Generate AI</b> creates a fresh image from your prompt. <b>Edit with AI</b> uses the current image as a base and applies your changes (e.g. "make the background cream instead of white"). Powered by Gemini 2.5 Flash Image.</p>
          <p>Files are compressed before saving in <code>marketing_assets</code>. Marketing pages always replace matching public filenames with your latest uploaded image.</p>
        </CardContent>
      </Card>

      {/* AI Dialog */}
      <Dialog open={aiOpen} onOpenChange={(o) => { if (!aiBusy) setAiOpen(o); }}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {aiMode === 'generate' ? <Sparkles className="h-5 w-5 text-violet-600" /> : <Wand2 className="h-5 w-5 text-sky-600" />}
              {aiMode === 'generate' ? 'Generate with AI' : 'Edit with AI'} — {aiAsset?.label}
            </DialogTitle>
            <DialogDescription>
              {aiMode === 'generate'
                ? 'Describe the image you want. Be specific about style, mood, framing and colors.'
                : 'Describe the changes to apply to the current image. The AI will keep the rest intact.'}
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-xs uppercase tracking-wider text-muted-foreground">
                {aiMode === 'edit' ? 'Current image' : 'Reference (current)'}
              </Label>
              <div className="aspect-square bg-muted rounded-md border flex items-center justify-center overflow-hidden">
                {aiSourceSrc && <img src={aiSourceSrc} alt="current" className="max-h-full max-w-full object-contain" />}
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-xs uppercase tracking-wider text-muted-foreground">AI preview</Label>
              <div className="aspect-square bg-muted rounded-md border flex items-center justify-center overflow-hidden">
                {aiBusy ? (
                  <div className="flex flex-col items-center gap-2 text-muted-foreground text-sm">
                    <Loader2 className="h-6 w-6 animate-spin" />
                    Generating…
                  </div>
                ) : aiPreview ? (
                  <img src={aiPreview} alt="preview" className="max-h-full max-w-full object-contain" />
                ) : (
                  <div className="text-muted-foreground text-sm px-4 text-center">
                    No preview yet. Write a prompt and click {aiMode === 'generate' ? 'Generate' : 'Apply edit'}.
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="ai-prompt">Prompt</Label>
            <Textarea
              id="ai-prompt"
              rows={4}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder={
                aiMode === 'generate'
                  ? 'e.g. Premium product shot of the Medikno dermatoscope, 3/4 angle, soft studio light, white background.'
                  : 'e.g. Make the background a soft cream tone, brighten the device, add a subtle green accent glow.'
              }
              disabled={aiBusy}
            />
            <p className="text-xs text-muted-foreground">
              Tip: mention brand palette (white, navy, emerald), framing (3/4 angle, hero shot), and lighting (studio, soft natural).
            </p>
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="ghost" onClick={() => setAiOpen(false)} disabled={aiBusy}>Cancel</Button>
            <Button variant="outline" onClick={runAi} disabled={aiBusy || !aiPrompt.trim()}>
              {aiBusy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
              {aiPreview ? 'Regenerate' : (aiMode === 'generate' ? 'Generate' : 'Apply edit')}
            </Button>
            <Button
              onClick={acceptAi}
              disabled={!aiPreview || aiBusy}
              className="bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:opacity-90 text-white"
            >
              <Sparkles className="h-4 w-4 mr-2" /> Save as {aiAsset?.key}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
