import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Camera, Upload, Loader2, ShieldAlert, Scan, X, RefreshCw, CameraOff, Settings, AlertTriangle, Check } from 'lucide-react';
import { useCameraControls, ZoomPills } from '@/hooks/useCameraZoom';
import { Zap, ZapOff } from 'lucide-react';
import { GPDermaHeader } from '../components/GPDermaHeader';
import { BodyLocationPicker } from '../components/BodyLocationPicker';


export const GPDermaScanPage: React.FC = () => {
  const { patientId, scanType } = useParams<{ patientId: string; scanType: 'targeted' | 'cancer' }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [image, setImage] = useState<string | null>(null);
  const [lesionLocation, setLesionLocation] = useState('');
  const [duration, setDuration] = useState('');
  const [age, setAge] = useState('');
  const [sex, setSex] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const cam = useCameraControls(videoRef, facingMode);
  const [permState, setPermState] = useState<'unknown' | 'prompt' | 'granted' | 'denied' | 'unavailable'>('unknown');
  const [permReason, setPermReason] = useState<string>('');

  // Pre-flight permission probe (does not trigger prompt)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        if (!cancelled) { setPermState('unavailable'); setPermReason('This device or browser does not expose a camera API.'); }
        return;
      }
      try {
        // @ts-ignore - 'camera' not in older TS lib
        const status = await navigator.permissions?.query?.({ name: 'camera' as PermissionName });
        if (status && !cancelled) {
          setPermState(status.state as any);
          status.onchange = () => setPermState(status.state as any);
        }
      } catch {
        /* permissions API not supported — fall through, we'll ask on click */
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const onFile = (f: File) => {
    if (f.size > 8 * 1024 * 1024) {
      toast({ title: 'Image too large', description: 'Max 8 MB', variant: 'destructive' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setImage(reader.result as string);
    reader.readAsDataURL(f);
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const openCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setPermState('unavailable');
      setPermReason('Camera API is not available. Please use Upload instead.');
      return;
    }
    setCameraOpen(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facingMode }, width: { ideal: 1920 }, height: { ideal: 1920 } },
        audio: false,
      });
      streamRef.current = stream;
      setPermState('granted');
      setPermReason('');
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setTimeout(cam.detect, 80);
      }
    } catch (e: any) {
      setCameraOpen(false);
      const name = e?.name || '';
      let title = 'Camera unavailable';
      let description = e?.message ?? 'Please allow camera access or use Upload.';
      if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') {
        setPermState('denied');
        title = 'Camera permission denied';
        description = 'Enable camera access in your browser or app settings, then tap "Open camera" again.';
        setPermReason(description);
      } else if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError') {
        setPermState('unavailable');
        title = 'No camera detected';
        description = 'This device has no accessible camera. Use Upload from gallery instead.';
        setPermReason(description);
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        title = 'Camera is busy';
        description = 'Another app is using the camera. Close it and try again.';
      }
      toast({ title, description, variant: 'destructive' });
    }
  };

  const flipCamera = async () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    stopCamera();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: next }, width: { ideal: 1920 }, height: { ideal: 1920 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setTimeout(cam.detect, 80);
      }
    } catch {
      /* ignore */
    }
  };

  const closeCamera = () => {
    setPendingImage(null);
    stopCamera();
    setCameraOpen(false);
  };

  const capturePhoto = async () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext('2d')!.drawImage(v, 0, 0);
    // Show a preview first so the clinician can retake before using the shot.
    setPendingImage(await cam.applyZoomToShot(canvas.toDataURL('image/jpeg', 0.92)));
    if (cam.torchOn) void cam.setTorch(false);
  };

  const retakePending = () => setPendingImage(null);

  const usePendingImage = () => {
    if (!pendingImage) return;
    setImage(pendingImage);
    setPendingImage(null);
    closeCamera();
  };

  useEffect(() => () => stopCamera(), []);

  const analyze = async () => {
    if (!image || !user || !patientId || !scanType) return;
    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke('analyze-gp-derma', {
        body: {
          imageUrl: image,
          patientId,
          gpUserId: user.id,
          scanType,
          lesionLocation: lesionLocation || undefined,
          duration: duration || undefined,
          patientContext: {
            age: age || undefined,
            sex: sex || undefined,
          },
        },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      navigate(`/gp-derma/report/${(data as any).id}`);
    } catch (err: any) {
      toast({ title: 'Analysis failed', description: err?.message ?? 'Try again', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  const isCancer = scanType === 'cancer';

  return (
    <div className="w-full bg-gradient-to-b from-muted/40 to-background pb-20 md:pb-8">
      <GPDermaHeader
        subtitle={isCancer ? 'Skin cancer screening' : 'Targeted lesion'}
        meta="GP Dermatoscope"
        showBack
        right={
          isCancer ? (
            <ShieldAlert className="w-5 h-5 text-destructive mr-1" />
          ) : (
            <Scan className="w-5 h-5 text-primary mr-1" />
          )
        }
      />


      <main className="p-3 sm:p-4 max-w-xl mx-auto space-y-3 sm:space-y-4 pb-24">
        <Card>
          <CardHeader className="pb-2 px-4 sm:px-6"><CardTitle className="text-base">Capture photo</CardTitle></CardHeader>
          <CardContent className="space-y-3 px-4 sm:px-6">
            {(permState === 'denied' || permState === 'unavailable') && !image && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 flex gap-2">
                {permState === 'denied' ? (
                  <CameraOff className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                )}
                <div className="text-xs text-amber-900 space-y-1">
                  <p className="font-medium">
                    {permState === 'denied' ? 'Camera access is blocked' : 'Camera not available'}
                  </p>
                  <p className="opacity-90">{permReason || 'You can still upload a photo from your gallery.'}</p>
                  {permState === 'denied' && (
                    <p className="flex items-center gap-1 opacity-80">
                      <Settings className="w-3 h-3" />
                      Enable in browser or app settings → Site permissions → Camera.
                    </p>
                  )}
                </div>
              </div>
            )}
            {permState === 'prompt' && !image && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-xs text-emerald-900">
                Your browser will ask for camera permission when you tap <span className="font-medium">Open camera</span>.
              </div>
            )}
            {image ? (
              <div className="space-y-2">
                <img src={image} alt="lesion" className="w-full rounded-lg border" />
                <Button variant="outline" size="sm" className="w-full sm:w-auto" onClick={() => setImage(null)}>Retake</Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:gap-3">
                <Button
                  variant="outline"
                  onClick={openCamera}
                  disabled={permState === 'unavailable'}
                  className="h-24 sm:h-28 flex-col gap-1 border-emerald-200 hover:border-emerald-600 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-60"
                >
                  <Camera className="w-6 h-6" />
                  <span className="text-xs">Open camera</span>
                </Button>
                <label className="border border-dashed border-emerald-200 rounded-md h-24 sm:h-28 flex flex-col items-center justify-center gap-1 cursor-pointer text-muted-foreground hover:border-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 active:bg-emerald-100 touch-manipulation">
                  <Upload className="w-6 h-6" />
                  <span className="text-xs">Upload file</span>
                  <input ref={fileRef} type="file" accept="image/*" className="hidden"
                    onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
                </label>
              </div>
            )}
            <p className="text-[11px] sm:text-xs text-muted-foreground leading-relaxed">
              Frame the lesion in the center, even lighting, ~10–15 cm away.
            </p>
          </CardContent>
        </Card>


        <Card>
          <CardHeader className="pb-2 px-4 sm:px-6"><CardTitle className="text-base">Patient & lesion details</CardTitle></CardHeader>
          <CardContent className="space-y-3 px-4 sm:px-6">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Age</Label>
                <Input value={age} onChange={(e) => setAge(e.target.value)} type="number" min={0} max={120} />
              </div>
              <div>
                <Label>Sex</Label>
                <select value={sex} onChange={(e) => setSex(e.target.value)}
                  className="w-full h-10 px-3 rounded-md border bg-background text-sm">
                  <option value="">—</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>
            <div>
              <Label className="mb-2 block">Lesion location</Label>
              <BodyLocationPicker value={lesionLocation} onChange={setLesionLocation} />
            </div>
            <div>
              <Label>Duration</Label>
              <Input value={duration} onChange={(e) => setDuration(e.target.value)}
                placeholder="e.g. 3 months, growing" />
            </div>
          </CardContent>
        </Card>

        <Button
          className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
          disabled={!image || submitting}
          onClick={analyze}
        >
          {submitting ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Analyzing…</> : 'Analyze & generate report'}
        </Button>

        <Badge variant="outline" className="block text-center text-[10px] py-2">
          AI screening aid. Not a substitute for specialist evaluation.
        </Badge>
      </main>

      {cameraOpen && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col">
          <div className="flex items-center justify-between p-3 text-white">
            <button onClick={closeCamera} className="p-2 rounded-full bg-white/10 hover:bg-white/20">
              <X className="w-5 h-5" />
            </button>
            <span className="text-sm opacity-80">{pendingImage ? 'Review photo' : 'Center the lesion'}</span>
            <button
              onClick={flipCamera}
              disabled={!!pendingImage}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-40"
            >
              <RefreshCw className="w-5 h-5" />
            </button>
          </div>
          <div className="relative flex-1 overflow-hidden">
            <video ref={videoRef} playsInline muted style={cam.videoStyle} className="absolute inset-0 w-full h-full object-cover" />
            {!pendingImage && <div className="absolute inset-0" {...cam.pinchHandlers} />}
            {!pendingImage && (
              <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2">
                <ZoomPills zoom={cam.zoom} onChange={cam.setZoom} />
                {cam.torchSupported && (
                  <button type="button" onClick={() => cam.setTorch(!cam.torchOn)} aria-label="Toggle flash"
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white">
                    {cam.torchOn ? <Zap className="h-4 w-4 fill-current" /> : <ZapOff className="h-4 w-4" />}
                  </button>
                )}
              </div>
            )}
            {pendingImage && (
              <img src={pendingImage} alt="Captured lesion preview" className="absolute inset-0 w-full h-full object-contain bg-black" />
            )}
            {!pendingImage && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="h-2/3 aspect-square rounded-full border-2 border-white/70" />
              </div>
            )}
          </div>
          {pendingImage ? (
            <div className="p-5 flex items-center justify-center gap-3 bg-black">
              <Button variant="outline" onClick={retakePending} className="h-11 flex-1 max-w-[160px] gap-2">
                <RefreshCw className="w-4 h-4" />
                Retake
              </Button>
              <Button onClick={usePendingImage} className="h-11 flex-1 max-w-[160px] gap-2">
                <Check className="w-4 h-4" />
                Use photo
              </Button>
            </div>
          ) : (
            <div className="p-6 flex items-center justify-center bg-black">
              <button
                onClick={capturePhoto}
                aria-label="Capture"
                className="w-16 h-16 rounded-full bg-white border-4 border-emerald-500 active:scale-95 transition"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default GPDermaScanPage;
