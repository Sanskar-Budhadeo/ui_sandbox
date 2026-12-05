import { useState, useEffect } from 'react';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Sparkles, Image as ImageIcon, Save, Loader2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BulkProgressDialog } from '@/components/shared/BulkProgressDialog';
import { MessageCircle } from 'lucide-react';
import { ClinicVideoPanel } from '@/components/marketing/ClinicVideoPanel';

type Platform = 'instagram' | 'facebook' | 'linkedin' | 'youtube';
const ALL_PLATFORMS: Platform[] = ['instagram', 'facebook', 'linkedin', 'youtube'];

interface GeneratedDraft {
  title?: string;
  primary_caption?: string;
  hashtags?: string[];
  alt_text?: string;
  image_prompt?: string;
  platform_variants?: Record<string, any>;
  classification?: 'general_wellness' | 'medical_claim' | 'before_after';
  classification_reason?: string;
  disclaimer?: string;
  requires_approval?: boolean;
}

export default function ComposePost() {
  const { clinicId, clinic } = useClinicAdminAuth();
  const navigate = useNavigate();
  const [topic, setTopic] = useState('');
  const [tone, setTone] = useState('educational');
  const [procedureName, setProcedureName] = useState('');
  const [language, setLanguage] = useState('en');
  const [platforms, setPlatforms] = useState<Platform[]>(['instagram', 'facebook']);
  const [extraContext, setExtraContext] = useState('');
  const [generating, setGenerating] = useState(false);
  const [generatingImage, setGeneratingImage] = useState(false);
  const [draft, setDraft] = useState<GeneratedDraft | null>(null);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [waProgress, setWaProgress] = useState<{ pct: number; label: string } | null>(null);

  const [igEnabled, setIgEnabled] = useState(false);
  const [reelUrl, setReelUrl] = useState('');
  const [posting, setPosting] = useState(false);
  useEffect(() => {
    if (!clinicId) return;
    supabase.from('clinic_entitlements' as any).select('enabled').eq('clinic_id', clinicId).eq('feature_key', 'instagram').maybeSingle()
      .then(({ data }: any) => setIgEnabled(!!data?.enabled));
  }, [clinicId]);

  const handlePostInstagram = async () => {
    if (!clinicId || (!imageDataUrl && !reelUrl)) return;
    setPosting(true);
    try {
      const { data, error } = await supabase.functions.invoke('post-instagram', {
        body: {
          clinic_id: clinicId, video_url: reelUrl || undefined, image_data_url: reelUrl ? undefined : imageDataUrl,
          caption: [draft?.primary_caption, (draft?.hashtags || []).join(' ')].filter(Boolean).join('\n\n'),
        },
      });
      if (error || !data?.success) throw new Error(data?.error || error?.message || 'Post failed');
      toast.success(reelUrl ? 'Reel posted to Instagram' : 'Poster posted to Instagram');
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setPosting(false);
    }
  };

  const handleSendWhatsApp = async () => {
    if (!clinicId || !imageDataUrl) return;
    if (!window.confirm('Send this poster on WhatsApp to all patients of this clinic?')) return;
    let offset = 0, imageUrl: string | undefined, sent = 0, failed = 0;
    setWaProgress({ pct: 0, label: 'Starting…' });
    try {
      for (;;) {
        const { data, error } = await supabase.functions.invoke('send-poster-whatsapp', {
          body: {
            clinic_id: clinicId, offset, image_url: imageUrl,
            image_data_url: imageUrl ? undefined : imageDataUrl,
            caption: [draft?.primary_caption, (draft?.hashtags || []).join(' ')].filter(Boolean).join('\n\n'),
          },
        });
        if (error || !data?.success) throw new Error(data?.error || error?.message || 'Send failed');
        imageUrl = data.image_url; offset = data.next_offset; sent += data.sent; failed += data.failed;
        setWaProgress({ pct: data.total ? (offset / data.total) * 100 : 100, label: `${sent} sent · ${failed} failed` });
        if (data.done) break;
      }
      toast.success(`Poster sent to ${sent} patients${failed ? ` (${failed} failed)` : ''}`);
    } catch (e: any) {
      toast.error(`${e.message} — ${sent} sent before stopping`);
    } finally {
      setWaProgress(null);
    }
  };

  const togglePlatform = (p: Platform) =>
    setPlatforms((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]));

  const handleGenerate = async () => {
    if (!topic.trim()) return toast.error('Please enter a topic');
    if (platforms.length === 0) return toast.error('Pick at least one platform');
    setGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('mkt-studio-generate-post', {
        body: {
          topic,
          tone,
          language,
          procedureName: procedureName || undefined,
          platforms,
          clinicName: clinic?.clinic_name,
          extraContext: extraContext || undefined,
        },
      });
      if (error) throw error;
      setDraft(data as GeneratedDraft);
      toast.success('Draft generated');
    } catch (e: any) {
      toast.error(e.message ?? 'Failed to generate');
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateImage = async () => {
    if (!draft?.image_prompt) return toast.error('Generate the post first');
    setGeneratingImage(true);
    try {
      const { data, error } = await supabase.functions.invoke('mkt-studio-generate-image', {
        body: { prompt: draft.image_prompt, size: '1024x1024' },
      });
      if (error) throw error;
      setImageDataUrl(data.data_url);
      toast.success('Image generated');
    } catch (e: any) {
      toast.error(e.message ?? 'Image generation failed');
    } finally {
      setGeneratingImage(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!clinicId || !draft) return;
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const requiresApproval = !!draft.requires_approval;
      const { data: post, error } = await supabase
        .from('mkt_studio_posts')
        .insert({
          clinic_id: clinicId,
          title: draft.title ?? topic.slice(0, 80),
          topic,
          tone,
          language,
          primary_caption: draft.primary_caption,
          hashtags: draft.hashtags ?? [],
          alt_text: draft.alt_text,
          platform_variants: draft.platform_variants ?? {},
          platforms,
          classification: draft.classification ?? 'general_wellness',
          requires_approval: requiresApproval,
          status: requiresApproval ? 'pending_approval' : 'draft',
          ai_model: 'google/gemini-3.7-flash',
          ai_prompt: { topic, tone, procedureName, language, extraContext },
          created_by: user?.id,
        })
        .select('id')
        .single();
      if (error) throw error;

      if (imageDataUrl && post) {
        await supabase.from('mkt_studio_post_media').insert({
          post_id: post.id,
          clinic_id: clinicId,
          media_type: 'image',
          url: imageDataUrl,
          source: 'ai_imagegen',
          position: 0,
        });
      }
      toast.success(requiresApproval ? 'Saved for approval' : 'Draft saved');
      navigate('..');
    } catch (e: any) {
      toast.error(e.message ?? 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const classificationColor =
    draft?.classification === 'general_wellness'
      ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
      : 'bg-amber-100 text-amber-700 border-amber-200';

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Left: input form */}
      <Card className="border-border/60">
        <CardContent className="p-6 space-y-4">
          <div>
            <Label htmlFor="topic">Topic *</Label>
            <Input
              id="topic"
              placeholder="e.g. Benefits of HydraFacial for acne-prone skin"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Tone</Label>
              <Select value={tone} onValueChange={setTone}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="educational">Educational</SelectItem>
                  <SelectItem value="promotional">Promotional</SelectItem>
                  <SelectItem value="testimonial">Testimonial</SelectItem>
                  <SelectItem value="myth-busting">Myth-busting</SelectItem>
                  <SelectItem value="seasonal">Seasonal</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Language</Label>
              <Select value={language} onValueChange={setLanguage}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="en">English</SelectItem>
                  <SelectItem value="hi">Hindi</SelectItem>
                  <SelectItem value="hi-en">Hinglish</SelectItem>
                  <SelectItem value="mr">Marathi</SelectItem>
                  <SelectItem value="ta">Tamil</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="procedure">Procedure / treatment (optional)</Label>
            <Input
              id="procedure"
              placeholder="e.g. PRP for hair loss"
              value={procedureName}
              onChange={(e) => setProcedureName(e.target.value)}
            />
          </div>

          <div>
            <Label>Target platforms</Label>
            <div className="flex flex-wrap gap-2 mt-2">
              {ALL_PLATFORMS.map((p) => (
                <button
                  type="button"
                  key={p}
                  onClick={() => togglePlatform(p)}
                  className={`px-3 py-1.5 rounded-full text-sm border capitalize transition-colors ${
                    platforms.includes(p)
                      ? 'bg-category-cosmetic text-white border-category-cosmetic'
                      : 'bg-background border-border hover:border-category-cosmetic'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label htmlFor="extra">Extra context (optional)</Label>
            <Textarea
              id="extra"
              placeholder="Promo code, event date, audience focus..."
              value={extraContext}
              onChange={(e) => setExtraContext(e.target.value)}
              rows={3}
            />
          </div>

          <Button onClick={handleGenerate} disabled={generating} className="w-full">
            {generating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Sparkles className="h-4 w-4 mr-2" />}
            Generate with AI
          </Button>
          {clinicId && <ClinicVideoPanel key={clinicId} clinicId={clinicId} initialPrompt={topic} image={imageDataUrl} onReady={setReelUrl} />}
        </CardContent>
      </Card>

      {/* Right: draft preview */}
      <Card className="border-border/60">
        <CardContent className="p-6 space-y-4">
          {!draft && (
            <div className="text-center py-16 text-muted-foreground">
              <Sparkles className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">Your AI-generated draft will appear here.</p>
            </div>
          )}

          {draft && (
            <>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <Badge variant="outline" className={classificationColor}>
                  {draft.classification === 'general_wellness' ? (
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                  ) : (
                    <AlertTriangle className="h-3 w-3 mr-1" />
                  )}
                  {draft.classification?.replace('_', ' ')}
                </Badge>
                {draft.requires_approval && (
                  <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                    Requires approval
                  </Badge>
                )}
              </div>

              {draft.classification_reason && (
                <p className="text-xs text-muted-foreground italic">{draft.classification_reason}</p>
              )}

              <div>
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">Caption</Label>
                <Textarea
                  rows={8}
                  value={draft.primary_caption ?? ''}
                  onChange={(e) => setDraft({ ...draft, primary_caption: e.target.value })}
                />
              </div>

              <div>
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">Hashtags</Label>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {(draft.hashtags ?? []).map((h) => (
                    <Badge key={h} variant="secondary" className="text-xs">
                      #{h.replace(/^#/, '')}
                    </Badge>
                  ))}
                </div>
              </div>

              {draft.disclaimer && (
                <div className="rounded-md bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                  <strong>Disclaimer:</strong> {draft.disclaimer}
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs uppercase tracking-wide text-muted-foreground">Image</Label>
                  <Button size="sm" variant="outline" onClick={handleGenerateImage} disabled={generatingImage}>
                    {generatingImage ? (
                      <Loader2 className="h-3 w-3 mr-1.5 animate-spin" />
                    ) : (
                      <ImageIcon className="h-3 w-3 mr-1.5" />
                    )}
                    {imageDataUrl ? 'Regenerate' : 'Generate image'}
                  </Button>
                </div>
                {imageDataUrl ? (
                  <img src={imageDataUrl} alt={draft.alt_text ?? ''} className="rounded-lg w-full border border-border" />
                ) : (
                  <div className="rounded-lg border border-dashed border-border h-48 flex items-center justify-center text-xs text-muted-foreground">
                    No image yet
                  </div>
                )}
              </div>

              {imageDataUrl && (
                <Button variant="outline" onClick={handleSendWhatsApp} disabled={!!waProgress} className="w-full">
                  <MessageCircle className="h-4 w-4 mr-2" /> Send poster on WhatsApp to all patients
                </Button>
              )}
              {igEnabled && (
                <div className="space-y-2 rounded-lg border border-border p-3">
                  <Label className="text-xs uppercase tracking-wide text-muted-foreground">Instagram</Label>
                  <Input value={reelUrl} onChange={(e) => setReelUrl(e.target.value)} placeholder="Reel video link (optional, https://…mp4) — leave empty to post the poster" />
                  <Button variant="outline" onClick={handlePostInstagram} disabled={posting || (!imageDataUrl && !reelUrl)} className="w-full">
                    {posting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <ImageIcon className="h-4 w-4 mr-2" />}
                    {reelUrl ? 'Post reel to Instagram' : 'Post poster to Instagram'}
                  </Button>
                </div>
              )}
              <BulkProgressDialog open={!!waProgress} title="Sending poster on WhatsApp" progress={waProgress?.pct} label={waProgress?.label} />
              <Button onClick={handleSaveDraft} disabled={saving} className="w-full">
                {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                {draft.requires_approval ? 'Submit for approval' : 'Save draft'}
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
