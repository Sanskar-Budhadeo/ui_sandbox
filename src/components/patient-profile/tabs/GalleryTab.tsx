import { toast } from 'sonner';
import { ReportImageViewer } from '@/components/reports/ReportImageViewer';
import React, { useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Image as ImageIcon, Columns2, Check, X, Plus, Loader2 } from 'lucide-react';
import { useDocumentUpload } from '@/shared/hooks/useDocumentUpload';
import { resolveStorageUrl } from '@/lib/storage/resolveStorageUrl';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface Props { patientId: string; appointmentId?: string | null; }

interface GalleryImage {
  id: string;
  url: string;
  label: string;
  source: string;
  date: string;
  ts: number;
  reportUrl?: string;
}

const fmt = (d?: string | null) => (d ? new Date(d).toLocaleDateString() : '');

/** Drag-handle before/after comparison. Left = earlier, right = later. */
const CompareSlider: React.FC<{ before: GalleryImage; after: GalleryImage }> = ({ before, after }) => {
  const [pos, setPos] = useState(50);
  return (
    <div className="space-y-3">
      <div className="relative w-full aspect-[4/3] overflow-hidden rounded-lg bg-muted select-none">
        <img src={after.url} alt="After" className="absolute inset-0 h-full w-full object-contain" />
        <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
          <img src={before.url} alt="Before" className="absolute inset-0 h-full w-full object-contain" />
        </div>
        <div className="absolute top-0 bottom-0 w-0.5 bg-primary pointer-events-none" style={{ left: `${pos}%` }}>
          <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg">
            <Columns2 className="h-4 w-4" />
          </div>
        </div>
        <Badge className="absolute top-2 left-2">Before · {before.date}</Badge>
        <Badge className="absolute top-2 right-2">After · {after.date}</Badge>
      </div>
      <input
        type="range" min={0} max={100} value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        className="w-full accent-primary"
        aria-label="Compare position"
      />
      <p className="text-xs text-muted-foreground text-center">{before.label} vs {after.label} — drag to compare</p>
    </div>
  );
};

const GalleryTab: React.FC<Props> = ({ patientId, appointmentId }) => {
  const [selectedImage, setSelectedImage] = useState<GalleryImage | null>(null);
  const [zone, setZone] = useState('all');
  const [compareMode, setCompareMode] = useState(false);
  const [picked, setPicked] = useState<GalleryImage[]>([]);
  const [showCompare, setShowCompare] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const qc = useQueryClient();
  const { uploadDocument, isUploading } = useDocumentUpload();

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data: rel } = await supabase
      .from('clinic_patient_relationships')
      .select('clinic_id')
      .eq('patient_id', patientId)
      .limit(1)
      .maybeSingle();
    for (const f of files) {
      await uploadDocument(f, { patientId, doctorId: user.id, clinicId: (rel as any)?.clinic_id }, 'gallery');
    }
    qc.invalidateQueries({ queryKey: ['patient-gallery', patientId] });
  };

  const { data: images, isLoading } = useQuery({
    queryKey: ['patient-gallery', patientId],
    queryFn: async () => {
      const all: GalleryImage[] = [];
      const { data: facialData } = await supabase
        .from('comprehensive_facial_analysis' as any)
        .select('id, created_at, primary_image_url, chin_image_url, forehead_image_url, left_cheek_image_url, right_cheek_image_url, nose_image_url')
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false });
      const zones = [
        { key: 'primary_image_url', label: 'Face (Primary)' },
        { key: 'chin_image_url', label: 'Chin' },
        { key: 'forehead_image_url', label: 'Forehead' },
        { key: 'left_cheek_image_url', label: 'Left Cheek' },
        { key: 'right_cheek_image_url', label: 'Right Cheek' },
        { key: 'nose_image_url', label: 'Nose' },
      ];
      for (const fa of (facialData as any[]) || []) {
        for (const z of zones) {
          const u = fa[z.key];
          if (typeof u === 'string' && u.startsWith('http')) {
            all.push({ id: `${fa.id}-${z.key}`, url: u, label: z.label, source: 'Facial Analysis', date: fmt(fa.created_at), ts: new Date(fa.created_at || 0).getTime(), reportUrl: `/doctor/report/facial/${fa.id}?patientId=${patientId}` });
          }
        }
      }
      const { data: skinData } = await supabase
        .from('targeted_skin_analysis' as any)
        .select('id, created_at, image_url, target_area')
        .eq('patient_id', patientId)
        .not('image_url', 'is', null)
        .order('created_at', { ascending: false });
      for (const sa of (skinData as any[]) || []) {
        if (typeof sa.image_url === 'string' && sa.image_url.startsWith('http')) {
          all.push({ id: sa.id, url: sa.image_url, label: sa.target_area || 'Skin', source: 'Skin Analysis', date: fmt(sa.created_at), ts: new Date(sa.created_at || 0).getTime(), reportUrl: `/doctor/report/skin/${sa.id}?patientId=${patientId}` });
        }
      }
      const { data: extra } = await supabase
        .from('patient_documents')
        .select('id, created_at, file_url, document_name')
        .eq('patient_id', patientId)
        .eq('document_category', 'gallery')
        .eq('is_active', true)
        .order('created_at', { ascending: false });
      for (const d of (extra as any[]) || []) {
        const u = await resolveStorageUrl(d.file_url, 'scans');
        if (u) all.push({ id: d.id, url: u, label: 'Additional Photo', source: 'Uploaded', date: fmt(d.created_at), ts: new Date(d.created_at || 0).getTime() });
      }
      return all.sort((a, b) => b.ts - a.ts);
    },
  });

  const zoneCounts = useMemo(() => {
    const c: Record<string, number> = {};
    (images || []).forEach((i) => { c[i.label] = (c[i.label] || 0) + 1; });
    return c;
  }, [images]);

  const visible = (images || []).filter((i) => zone === 'all' || i.label === zone);

  const [zoomImage, setZoomImage] = useState<{ src: string; label: string } | null>(null);
  const togglePick = (img: GalleryImage) => {
    if (!picked.some((x) => x.id === img.id) && picked.length && picked[picked.length - 1].label !== img.label) {
      toast.error('Please select photos from the same area (e.g. both Face or both Nose) for comparison.');
      return;
    }
    setPicked((p) => (p.some((x) => x.id === img.id) ? p.filter((x) => x.id !== img.id) : p.length >= 2 ? [p[1], img] : [...p, img]));
  };

  const [before, after] = [...picked].sort((a, b) => a.ts - b.ts);

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading gallery...</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="text-lg font-semibold text-foreground">Gallery ({images?.length || 0})</h3>
        <div className="flex items-center gap-2">
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={handleFiles} />
        <Button size="sm" onClick={() => fileRef.current?.click()} disabled={isUploading}>
          {isUploading ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Plus className="h-4 w-4 mr-1" />} Add Photos
        </Button>
        </div>
        {(images?.length || 0) >= 2 && (
          compareMode ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">{picked.length}/2 selected</span>
              <Button size="sm" disabled={picked.length !== 2} onClick={() => setShowCompare(true)}>
                <Columns2 className="h-4 w-4 mr-1" /> Compare
              </Button>
              <Button size="sm" variant="ghost" onClick={() => { setCompareMode(false); setPicked([]); }}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <Button size="sm" variant="outline" onClick={() => setCompareMode(true)}>
              <Columns2 className="h-4 w-4 mr-1" /> Before / After
            </Button>
          )
        )}
      </div>

      {Object.keys(zoneCounts).length > 1 && (
        <div className="flex flex-wrap gap-1">
          {[['all', images?.length || 0] as const, ...Object.entries(zoneCounts)].map(([k, n]) => (
            <button
              key={k}
              type="button"
              onClick={() => setZone(k)}
              className={`rounded-full px-3 py-1 text-xs border transition-colors ${zone === k ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:text-foreground hover:bg-muted'}`}
            >
              {k === 'all' ? 'All' : k} ({n})
            </button>
          ))}
        </div>
      )}

      {compareMode && (
        <p className="text-xs text-muted-foreground">Tap two photos of the same area to compare them side by side.</p>
      )}

      {images?.length === 0 && (
        <Card>
          <CardContent className="p-8 text-center">
            <ImageIcon className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground text-sm">No images found</p>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
        {visible.map((img) => {
          const isPicked = picked.some((p) => p.id === img.id);
          return (
            <div
              key={img.id}
              className={`group relative aspect-square rounded-lg overflow-hidden border bg-muted cursor-pointer transition-all ${isPicked ? 'ring-2 ring-primary' : 'hover:ring-2 hover:ring-primary'}`}
              onClick={() => (compareMode ? togglePick(img) : setSelectedImage(img))}
            >
              <img src={img.url} alt={img.label} className="w-full h-full object-cover" loading="lazy" />
              {isPicked && (
                <span className="absolute top-1.5 right-1.5 h-6 w-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                  <Check className="h-4 w-4" />
                </span>
              )}
              <div className="absolute bottom-0 left-0 right-0 bg-background/85 p-1.5">
                <p className="text-foreground text-[10px] font-medium truncate">{img.label}</p>
                <p className="text-muted-foreground text-[9px]">{img.date}</p>
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={!!selectedImage} onOpenChange={() => setSelectedImage(null)}>
        <DialogContent className="max-w-4xl p-0 overflow-hidden">
          {selectedImage && (
            <div className="relative">
              <button type="button" className="block w-full cursor-zoom-in" onClick={() => setZoomImage({ src: selectedImage.url, label: selectedImage.label })} title="Tap to zoom">
                <img src={selectedImage.url} alt={selectedImage.label} className="w-full max-h-[80vh] object-contain bg-muted" />
              </button>
              <div className="p-4 bg-background">
                <p className="font-medium">{selectedImage.label}</p>
                <div className="flex gap-2 mt-1">
                  <Badge variant="outline">{selectedImage.source}</Badge>
                  <span className="text-xs text-muted-foreground">{selectedImage.date}</span>
                </div>
                {selectedImage.reportUrl && (
                  <Button size="sm" className="mt-3" onClick={() => window.open(selectedImage.reportUrl, '_blank', 'noopener,noreferrer')}>
                    Open analysis
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ReportImageViewer image={zoomImage} onClose={() => setZoomImage(null)} />
      <Dialog open={showCompare && !!before && !!after} onOpenChange={setShowCompare}>
        <DialogContent className="max-w-4xl">
          <DialogHeader><DialogTitle>Before / After</DialogTitle></DialogHeader>
          {before && after && <CompareSlider before={before} after={after} />}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default GalleryTab;
