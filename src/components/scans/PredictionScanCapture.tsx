import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Camera, Loader2, RefreshCcw, Sparkles, CheckCircle2, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface Procedure {
  id: string;
  name: string;
  category: string;
  description: string;
  body_area: string | null;
  week_timeline: number[];
}

interface Props {
  patientId: string;
  patientName?: string;
  doctorId?: string | null;
  clinicId?: string | null;
  branchId?: string | null;
  source: 'kiosk' | 'dermatoscope' | 'doctor_portal';
  onCreated?: (scanId: string) => void;
  onCancel?: () => void;
}

export const PredictionScanCapture: React.FC<Props> = ({
  patientId,
  patientName,
  doctorId,
  clinicId,
  branchId,
  source,
  onCreated,
  onCancel,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [procedures, setProcedures] = useState<Procedure[]>([]);
  const [procedureId, setProcedureId] = useState<string>('');
  const [image, setImage] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cameraOn, setCameraOn] = useState(true);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from('prediction_procedures')
        .select('id,name,category,description,body_area,week_timeline')
        .eq('is_active', true)
        .order('sort_order');
      if (error) { toast.error(error.message); return; }
      setProcedures((data || []) as unknown as Procedure[]);
    })();
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!cameraOn || image) return;
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } },
          audio: false,
        });
        if (cancelled) { s.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = s;
        if (videoRef.current) { videoRef.current.srcObject = s; videoRef.current.play(); }
      } catch (e: any) {
        toast.error('Camera not available: ' + e.message);
      }
    })();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [cameraOn, image]);

  const capture = () => {
    if (!videoRef.current) return;
    const v = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth || 1024;
    canvas.height = v.videoHeight || 1024;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    setImage(canvas.toDataURL('image/jpeg', 0.9));
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  };

  const retake = () => {
    setImage(null);
    setCameraOn(true);
  };

  const grouped = procedures.reduce<Record<string, Procedure[]>>((acc, p) => {
    (acc[p.category] ||= []).push(p);
    return acc;
  }, {});

  const selectedProc = procedures.find((p) => p.id === procedureId);

  const submit = async () => {
    if (!image || !procedureId) {
      toast.error('Capture a photo and select a procedure');
      return;
    }
    setSubmitting(true);
    try {
      // 1) Create scan row
      const { data: user } = await supabase.auth.getUser();
      const { data: scan, error } = await supabase
        .from('prediction_scans')
        .insert({
          patient_id: patientId,
          doctor_id: doctorId || user.user?.id,
          clinic_id: clinicId,
          branch_id: branchId,
          source,
          procedure_id: procedureId,
          notes: notes.trim() || null,
          created_by: user.user?.id,
          status: 'pending',
        } as any)
        .select('id')
        .single();
      if (error) throw error;

      // 2) Upload original photo
      const blob = await (await fetch(image)).blob();
      const path = `${scan.id}/original.jpg`;
      const { error: upErr } = await supabase.storage
        .from('prediction-scans')
        .upload(path, blob, { contentType: 'image/jpeg', upsert: true });
      if (upErr) throw upErr;
      const { data: signed } = await supabase.storage
        .from('prediction-scans')
        .createSignedUrl(path, 60 * 60 * 24 * 365);
      await supabase
        .from('prediction_scans')
        .update({ original_image_url: signed?.signedUrl || path })
        .eq('id', scan.id);

      // 3) Kick off generation (fire and forget – report page polls)
      supabase.functions
        .invoke('generate-prediction-collage', { body: { scan_id: scan.id } })
        .catch((e) => console.error('generate-prediction-collage', e));

      toast.success('Prediction started. Images render in the report.');
      onCreated?.(scan.id);
    } catch (e: any) {
      toast.error(e.message || 'Failed to create prediction scan');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto w-full space-y-4 pb-24">
      <div className="text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium mb-2">
          <Sparkles className="w-3 h-3" /> Prediction Scan
        </div>
        <h2 className="text-xl font-bold">Preview procedure outcome</h2>
        {patientName && <p className="text-sm text-muted-foreground">for {patientName}</p>}
      </div>

      {/* Camera / Preview */}
      <Card>
        <CardContent className="p-3">
          {image ? (
            <div className="relative">
              <img src={image} alt="Captured" className="w-full rounded-lg" />
              <Button size="sm" variant="secondary" onClick={retake} className="absolute top-2 right-2">
                <RefreshCcw className="w-4 h-4 mr-1" /> Retake
              </Button>
            </div>
          ) : (
            <div className="relative bg-muted rounded-lg overflow-hidden aspect-[4/5]">
              <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />
              <Button
                onClick={capture}
                className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full h-14 w-14 p-0"
              >
                <Camera className="w-6 h-6" />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Procedure picker */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <Label className="text-sm">Choose procedure to preview</Label>
          {Object.keys(grouped).length === 0 && (
            <p className="text-xs text-muted-foreground">
              No procedures configured. Ask super admin to add procedures in Admin → Prediction Procedures.
            </p>
          )}
          {Object.entries(grouped).map(([cat, list]) => (
            <div key={cat}>
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                {cat.replace('_', ' & ')}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {list.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setProcedureId(p.id)}
                    className={cn(
                      'text-left rounded-lg border-2 p-2.5 transition-colors',
                      procedureId === p.id ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/40',
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-medium text-sm">{p.name}</p>
                      {procedureId === p.id && <CheckCircle2 className="w-4 h-4 text-primary" />}
                    </div>
                    <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">{p.description}</p>
                    <Badge variant="outline" className="mt-1.5 text-[10px]">
                      Weeks: {(p.week_timeline || []).join(', ')}
                    </Badge>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4">
          <Label className="text-sm">Notes (optional)</Label>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Any specific instructions the doctor wants for this prediction…"
          />
        </CardContent>
      </Card>

      <div className="sticky bottom-4 space-y-1.5 bg-background/95 backdrop-blur-sm p-2 rounded-lg border border-border/50">
        <div className="flex gap-2">
          {onCancel && (
            <Button variant="outline" onClick={onCancel} className="flex-1">Cancel</Button>
          )}
          <Button
            onClick={submit}
            disabled={!image || !procedureId || submitting}
            className="flex-1 font-semibold"
          >
            {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Sparkles className="w-4 h-4 mr-2 text-amber-300" />}
            Generate Prediction
          </Button>
        </div>
        <p className="text-[11px] text-center text-muted-foreground">
          Full clinical AI prediction & progression analysis across treatment weeks
        </p>
      </div>
    </div>
  );
};

export default PredictionScanCapture;
