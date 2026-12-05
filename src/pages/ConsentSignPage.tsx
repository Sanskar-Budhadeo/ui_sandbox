import React, { useRef, useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { fillConsentText } from '@/lib/consent/fillConsentText';

interface SignatureRequirements {
  patient?: boolean;
  doctor?: boolean;
  witness?: boolean;
}

interface ConsentSection {
  title?: string;
  content?: string;
}

const parseConsentSections = (raw: any): { sections?: ConsentSection[]; text?: string } => {
  if (!raw) return { text: 'Loading content...' };
  let data = raw;
  while (typeof data === 'string') {
    const trimmed = data.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        data = JSON.parse(trimmed);
      } catch {
        return { text: data };
      }
    } else {
      return { text: data };
    }
  }

  if (data && Array.isArray(data.sections)) {
    return { sections: data.sections };
  }
  if (Array.isArray(data)) {
    return { sections: data };
  }
  if (data && typeof data.body === 'string') {
    return { text: data.body };
  }
  if (data && typeof data.text === 'string') {
    return { text: data.text };
  }
  if (data && typeof data.content === 'string') {
    return { text: data.content };
  }
  if (data && typeof data === 'object') {
    const sections: ConsentSection[] = [];
    Object.entries(data).forEach(([key, val]) => {
      if (typeof val === 'string') {
        sections.push({ title: key.replace(/_/g, ' '), content: val });
      } else if (val && typeof val === 'object') {
        const title = (val as any).title || key.replace(/_/g, ' ');
        const content = (val as any).content || (val as any).text || (typeof val === 'string' ? val : '');
        if (content) sections.push({ title, content });
      }
    });
    if (sections.length > 0) return { sections };
  }
  return { text: typeof data === 'string' ? data : '' };
};

const ConsentSignPage: React.FC = () => {
  const { patientId, templateId, bookingId } = useParams<{
    patientId: string; templateId: string; bookingId: string;
  }>();

  const patientCanvasRef = useRef<HTMLCanvasElement>(null);
  const doctorCanvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [activeCanvas, setActiveCanvas] = useState<'patient' | 'doctor' | null>(null);
  const [patientName, setPatientName] = useState('');
  const [witnessName, setWitnessName] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [hasPatientSig, setHasPatientSig] = useState(false);
  const [hasDoctorSig, setHasDoctorSig] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [concerns, setConcerns] = useState('');

  const { data: loaded, isLoading } = useQuery({
    queryKey: ['consent-public-load', patientId, templateId, bookingId],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('public-consent-sign', {
        body: { action: 'load', patientId, templateId, bookingId },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      return data as any;
    },
    enabled: !!templateId && !!patientId,
    retry: 1,
  });
  const template = loaded?.template;
  const sigReq: SignatureRequirements = (template?.signature_requirements as any) || { patient: true, doctor: false, witness: false };
  const clinicName = loaded?.clinicName as string | undefined;
  const doctorName = loaded?.doctorName as string | undefined;
  const procedureName = loaded?.procedureName as string | undefined;
  const fp = (v?: string) => fillConsentText(v, {
    clinic_name: clinicName,
    patient_name: patientName || loaded?.patientName,
    doctor_name: doctorName,
    procedure_name: procedureName,
    date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
  });
  const profile = loaded ? { full_name: loaded.patientName } : undefined;

  useEffect(() => {
    if (profile?.full_name) setPatientName(profile.full_name);
  }, [loaded?.patientName]);

  const submitMutation = useMutation({
    mutationFn: async () => {
      const patientSig = patientCanvasRef.current?.toDataURL('image/png') || '';
      const doctorSig = sigReq.doctor ? (doctorCanvasRef.current?.toDataURL('image/png') || '') : null;
      const now = new Date().toISOString();

      const { data, error } = await supabase.functions.invoke('public-consent-sign', {
        body: { action: 'submit', patientId, templateId: loaded?.templateId || templateId, bookingId, patientSig, doctorSig, witnessName, agreed, concerns },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      void now;

      // Notify parent window (e.g., StartVisitDrawer / ConsentStepModal)
      try {
        window.opener?.postMessage(
          {
            type: 'visit-step-completed',
            step: 'consent',
            patientId,
            appointmentId: bookingId,
          },
          '*'
        );
      } catch (err) {
        console.warn('Could not notify window opener:', err);
      }
    },
    onSuccess: () => setSubmitted(true),
  });

  // Canvas helpers
  const getPos = (e: React.TouchEvent | React.MouseEvent) => {
    const canvas = activeCanvas === 'doctor' ? doctorCanvasRef.current! : patientCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    if ('touches' in e) return { x: e.touches[0].clientX - rect.left, y: e.touches[0].clientY - rect.top };
    return { x: (e as React.MouseEvent).clientX - rect.left, y: (e as React.MouseEvent).clientY - rect.top };
  };

  const startDraw = (type: 'patient' | 'doctor') => (e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault();
    setIsDrawing(true);
    setActiveCanvas(type);
    const canvas = type === 'doctor' ? doctorCanvasRef.current : patientCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (ctx) {
      const rect = canvas!.getBoundingClientRect();
      const pos = 'touches' in e
        ? { x: e.touches[0].clientX - rect.left, y: e.touches[0].clientY - rect.top }
        : { x: (e as React.MouseEvent).clientX - rect.left, y: (e as React.MouseEvent).clientY - rect.top };
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
    }
  };

  const draw = (e: React.TouchEvent | React.MouseEvent) => {
    if (!isDrawing || !activeCanvas) return;
    e.preventDefault();
    const canvas = activeCanvas === 'doctor' ? doctorCanvasRef.current : patientCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (ctx) {
      const rect = canvas!.getBoundingClientRect();
      const pos = 'touches' in e
        ? { x: e.touches[0].clientX - rect.left, y: e.touches[0].clientY - rect.top }
        : { x: (e as React.MouseEvent).clientX - rect.left, y: (e as React.MouseEvent).clientY - rect.top };
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#171717';
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
      if (activeCanvas === 'patient') setHasPatientSig(true);
      else setHasDoctorSig(true);
    }
  };

  const endDraw = () => { setIsDrawing(false); setActiveCanvas(null); };

  const clearCanvas = (ref: React.RefObject<HTMLCanvasElement>, setter: (v: boolean) => void) => {
    const canvas = ref.current;
    if (canvas) {
      canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
      setter(false);
    }
  };

  const canSubmit = () => {
    if (!patientName.trim()) return false;
    if (sigReq.patient && !hasPatientSig) return false;
    if (sigReq.doctor && !hasDoctorSig) return false;
    if (sigReq.witness && !witnessName.trim()) return false;
    return true;
  };

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full text-center shadow-lg border">
          <CardContent className="pt-8 pb-8 space-y-4">
            <CheckCircle2 className="h-16 w-16 text-scoring-excellent mx-auto" />
            <h2 className="text-xl font-semibold text-foreground">Consent Submitted</h2>
            <p className="text-sm text-muted-foreground">
              Thank you, {patientName}. Your consent form has been signed and recorded{clinicName ? ` for ${clinicName}` : ''} successfully.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.close()}
              className="mt-4"
            >
              Close this window
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4 sm:py-8">
      <div className="max-w-lg mx-auto space-y-4">
        <div className="text-center space-y-1">
          <h1 className="text-xl font-bold text-foreground">{clinicName || 'Medikno'}</h1>
          <p className="text-sm text-muted-foreground">Digital Consent Form</p>
          {clinicName && <p className="text-xs text-muted-foreground">Powered by Medikno</p>}
        </div>

        <Card className="shadow-sm border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold leading-snug">
              {template?.template_name || 'Consent Form'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 rounded-lg border bg-muted/20 p-3 text-xs">
              <span className="text-muted-foreground">Patient</span><span className="font-medium">{loaded?.patientName || '—'}</span>
              <span className="text-muted-foreground">Clinic</span><span className="font-medium">{clinicName || '—'}</span>
              <span className="text-muted-foreground">Doctor</span><span className="font-medium">{doctorName || '—'}</span>
              {procedureName && (<><span className="text-muted-foreground">Procedure</span><span className="font-medium">{procedureName}</span></>)}
              <span className="text-muted-foreground">Date</span><span className="font-medium">{new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
            </div>
            {/* Formatted Consent Content */}
            <div className="border rounded-lg p-4 bg-muted/20 max-h-80 overflow-y-auto">
              {(() => {
                const { sections, text } = parseConsentSections(template?.template_content);
                if (sections && sections.length > 0) {
                  return (
                    <div className="space-y-4">
                      {sections.map((sec, idx) => (
                        <div
                          key={idx}
                          className={idx > 0 ? "pt-3 border-t border-border/50 space-y-1.5" : "space-y-1.5"}
                        >
                          {sec.title && (
                            <h3 className="font-semibold text-xs uppercase tracking-wider text-foreground">
                              {fp(sec.title)}
                            </h3>
                          )}
                          <p className="text-xs text-muted-foreground whitespace-pre-wrap leading-relaxed">
                            {fp(sec.content)}
                          </p>
                        </div>
                      ))}
                    </div>
                  );
                }
                return (
                  <p className="text-xs text-muted-foreground whitespace-pre-wrap leading-relaxed">
                    {fp(text) || 'No content provided.'}
                  </p>
                );
              })()}
            </div>

            {/* Concerns + agreement */}
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">Any concerns or questions? (optional)</Label>
              <Textarea
                value={concerns}
                onChange={e => setConcerns(e.target.value)}
                placeholder="Write anything you would like the doctor to know before the procedure"
                rows={3}
              />
            </div>
            <label className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 p-3 cursor-pointer">
              <Checkbox checked={agreed} onCheckedChange={v => setAgreed(v === true)} className="mt-0.5" />
              <span className="text-xs text-foreground leading-relaxed">
                I have read and understood this consent form, including the risks and precautions. My questions have
                been answered, and I agree to the procedure.
              </span>
            </label>

            {/* Patient Name */}
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">Patient Name</Label>
              <Input
                value={patientName}
                onChange={e => setPatientName(e.target.value)}
                placeholder="Your full name"
                className="h-10"
              />
            </div>

            {/* Patient Signature */}
            {sigReq.patient && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium">Patient Signature</Label>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => clearCanvas(patientCanvasRef, setHasPatientSig)}
                    className="text-xs h-7 px-2"
                  >
                    Clear
                  </Button>
                </div>
                <canvas
                  ref={patientCanvasRef}
                  width={400}
                  height={150}
                  className="border rounded-lg w-full cursor-crosshair bg-white touch-none shadow-inner"
                  onMouseDown={startDraw('patient')}
                  onMouseMove={draw}
                  onMouseUp={endDraw}
                  onMouseLeave={endDraw}
                  onTouchStart={startDraw('patient')}
                  onTouchMove={draw}
                  onTouchEnd={endDraw}
                />
                <p className="text-xs text-muted-foreground text-center">Draw your signature above</p>
              </div>
            )}

            {/* Doctor Signature */}
            {sigReq.doctor && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium">Doctor Signature</Label>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => clearCanvas(doctorCanvasRef, setHasDoctorSig)}
                    className="text-xs h-7 px-2"
                  >
                    Clear
                  </Button>
                </div>
                <canvas
                  ref={doctorCanvasRef}
                  width={400}
                  height={150}
                  className="border rounded-lg w-full cursor-crosshair bg-white touch-none shadow-inner"
                  onMouseDown={startDraw('doctor')}
                  onMouseMove={draw}
                  onMouseUp={endDraw}
                  onMouseLeave={endDraw}
                  onTouchStart={startDraw('doctor')}
                  onTouchMove={draw}
                  onTouchEnd={endDraw}
                />
                <p className="text-xs text-muted-foreground text-center">Doctor's signature</p>
              </div>
            )}

            {/* Witness */}
            {sigReq.witness && (
              <div className="space-y-1.5">
                <Label className="text-sm font-medium">Witness Name</Label>
                <Input
                  value={witnessName}
                  onChange={e => setWitnessName(e.target.value)}
                  placeholder="Witness full name"
                  className="h-10"
                />
              </div>
            )}

            <Button
              className="w-full h-10 font-medium"
              onClick={() => submitMutation.mutate()}
              disabled={!agreed || !canSubmit() || submitMutation.isPending}
            >
              {submitMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Sign & Submit Consent
            </Button>

            {submitMutation.isError && (
              <p className="text-xs text-destructive text-center">
                Failed to submit: {(submitMutation.error as any)?.message || 'Please try again.'}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ConsentSignPage;
