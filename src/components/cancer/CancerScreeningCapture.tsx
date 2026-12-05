import React, { useEffect, useRef, useState } from "react";
import { Camera, Loader2, RefreshCw, ShieldAlert, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { CancerScreeningReport, type CancerScreeningResult } from "./CancerScreeningReport";

interface Props {
  patientId: string;
  doctorId?: string;
  sessionId?: string;
  branchId?: string;
  clinicId?: string;
  source: "dermatoscope" | "kiosk";
  patientContext?: Record<string, unknown>;
  onDone?: () => void;
  consumerView?: boolean; // simplified copy for kiosk
}

export const CancerScreeningCapture: React.FC<Props> = ({
  patientId,
  doctorId,
  sessionId,
  branchId,
  clinicId,
  source,
  patientContext,
  onDone,
  consumerView,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<CancerScreeningResult | null>(null);
  const [cameraReady, setCameraReady] = useState(false);

  useEffect(() => {
    startCamera();
    return () => stopCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1920 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCameraReady(true);
      }
    } catch (e) {
      console.warn("Camera not available", e);
      toast({ title: "Camera unavailable", description: "Use the Upload option instead." });
    }
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const capture = () => {
    if (!videoRef.current) return;
    const v = videoRef.current;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    setPhoto(c.toDataURL("image/jpeg", 0.92));
    stopCamera();
  };

  const onUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => setPhoto(r.result as string);
    r.readAsDataURL(f);
    stopCamera();
  };

  const retake = () => {
    setPhoto(null);
    setResult(null);
    startCamera();
  };

  const analyze = async () => {
    if (!photo) return;
    setAnalyzing(true);
    try {
      const resolvedClinicId = clinicId || sessionStorage.getItem('clinicId') || undefined;
      const { data, error } = await supabase.functions.invoke("analyze-skin-cancer-screening", {
        body: { imageUrl: photo, patientId, doctorId, sessionId, branchId, clinicId: resolvedClinicId, source, patientContext },
      });
      if (error) throw error;
      if ((data as any).error) throw new Error((data as any).error);
      setResult((data as any).result as CancerScreeningResult);
    } catch (e: any) {
      toast({ title: "Analysis failed", description: e.message ?? "Please try again", variant: "destructive" });
    } finally {
      setAnalyzing(false);
    }
  };

  if (result) {
    return (
      <CancerScreeningReport
        result={result}
        imageUrl={photo!}
        consumerView={consumerView}
        onDone={onDone}
        onRetake={retake}
      />
    );
  }

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-4">
      <div className="flex items-center gap-2">
        <ShieldAlert className="w-6 h-6 text-scoring-critical" />
        <h2 className="text-xl font-semibold">Skin Cancer Screening</h2>
      </div>
      <p className="text-sm text-muted-foreground">
        {consumerView
          ? "Take one clear, close-up photo of the spot you want checked. Keep it centred and well-lit."
          : "Capture a single targeted high-resolution photograph of the lesion. Use dermatoscope contact mode if available."}
      </p>

      <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-black">
        {photo ? (
          <img src={photo} alt="captured lesion" className="h-full w-full object-cover" />
        ) : (
          <>
            <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
            {/* Crosshair guide */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="h-2/3 w-2/3 rounded-full border-2 border-white/70" />
            </div>
          </>
        )}
      </div>

      {!photo ? (
        <div className="flex gap-2">
          <Button onClick={capture} disabled={!cameraReady} className="flex-1 gap-2">
            <Camera className="w-4 h-4" /> Capture
          </Button>
          <Button variant="outline" asChild>
            <label className="cursor-pointer gap-2">
              <Upload className="w-4 h-4" /> Upload
              <input type="file" accept="image/*" capture="environment" hidden onChange={onUpload} />
            </label>
          </Button>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button variant="outline" onClick={retake} className="gap-2">
            <RefreshCw className="w-4 h-4" /> Retake
          </Button>
          <Button onClick={analyze} disabled={analyzing} className="flex-1 gap-2">
            {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldAlert className="w-4 h-4" />}
            {analyzing ? "Analyzing…" : "Analyze for Cancer Risk"}
          </Button>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        AI screening tool. Not a diagnosis. {consumerView ? "Please consult a dermatologist for confirmation." : "Clinical correlation required."}
      </p>
    </div>
  );
};

export default CancerScreeningCapture;
