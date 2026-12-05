import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Sparkles, Wand2, RefreshCw, ExternalLink, Trash2, Download, FileText, Code2, Eye } from 'lucide-react';

export type MarketingPage = {
  key: string;          // basename, e.g. 'pitch-deck.html'
  label: string;
  href: string;         // route to preview, e.g. '/marketing/pitch-deck.html'
  format: string;       // 'A4', '16:9 deck', etc — guides AI
  category: 'Decks' | 'Brochures' | 'Social' | 'Hub';
};

export const MARKETING_PAGES: MarketingPage[] = [
  { key: 'pitch-deck.html', label: 'Pitch Deck (12 slides)', href: '/marketing/pitch-deck.html', format: '16:9 deck, multiple slide sections', category: 'Decks' },
  { key: 'sales-pitch-2slide.html', label: '2-Slide Sales Pitch', href: '/marketing/sales-pitch-2slide.html', format: '16:9, 2 slides, doctor pitch, no pricing', category: 'Decks' },
  { key: 'social-posts.html', label: 'Social Posts', href: '/marketing/social-posts.html', format: 'Instagram square + story posts', category: 'Social' },
  { key: 'index.html', label: 'Marketing Hub Index', href: '/marketing/index.html', format: 'Asset hub landing page', category: 'Hub' },
  // Dermatologist brochures
  { key: 'derm-one-pager.html', label: 'Derm One-Pager', href: '/marketing/brochures/derm-one-pager.html', format: 'A4 portrait, 1 page', category: 'Brochures' },
  { key: 'derm-two-pager.html', label: 'Derm Two-Pager', href: '/marketing/brochures/derm-two-pager.html', format: 'A4 portrait, 2 pages', category: 'Brochures' },
  { key: 'derm-tri-fold.html', label: 'Derm Tri-Fold', href: '/marketing/brochures/derm-tri-fold.html', format: 'A4 landscape, 6 panels', category: 'Brochures' },
  { key: 'derm-multi-fold.html', label: 'Derm Multi-Fold', href: '/marketing/brochures/derm-multi-fold.html', format: 'A3 landscape, 8 panels', category: 'Brochures' },
  // Other brochures
  { key: 'medikno-one-pager.html', label: 'Medikno One-Pager', href: '/marketing/brochures/medikno-one-pager.html', format: 'A4 portrait, 1 page', category: 'Brochures' },
  { key: 'medikno-bi-fold.html', label: 'Medikno Bi-Fold', href: '/marketing/brochures/medikno-bi-fold.html', format: 'A4 landscape, 4 panels', category: 'Brochures' },
  { key: 'medikno-tri-fold.html', label: 'Medikno Tri-Fold', href: '/marketing/brochures/medikno-tri-fold.html', format: 'A4 landscape, 6 panels', category: 'Brochures' },
  { key: 'medikno-device-brochure.html', label: 'Dermatoscope Brochure', href: '/marketing/brochures/medikno-device-brochure.html', format: 'A4 portrait, product brochure', category: 'Brochures' },
  { key: 'medikno-workflow-brochure.html', label: 'Workflow Brochure', href: '/marketing/brochures/medikno-workflow-brochure.html', format: 'A4 portrait, workflow brochure', category: 'Brochures' },
  { key: 'risk-professional-brochure.html', label: 'Risk Professional Brochure', href: '/marketing/brochures/risk-professional-brochure.html', format: 'A4 portrait', category: 'Brochures' },
  { key: 'one-pager-brochure.html', label: 'Generic One-Pager', href: '/marketing/brochures/one-pager-brochure.html', format: 'A4 portrait', category: 'Brochures' },
  { key: 'bi-fold-brochure.html', label: 'Generic Bi-Fold', href: '/marketing/brochures/bi-fold-brochure.html', format: 'A4 landscape', category: 'Brochures' },
  { key: 'tri-fold-brochure.html', label: 'Generic Tri-Fold', href: '/marketing/brochures/tri-fold-brochure.html', format: 'A4 landscape', category: 'Brochures' },
  { key: 'standee-banner.html', label: 'Standee Banner', href: '/marketing/brochures/standee-banner.html', format: 'Vertical standee', category: 'Brochures' },
  { key: 'standee-banner-2x5.html', label: 'Standee Banner 2x5', href: '/marketing/brochures/standee-banner-2x5.html', format: '2x5 ft standee', category: 'Brochures' },
];

const htmlToDataUrl = (html: string) =>
  'data:text/html;base64,' + btoa(unescape(encodeURIComponent(html)));

const dataUrlToHtml = (dataUrl: string): string => {
  try {
    const idx = dataUrl.indexOf('base64,');
    if (idx === -1) return '';
    return decodeURIComponent(escape(atob(dataUrl.slice(idx + 7))));
  } catch { return ''; }
};

// Inject a <base href> so that relative paths (../images/foo.jpg, ./assets/logo.png)
// resolve against the brochure's real directory when previewed via srcDoc.
// Without this, all relative images break in the preview iframes.
const withBaseHref = (html: string, pageHref: string): string => {
  if (!html) return html;
  // Compute directory of the page, e.g. /marketing/brochures/derm-8-pager.html -> /marketing/brochures/
  const dir = pageHref.replace(/[^/]*$/, '');
  const absDir = window.location.origin + dir;
  const baseTag = `<base href="${absDir}">`;
  // If a <base> already exists, replace it; otherwise insert right after <head>
  if (/<base\b[^>]*>/i.test(html)) {
    return html.replace(/<base\b[^>]*>/i, baseTag);
  }
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (m) => m + baseTag);
  }
  // No <head> — prepend a minimal one
  return baseTag + html;
};

type AssetOverride = { data_url: string; content_type: string | null; updated_at: string };

const isImageOverride = (row?: AssetOverride) => {
  if (!row?.data_url) return false;
  const type = (row.content_type || '').toLowerCase();
  return type.startsWith('image/') || row.data_url.startsWith('data:image/') || /^https?:\/\//i.test(row.data_url);
};

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const withAssetOverrides = (html: string, overrides: Map<string, AssetOverride>) => {
  let next = html;
  overrides.forEach((row, key) => {
    if (!isImageOverride(row)) return;
    const safeKey = escapeRegExp(key);
    next = next.replace(new RegExp(`(<img\\b(?=[^>]*\\bdata-marketing-asset=(['"])${safeKey}\\2)(?![^>]*\\bsrc=)[^>]*)(>)`, 'gi'), `$1 src="${row.data_url}"$3`);
    next = next.replace(new RegExp(`(src|href)=(['"])[^'"]*${safeKey}(?:[?#][^'"]*)?\\2`, 'gi'), `$1=$2${row.data_url}$2`);
    next = next.replace(new RegExp(`url\\((['"]?)[^)'"]*${safeKey}(?:[?#][^)'"]*)?\\1\\)`, 'gi'), `url("${row.data_url}")`);
  });
  // Strip any remaining /marketing/images/* references that have no uploaded
  // override — brochures should ONLY render admin-uploaded images, never the
  // /public folder fallbacks.
  next = next.replace(/<img\b[^>]*\bsrc=(['"])[^'"]*\/?marketing\/images\/[^'"]*\1[^>]*>/gi, '');
  next = next.replace(/url\((['"]?)[^)'"]*\/?marketing\/images\/[^)'"]*\1\)/gi, 'none');
  return next;
};

const withPreviewAssets = (html: string, pageHref: string, overrides: Map<string, AssetOverride>) =>
  withBaseHref(withAssetOverrides(html, overrides), pageHref);

interface Props {
  overrideMap: Map<string, { data_url: string; content_type: string | null; updated_at: string }>;
  onReload: () => void;
  isSuperAdmin: boolean;
  userId?: string;
}

export default function MarketingPagesSection({ overrideMap, onReload, isSuperAdmin, userId }: Props) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState<MarketingPage | null>(null);
  const [mode, setMode] = useState<'generate' | 'edit'>('edit');
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);

  // Manual code editor state
  const [codeOpen, setCodeOpen] = useState(false);
  const [codePage, setCodePage] = useState<MarketingPage | null>(null);
  const [codeHtml, setCodeHtml] = useState('');
  const [codeLoading, setCodeLoading] = useState(false);
  const [codeSaving, setCodeSaving] = useState(false);
  const [codePreviewKey, setCodePreviewKey] = useState(0);

  const grouped = MARKETING_PAGES.reduce<Record<string, MarketingPage[]>>((acc, p) => {
    (acc[p.category] ||= []).push(p); return acc;
  }, {});

  const assetVersion = Array.from(overrideMap.values()).map((row) => row.updated_at).join('|');

  const openDialog = (p: MarketingPage, m: 'generate' | 'edit') => {
    setPage(p); setMode(m); setPrompt(''); setPreviewHtml(null); setOpen(true);
  };

  const openCodeEditor = async (p: MarketingPage) => {
    setCodePage(p); setCodeOpen(true); setCodeLoading(true); setCodeHtml('');
    try {
      const html = await fetchCurrentHtml(p);
      setCodeHtml(html);
      setCodePreviewKey((k) => k + 1);
    } catch (e: any) {
      toast({ title: 'Could not load HTML', description: e.message, variant: 'destructive' });
    } finally { setCodeLoading(false); }
  };

  const saveCode = async () => {
    if (!codePage || !codeHtml.trim()) return;
    setCodeSaving(true);
    try {
      const dataUrl = htmlToDataUrl(codeHtml);
      const sizeBytes = new Blob([codeHtml]).size;
      const { error } = await (supabase as any).from('marketing_assets').upsert({
        asset_key: codePage.key,
        data_url: dataUrl,
        content_type: 'text/html',
        size_bytes: sizeBytes,
        updated_by: userId,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      toast({ title: 'Saved — live on marketing site', description: codePage.key });
      setCodeOpen(false);
      onReload();
    } catch (e: any) {
      toast({ title: 'Save failed', description: e.message, variant: 'destructive' });
    } finally { setCodeSaving(false); }
  };


  const fetchCurrentHtml = async (p: MarketingPage): Promise<string> => {
    const override = overrideMap.get(p.key);
    if (override?.data_url?.includes('base64,') && (override.content_type || '').includes('html')) {
      return dataUrlToHtml(override.data_url);
    }
    // Fetch the static file (force raw via ?preview=raw so the loader doesn't recurse)
    const res = await fetch(p.href + '?preview=raw', { cache: 'no-store' });
    return res.text();
  };

  const runAi = async () => {
    if (!page || !prompt.trim()) return;
    setBusy(true); setPreviewHtml(null);
    try {
      const currentHtml = mode === 'edit' ? await fetchCurrentHtml(page) : undefined;
      const { data, error } = await supabase.functions.invoke('generate-marketing-html', {
        body: { prompt, mode, currentHtml, pageLabel: page.label, format: page.format },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      const html = (data as any)?.html as string;
      if (!html) throw new Error('No HTML returned');
      setPreviewHtml(html);
    } catch (e: any) {
      toast({ title: 'AI failed', description: e.message, variant: 'destructive' });
    } finally { setBusy(false); }
  };

  const save = async () => {
    if (!page || !previewHtml) return;
    setBusy(true);
    try {
      const dataUrl = htmlToDataUrl(previewHtml);
      const sizeBytes = new Blob([previewHtml]).size;
      const { error } = await (supabase as any).from('marketing_assets').upsert({
        asset_key: page.key,
        data_url: dataUrl,
        content_type: 'text/html',
        size_bytes: sizeBytes,
        updated_by: userId,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      toast({ title: 'Saved — live on marketing site', description: page.key });
      setOpen(false); setPreviewHtml(null);
      onReload();
    } catch (e: any) {
      toast({ title: 'Save failed', description: e.message, variant: 'destructive' });
    } finally { setBusy(false); }
  };

  const download = () => {
    if (!page || !previewHtml) return;
    const blob = new Blob([previewHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = page.key;
    a.click();
    URL.revokeObjectURL(url);
  };

  const reset = async (p: MarketingPage) => {
    if (!isSuperAdmin) return;
    if (!confirm(`Remove AI override for "${p.label}" and restore the original page?`)) return;
    const { error } = await (supabase as any).from('marketing_assets').delete().eq('asset_key', p.key);
    if (error) { toast({ title: 'Reset failed', description: error.message, variant: 'destructive' }); return; }
    toast({ title: 'Restored original', description: p.key });
    onReload();
  };

  return (
    <div className="space-y-6">
      {Object.entries(grouped).map(([cat, pages]) => (
        <div key={cat} className="space-y-3">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <FileText className="h-4 w-4" /> {cat}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {pages.map((p) => {
              const override = overrideMap.get(p.key);
              const isHtmlOverride = (override?.content_type || '').includes('html');
              return (
                <Card key={p.key} className="flex flex-col">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center justify-between gap-2">
                      <span className="truncate">{p.label}</span>
                      {isHtmlOverride && <span className="text-xs px-2 py-0.5 rounded bg-violet-100 text-violet-700">AI Edited</span>}
                    </CardTitle>
                    <p className="text-xs text-muted-foreground font-mono truncate">{p.key}</p>
                  </CardHeader>
                  <CardContent className="space-y-3 flex-1 flex flex-col">
                    <div className="h-32 bg-muted rounded-md border overflow-hidden relative">
                      <iframe
                        key={`${p.key}-${assetVersion}`}
                        src={`${p.href}?preview=raw&assets=${encodeURIComponent(assetVersion)}`}
                        title={p.label}
                        className="border-0 absolute"
                        style={{ width: '1280px', height: '720px', transform: 'scale(0.235)', transformOrigin: 'top left', pointerEvents: 'none' }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">{p.format}</p>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        size="sm"
                        className="bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:opacity-90 text-white"
                        disabled={!isSuperAdmin}
                        onClick={() => openDialog(p, 'generate')}
                      >
                        <Sparkles className="h-3.5 w-3.5 mr-1" /> Generate AI
                      </Button>
                      <Button size="sm" variant="outline" disabled={!isSuperAdmin} onClick={() => openDialog(p, 'edit')}>
                        <Wand2 className="h-3.5 w-3.5 mr-1" /> Edit with AI
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        className="col-span-2"
                        disabled={!isSuperAdmin}
                        onClick={() => openCodeEditor(p)}
                      >
                        <Code2 className="h-3.5 w-3.5 mr-1" /> Edit Code Manually
                      </Button>
                    </div>
                    <div className="flex items-center justify-between mt-auto pt-1">
                      <Button size="sm" variant="ghost" asChild>
                        <a href={p.href} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-3 w-3 mr-1" /> Open live
                        </a>
                      </Button>
                      {isHtmlOverride && (
                        <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => reset(p)}>
                          <Trash2 className="h-3 w-3 mr-1" /> Reset
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      ))}

      <Dialog open={open} onOpenChange={(o) => { if (!busy) setOpen(o); }}>
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {mode === 'generate' ? <Sparkles className="h-5 w-5 text-violet-600" /> : <Wand2 className="h-5 w-5 text-sky-600" />}
              {mode === 'generate' ? 'Generate new content' : 'Edit with AI'} — {page?.label}
            </DialogTitle>
            <DialogDescription>
              {mode === 'generate'
                ? 'Describe the page you want. AI will generate a complete branded HTML document.'
                : 'Describe the changes you want. AI will edit the current HTML and keep everything else intact.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="ai-html-prompt">Prompt</Label>
            <Textarea
              id="ai-html-prompt"
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                mode === 'generate'
                  ? `e.g. Create a ${page?.format ?? 'page'} for dermatologists with hero, 3 KPIs, 4 module cards, testimonial and CTA.`
                  : `e.g. Replace slide 6 headline with "AI that reads the room". Make the CTA emerald. Tighten copy.`
              }
              disabled={busy}
            />
          </div>

          <div className="space-y-2">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Preview</Label>
            <div className="h-[500px] bg-muted rounded-md border overflow-hidden">
              {busy ? (
                <div className="h-full flex flex-col items-center justify-center gap-2 text-muted-foreground">
                  <Loader2 className="h-6 w-6 animate-spin" /> AI is writing your page…
                </div>
              ) : previewHtml ? (
                <iframe srcDoc={page ? withBaseHref(previewHtml, page.href) : previewHtml} title="AI preview" className="w-full h-full border-0" />
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
                  Write a prompt and click {mode === 'generate' ? 'Generate' : 'Apply edit'} to see the preview.
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-2 flex-wrap">
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
            {previewHtml && (
              <Button variant="outline" onClick={download} disabled={busy}>
                <Download className="h-4 w-4 mr-2" /> Download .html
              </Button>
            )}
            <Button variant="outline" onClick={runAi} disabled={busy || !prompt.trim()}>
              {busy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
              {previewHtml ? 'Regenerate' : (mode === 'generate' ? 'Generate' : 'Apply edit')}
            </Button>
            <Button
              onClick={save}
              disabled={!previewHtml || busy}
              className="bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:opacity-90 text-white"
            >
              <Sparkles className="h-4 w-4 mr-2" /> Save & make live
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manual HTML code editor */}
      <Dialog open={codeOpen} onOpenChange={(o) => { if (!codeSaving) setCodeOpen(o); }}>
        <DialogContent className="max-w-[95vw] w-[95vw] h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Code2 className="h-5 w-5 text-emerald-600" />
              Edit HTML — {codePage?.label}
            </DialogTitle>
            <DialogDescription>
              Edit the HTML directly. The preview on the right updates when you click <b>Refresh preview</b>. Click <b>Save & make live</b> to publish.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="flex flex-col min-h-0">
              <Label className="text-xs uppercase tracking-wider text-muted-foreground mb-1">HTML source</Label>
              {codeLoading ? (
                <div className="flex-1 flex items-center justify-center text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading current HTML…
                </div>
              ) : (
                <Textarea
                  value={codeHtml}
                  onChange={(e) => setCodeHtml(e.target.value)}
                  className="flex-1 font-mono text-xs resize-none"
                  spellCheck={false}
                  disabled={codeSaving}
                />
              )}
            </div>
            <div className="flex flex-col min-h-0">
              <Label className="text-xs uppercase tracking-wider text-muted-foreground mb-1">Live preview</Label>
              <div className="flex-1 bg-muted rounded-md border overflow-hidden">
                {codeHtml ? (
                  <iframe
                    key={codePreviewKey}
                    srcDoc={codePage ? withBaseHref(codeHtml, codePage.href) : codeHtml}
                    title="Code preview"
                    className="w-full h-full border-0 bg-white"
                  />
                ) : (
                  <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
                    Edit HTML to see a preview.
                  </div>
                )}
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-2 flex-wrap">
            <Button variant="ghost" onClick={() => setCodeOpen(false)} disabled={codeSaving}>Cancel</Button>
            <Button
              variant="outline"
              onClick={() => {
                if (!codePage) return;
                const blob = new Blob([codeHtml], { type: 'text/html' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url; a.download = codePage.key; a.click();
                URL.revokeObjectURL(url);
              }}
              disabled={codeSaving || !codeHtml}
            >
              <Download className="h-4 w-4 mr-2" /> Download .html
            </Button>
            <Button
              variant="outline"
              onClick={() => setCodePreviewKey((k) => k + 1)}
              disabled={codeSaving || !codeHtml}
            >
              <Eye className="h-4 w-4 mr-2" /> Refresh preview
            </Button>
            <Button
              onClick={saveCode}
              disabled={!codeHtml || codeSaving}
              className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:opacity-90 text-white"
            >
              {codeSaving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Code2 className="h-4 w-4 mr-2" />}
              Save & make live
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
