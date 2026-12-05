import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Camera, RotateCcw, Trash2, Sparkles, Loader2, AlertTriangle, X, Eye, Check } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { v4 as uuidv4 } from 'uuid';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { useHardwareShutter } from '@/shared/hooks/useHardwareShutter';
import { readEdgeFunctionError } from '@/lib/edgeFunctionError';


interface LiveCaptureSessionProps {
  type: 'skin' | 'hair';
  patientId: string;
  doctorId: string;
  sessionId: string;
  /** Anatomical region key from SCAN_TAXONOMY (e.g. 'nails', 'oral_mucosa'). Optional. */
  region?: string;
  /** Sub-category label from SCAN_TAXONOMY (e.g. 'Fungal nail'). Optional. */
  subcategory?: string;
  onComplete: (analysisId: string, imageUrls: string[]) => void;
  onCancel: () => void;
}

// Skin scans accept unlimited captures (soft-capped). Hair scans still need exactly 6 regions.
const MAX_CAPTURES = 50;
const HAIR_REQUIRED = 6;

const HAIR_REGIONS = [
  { id: 'frontal', label: 'Frontal', hint: 'Hairline, temple to temple' },
  { id: 'crown', label: 'Crown', hint: 'Vertex, from directly above' },
  { id: 'left_side', label: 'Left temporal', hint: 'Left temple in profile' },
  { id: 'right_side', label: 'Right temporal', hint: 'Right temple in profile' },
  { id: 'back', label: 'Occipital', hint: 'Back of head / donor area' },
  { id: 'macro', label: 'Macro part', hint: 'Parted close-up of roots' },
] as const;

const RETICLE_KEY = 'medikno.dermatoscope.pxPerMm';

interface CapturedFrame {
  id: string;
  dataUrl: string;
  blob: Blob;
  uploadedUrl?: string;
  region?: string;
}

/** Millimetre reticle. Scale (px per mm) is user-calibrated against a ruler. */
const MmReticle: React.FC<{ pxPerMm: number }> = ({ pxPerMm }) => {
  const half = 10; // ±10 mm axes
  const size = half * 2 * pxPerMm + 40;
  const c = size / 2;
  const ticks: React.ReactNode[] = [];
  for (let mm = -half; mm <= half; mm++) {
    if (mm === 0) continue;
    const len = mm % 5 === 0 ? 10 : 5;
    const p = c + mm * pxPerMm;
    ticks.push(<line key={`x${mm}`} x1={p} y1={c - len} x2={p} y2={c + len} />);
    ticks.push(<line key={`y${mm}`} x1={c - len} y1={p} x2={c + len} y2={p} />);
  }
  return (
    <svg width={size} height={size} className="text-emerald-400" stroke="currentColor" fill="none" strokeWidth={1.2} aria-hidden>
      <line x1={c - half * pxPerMm} y1={c} x2={c + half * pxPerMm} y2={c} />
      <line x1={c} y1={c - half * pxPerMm} x2={c} y2={c + half * pxPerMm} />
      {ticks}
      {[1, 2.5, 5].map((r) => (
        <circle key={r} cx={c} cy={c} r={r * pxPerMm} strokeDasharray={r === 5 ? undefined : '3 3'} opacity={0.8} />
      ))}
      <text x={c + 5 * pxPerMm + 4} y={c - 4} fill="currentColor" stroke="none" fontSize={10}>10 mm Ø</text>
      <text x={c + 2.5 * pxPerMm + 4} y={c + 12} fill="currentColor" stroke="none" fontSize={10}>5 mm</text>
    </svg>
  );
};

export const LiveCaptureSession: React.FC<LiveCaptureSessionProps> = ({
  type,
  patientId,
  doctorId,
  sessionId,
  region,
  subcategory,
  onComplete,
  onCancel,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [frames, setFrames] = useState<CapturedFrame[]>([]);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facing, setFacing] = useState<'user' | 'environment'>('environment');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progress, setProgress] = useState<string>('');
  const [selectedFrameId, setSelectedFrameId] = useState<string | null>(null);
  const [activeRegion, setActiveRegion] = useState<string>(HAIR_REGIONS[0].id);
  const [showReticle, setShowReticle] = useState(type === 'hair');
  const [pxPerMm, setPxPerMm] = useState<number>(() => {
    const v = Number(typeof localStorage !== 'undefined' ? localStorage.getItem(RETICLE_KEY) : NaN);
    return v >= 4 && v <= 40 ? v : 12;
  });
  const { toast } = useToast();
  const activeRegionRef = useRef(activeRegion);
  activeRegionRef.current = activeRegion;

  const adjustScale = (delta: number) => {
    setPxPerMm((p) => {
      const n = Math.min(40, Math.max(4, Math.round((p + delta) * 2) / 2));
      try { localStorage.setItem(RETICLE_KEY, String(n)); } catch { /* ignore */ }
      return n;
    });
  };

  useEffect(() => {
    setFrames([]);
    setSelectedFrameId(null);
    setIsAnalyzing(false);
    setProgress('');
    setActiveRegion(HAIR_REGIONS[0].id);
  }, [patientId, sessionId, type]);

  const regionDone = (id: string) => frames.some((f) => f.region === id);
  const capturedCount = type === 'hair' ? HAIR_REGIONS.filter((r) => regionDone(r.id)).length : frames.length;

  const startCamera = useCallback(async () => {
    setCameraError(null);
    setCameraReady(false);
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      // Prefer an explicit back/rear-camera device when we can enumerate
      // devices (more reliable on desktops/laptops with multiple cameras
      // than facingMode alone), otherwise fall back to facingMode with
      // 'environment' as an *ideal* (non-exact) constraint so the browser
      // can gracefully substitute the only available camera.
      let deviceId: string | undefined;
      try {
        if (navigator.mediaDevices.enumerateDevices) {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const videoInputs = devices.filter((d) => d.kind === 'videoinput');
          if (facing === 'environment') {
            const back = videoInputs.find((d) =>
              /back|rear|environment/i.test(d.label)
            );
            deviceId = back?.deviceId;
          } else {
            const front = videoInputs.find((d) =>
              /front|user|face/i.test(d.label)
            );
            deviceId = front?.deviceId;
          }
        }
      } catch {
        // enumerateDevices can fail/be unavailable — ignore and fall back
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: deviceId
          ? { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
          : { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCameraReady(true);
      }
    } catch (e: any) {
      console.error('Camera error:', e);
      setCameraError(e?.message || 'Unable to access camera');
    }
  }, [facing]);

  useEffect(() => {
    startCamera();
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facing]);

  const captureFrame = useCallback(() => {

    if (!videoRef.current || !cameraReady) return;
    const video = videoRef.current;
    if (!video.videoWidth || !video.videoHeight) return;
    // Cap the long side at 1024px @ 0.8 quality: reduces scan size to <300KB without compromising diagnostic detection
    const scale = Math.min(1, 1024 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        if (type === 'hair') {
          const region = activeRegionRef.current;
          const nextFrame: CapturedFrame = { id: uuidv4(), dataUrl, blob, region };
          setFrames((prev) => {
            const next = [...prev.filter((f) => f.region !== region), nextFrame];
            const pending = HAIR_REGIONS.find((r) => !next.some((f) => f.region === r.id));
            if (pending) setActiveRegion(pending.id);
            return next;
          });
          setSelectedFrameId(nextFrame.id);
          return;
        }
        const nextFrame: CapturedFrame = { id: uuidv4(), dataUrl, blob };
        setFrames((prev) => {
          if (prev.length >= MAX_CAPTURES) {
            toast({ title: `Max ${MAX_CAPTURES} images`, description: 'Remove some to capture more.' });
            return prev;
          }
          return [...prev, nextFrame];
        });
        setSelectedFrameId(nextFrame.id);
      },
      'image/jpeg',
      0.85
    );
  }, [cameraReady, toast, type]);

  // Bluetooth selfie-stick / volume-key shutter support.
  useHardwareShutter(captureFrame, { enabled: cameraReady && !isAnalyzing });



  const removeFrame = (id: string) => {
    setFrames((prev) => prev.filter((f) => f.id !== id));
    setSelectedFrameId((current) => (current === id ? null : current));
  };

  const uploadAll = async (framesToUpload: CapturedFrame[]): Promise<string[]> => {
    const urls: string[] = [];
    for (let i = 0; i < framesToUpload.length; i++) {
      const f = framesToUpload[i];
      setProgress(`Uploading ${i + 1}/${framesToUpload.length}...`);
      const path = `dermatoscope-live/${patientId}/${sessionId}/${Date.now()}-${f.id}-${i}.jpg`;
      const { error } = await supabase.storage
        .from('scans')
        .upload(path, f.blob, { contentType: 'image/jpeg', upsert: false });
      if (error) throw error;
      const { data } = supabase.storage.from('scans').getPublicUrl(path);
      urls.push(data.publicUrl);
    }
    return urls;
  };

  const analyze = async () => {
    if (frames.length === 0) {
      toast({ title: 'Capture at least one image', variant: 'destructive' });
      return;
    }
    if (type === 'hair') {
      const missing = HAIR_REGIONS.filter((r) => !regionDone(r.id));
      if (missing.length) {
        setActiveRegion(missing[0].id);
        toast({ title: 'Regions missing', description: `Capture: ${missing.map((m) => m.label).join(', ')}`, variant: 'destructive' });
        return;
      }
    }
    // Hair frames are sent in fixed region order so each photo keeps its label.
    const framesForAnalysis = type === 'hair'
      ? HAIR_REGIONS.map((r) => frames.find((f) => f.region === r.id)!)
      : [...frames];
    setIsAnalyzing(true);
    try {
      const uploadedUrls = await uploadAll(framesForAnalysis);
      setProgress('Analyzing with AI...');

      if (type === 'skin') {
        const { data, error } = await supabase.functions.invoke('analyze-targeted-skin', {
          body: {
            imageUrl: uploadedUrls[0],
            additionalImageUrls: uploadedUrls.slice(1),
            region: region || 'general',
            subcategoryKey: subcategory || null,
            patientId,
            doctorId,
            sessionId,
            enhancedMode: true,
            analysisVersion: '3.0',
            captureMode: 'live_multi',
          },
        });
        if (error) throw new Error(await readEdgeFunctionError(error, 'Analysis failed'));
        if (!data?.success) throw new Error(data?.error || 'Analysis failed');
        onComplete(data.analysisId, uploadedUrls);
      } else {
        const images = framesForAnalysis.map((f, idx) => ({ region: f.region as string, imageUrl: uploadedUrls[idx] }));
        const { data, error } = await supabase.functions.invoke('analyze-comprehensive-hair', {
          body: {
            images,
            patientId,
            doctorId,
            sessionId,
            captureMode: 'live_multi',
          },
        });
        if (error) throw new Error(await readEdgeFunctionError(error, 'Analysis failed'));
        const analysisId = data?.analysisId || data?.analysis?.id || data?.id;
        if (!analysisId) throw new Error('Analysis returned no ID');
        onComplete(analysisId, uploadedUrls);
      }

    } catch (e: any) {
      console.error('Live analysis error:', e);
      toast({
        title: 'Analysis failed',
        description: e?.message || 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsAnalyzing(false);
      setProgress('');
    }
  };

  const selectedFrame = frames.find((frame) => frame.id === selectedFrameId) || null;

  return (
    <div className="fixed inset-0 z-modal bg-black flex flex-col">
      {/* Top bar */}
      <div
        className="flex items-center justify-between px-3 py-2 bg-black/60 text-white z-10"
        style={{ paddingTop: 'calc(0.5rem + env(safe-area-inset-top))' }}
      >
        <Button aria-label="Close" variant="ghost" size="icon" onClick={onCancel} className="text-white hover:bg-white/10">
          <X className="w-5 h-5" />
        </Button>
        <div className="text-center">
          <p className="text-xs uppercase tracking-wider text-white/70">Live {type === 'skin' ? 'Skin' : 'Hair'} Scan</p>
          <p className="text-sm font-semibold">
            {type === 'hair'
              ? `${capturedCount} / ${HAIR_REQUIRED} regions`
              : `${frames.length} captured`}
          </p>
        </div>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))}
          className="text-white hover:bg-white/10"
        >
          <RotateCcw className="w-5 h-5" />
        </Button>
      </div>

      {/* Video */}
      <div className="relative flex-1 overflow-hidden bg-black">
        {cameraError ? (
          <div className="absolute inset-0 flex items-center justify-center p-6">
            <div className="text-center text-white">
              <AlertTriangle className="w-8 h-8 mx-auto mb-2 text-scoring-average" />
              <p className="text-sm mb-3">{cameraError}</p>
              <Button size="sm" onClick={startCamera}>Retry</Button>
            </div>
          </div>
        ) : (
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className="w-full h-full object-cover"
          />
        )}

        {/* Framing guide */}
        {cameraReady && !showReticle && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <div className="w-[70%] max-w-sm aspect-square rounded-2xl border-2 border-white/50 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
          </div>
        )}

        {/* Millimetre reticle */}
        {cameraReady && showReticle && (
          <div className="absolute inset-0 z-[5] pointer-events-none flex items-center justify-center overflow-hidden">
            <MmReticle pxPerMm={pxPerMm} />
          </div>
        )}

        {/* Guided region pills (hair) */}
        {type === 'hair' && (
          <div
            className="absolute left-1.5 top-1/2 -translate-y-1/2 z-10 max-w-[7.5rem]"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col items-start gap-1.5">
              {HAIR_REGIONS.map((r, i) => {
                const done = regionDone(r.id);
                const active = activeRegion === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setActiveRegion(r.id)}
                    disabled={isAnalyzing}
                    className={cn(
                      'flex max-w-full items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-medium border backdrop-blur-sm transition-colors',
                      active
                        ? 'bg-emerald-500 border-emerald-400 text-white'
                        : done
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                          : 'bg-black/50 border-white/20 text-white/80'
                    )}
                  >
                    {done ? <Check className="w-3 h-3" /> : <span className="text-[10px] opacity-70">{i + 1}</span>}
                    {r.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[10px] leading-tight text-white/80 drop-shadow">
              {HAIR_REGIONS.find((r) => r.id === activeRegion)?.hint}
              {regionDone(activeRegion) && ' · tap shutter to retake'}
            </p>
          </div>
        )}

        {/* Reticle controls */}
        {cameraReady && (
          <div className="absolute right-2 bottom-2 z-20 flex items-center gap-1 rounded-full bg-black/60 border border-white/15 p-1">
            <button
              type="button"
              onClick={() => setShowReticle((s) => !s)}
              className={cn('px-2.5 py-1 rounded-full text-[11px] font-medium', showReticle ? 'bg-emerald-500 text-white' : 'text-white/80')}
              aria-pressed={showReticle}
            >
              mm scale
            </button>
            {showReticle && (
              <>
                <button type="button" aria-label="Shrink scale" onClick={() => adjustScale(-0.5)} className="w-9 h-9 rounded-full text-base text-white hover:bg-white/10">−</button>
                <button type="button" aria-label="Enlarge scale" onClick={() => adjustScale(0.5)} className="w-9 h-9 rounded-full text-base text-white hover:bg-white/10">+</button>
              </>
            )}
          </div>
        )}

        {isAnalyzing && (
          <div className="absolute inset-0 z-30 bg-black/70 flex items-center justify-center">
            <div className="text-center text-white">
              <Loader2 className="w-10 h-10 mx-auto mb-3 animate-spin" />
              <p className="text-sm font-medium">{progress || 'Processing...'}</p>
            </div>
          </div>
        )}

        {selectedFrame && !isAnalyzing && (
          <div className="absolute inset-0 z-30 bg-black/95 flex flex-col">
            <div className="flex items-center justify-between px-3 py-2 bg-black/70 text-white">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Eye className="w-4 h-4" />
                Capture preview
              </div>
              <Button
                aria-label="Close preview"
                variant="ghost"
                size="icon"
                onClick={() => setSelectedFrameId(null)}
                className="text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </Button>
            </div>
            <div className="min-h-0 flex-1 flex items-center justify-center p-3">
              <img src={selectedFrame.dataUrl} alt="Selected capture preview" className="max-h-full max-w-full object-contain rounded-lg" />
            </div>
            <div className="flex gap-3 px-4 py-3 bg-black/80">
              <Button
                variant="outline"
                className="bg-transparent text-white border-white/30 hover:bg-white/10 flex-1"
                onClick={() => removeFrame(selectedFrame.id)}
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Delete
              </Button>
              <Button className="flex-1" onClick={() => setSelectedFrameId(null)}>
                <Check className="w-4 h-4 mr-2" />
                Use Photo
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Thumbnail strip */}
      {frames.length > 0 && (
        <div className="bg-black/80 px-3 py-2">
          <p className="text-[11px] text-white/60 mb-1.5">Tap a photo to view it. You can delete it from the preview.</p>
          <div className="flex gap-2 overflow-x-auto">
            {frames.map((f, i) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSelectedFrameId(f.id)}
                disabled={isAnalyzing}
                className="relative shrink-0 block"
                aria-label={`View photo ${i + 1}`}
              >
                <img
                  src={f.dataUrl}
                  alt={`Captured photo ${i + 1}`}
                  className={cn(
                    'w-16 h-16 rounded-lg object-cover border-2',
                    selectedFrameId === f.id ? 'border-primary' : 'border-white/20'
                  )}
                />
                <span className="absolute bottom-0.5 left-0.5 min-w-4 h-4 px-1 rounded bg-black/70 text-[10px] leading-4 text-white">
                  {f.region ? HAIR_REGIONS.find((r) => r.id === f.region)?.label : i + 1}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Controls */}
      <div
        className="bg-black/90 px-4 pt-3 pb-4 flex items-center justify-between gap-3"
        style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}
      >
        <Button
          variant="outline"
          className="bg-transparent text-white border-white/30 hover:bg-white/10 flex-1"
          onClick={onCancel}
          disabled={isAnalyzing}
        >
          Cancel
        </Button>
        <button
          onClick={captureFrame}
          disabled={!cameraReady || isAnalyzing || frames.length >= MAX_CAPTURES}
          className={cn(
            'w-16 h-16 rounded-full border-4 border-white flex items-center justify-center transition-transform active:scale-95',
            frames.length >= MAX_CAPTURES ? 'bg-white/20' : 'bg-white'
          )}
          aria-label="Capture"
        >
          <Camera className="w-7 h-7 text-black" />
        </button>
        <Button
          className="flex-1"
          onClick={analyze}
          disabled={frames.length === 0 || isAnalyzing}
        >
          {isAnalyzing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <Sparkles className="w-4 h-4 mr-1" />
              Analyze
            </>
          )}
        </Button>
      </div>
    </div>
  );
};

export default LiveCaptureSession;
