import React, { useRef, useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle2, Loader2, Printer, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';

export default function PublicPackageConsent() {
  const { token } = useParams<{ token: string }>();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSig, setHasSig] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['public-package-consent', token],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('public-package-consent', {
        body: { action: 'load', token },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    enabled: !!token,
    retry: 1,
  });

  const consent = data?.consent;
  const clinic = data?.clinic;

  // Canvas drawing handlers (mouse and touch)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0f172a';

    const getPos = (e: MouseEvent | TouchEvent) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      if ('touches' in e && e.touches.length > 0) {
        return {
          x: (e.touches[0].clientX - rect.left) * scaleX,
          y: (e.touches[0].clientY - rect.top) * scaleY,
        };
      }
      return {
        x: ((e as MouseEvent).clientX - rect.left) * scaleX,
        y: ((e as MouseEvent).clientY - rect.top) * scaleY,
      };
    };

    const start = (e: MouseEvent | TouchEvent) => {
      e.preventDefault();
      setIsDrawing(true);
      const pos = getPos(e);
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
    };

    const draw = (e: MouseEvent | TouchEvent) => {
      if (!isDrawing) return;
      e.preventDefault();
      const pos = getPos(e);
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
      setHasSig(true);
    };

    const stop = (e: MouseEvent | TouchEvent) => {
      if (isDrawing) {
        e.preventDefault();
        ctx.closePath();
        setIsDrawing(false);
      }
    };

    canvas.addEventListener('mousedown', start);
    canvas.addEventListener('mousemove', draw);
    canvas.addEventListener('mouseup', stop);
    canvas.addEventListener('mouseleave', stop);

    canvas.addEventListener('touchstart', start, { passive: false });
    canvas.addEventListener('touchmove', draw, { passive: false });
    canvas.addEventListener('touchend', stop, { passive: false });

    return () => {
      canvas.removeEventListener('mousedown', start);
      canvas.removeEventListener('mousemove', draw);
      canvas.removeEventListener('mouseup', stop);
      canvas.removeEventListener('mouseleave', stop);

      canvas.removeEventListener('touchstart', start);
      canvas.removeEventListener('touchmove', draw);
      canvas.removeEventListener('touchend', stop);
    };
  }, [isDrawing, consent?.status]);

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSig(false);
  };

  const submitMutation = useMutation({
    mutationFn: async () => {
      const canvas = canvasRef.current;
      if (!canvas || !hasSig) throw new Error('Please sign the declaration');
      if (!agreed) throw new Error('Please accept the declaration checkbox');
      const sigData = canvas.toDataURL('image/png');

      const { data, error } = await supabase.functions.invoke('public-package-consent', {
        body: { action: 'submit', token, signature: sigData, agreed: true },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      setSubmitted(true);
      void refetch();
    },
  });

  const handlePrint = () => {
    window.print();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm">Loading package consent form…</p>
        </div>
      </div>
    );
  }

  if (error || !consent) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <Card className="max-w-md w-full text-center p-6 shadow-sm border-destructive/20">
          <h2 className="text-lg font-semibold text-destructive mb-2">Form Not Found</h2>
          <p className="text-sm text-muted-foreground mb-4">
            {error instanceof Error ? error.message : 'This package consent link is invalid or has expired.'}
          </p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4 mr-2" /> Retry
          </Button>
        </Card>
      </div>
    );
  }

  const isAlreadySigned = consent.status === 'signed' || submitted;
  const termsList = Array.isArray(consent.terms) ? consent.terms : [];

  return (
    <div className="min-h-screen bg-slate-100 py-6 px-3 sm:px-6 flex justify-center print:bg-white print:p-0">
      <Card className="w-full max-w-3xl bg-white shadow-md border-border print:shadow-none print:border-none">
        {/* Header Branding */}
        <CardHeader className="text-center border-b pb-4 pt-6">
          {clinic?.logo_url ? (
            <img src={clinic.logo_url} alt="Clinic Logo" className="h-14 mx-auto mb-2 object-contain" />
          ) : (
            <h1 className="text-xl sm:text-2xl font-bold tracking-wider text-slate-800 uppercase">
              {clinic?.clinic_name || 'CLINIC'}
            </h1>
          )}
          <CardTitle className="text-sm sm:text-base font-semibold tracking-wide text-slate-700 mt-1 uppercase">
            PACKAGE BOOKING CONSENT FORM
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-6 pt-6 text-sm text-slate-800">
          {/* Success Banner if signed */}
          {isAlreadySigned && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 flex items-center justify-between gap-3 text-emerald-800 print:hidden">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                <div>
                  <p className="font-semibold text-sm">Declaration Signed Successfully</p>
                  <p className="text-xs text-emerald-700">
                    {consent.signed_at
                      ? `Signed on ${format(new Date(consent.signed_at), 'PPP p')}`
                      : 'Signed and recorded.'}
                  </p>
                </div>
              </div>
              <Button size="sm" variant="outline" className="bg-white border-emerald-300" onClick={handlePrint}>
                <Printer className="h-4 w-4 mr-1.5" /> Print / Save PDF
              </Button>
            </div>
          )}

          {/* Section: PATIENT DETAILS */}
          <div>
            <h3 className="font-bold text-xs uppercase tracking-wider text-slate-700 mb-2">
              Patient Details
            </h3>
            <div className="border border-slate-300 rounded-sm overflow-hidden">
              <table className="w-full text-xs sm:text-sm border-collapse">
                <tbody>
                  <tr className="border-b border-slate-300">
                    <td className="w-1/4 bg-slate-50 font-semibold p-2.5 border-r border-slate-300 text-slate-700">
                      Patient Name:
                    </td>
                    <td className="w-1/4 p-2.5 border-r border-slate-300 font-medium">
                      {consent.patient_name || '—'}
                    </td>
                    <td className="w-1/4 bg-slate-50 font-semibold p-2.5 border-r border-slate-300 text-slate-700">
                      Contact Number:
                    </td>
                    <td className="w-1/4 p-2.5 font-medium">
                      {consent.contact_number || '—'}
                    </td>
                  </tr>
                  <tr className="border-b border-slate-300">
                    <td className="bg-slate-50 font-semibold p-2.5 border-r border-slate-300 text-slate-700">
                      Booked Package:
                    </td>
                    <td className="p-2.5 border-r border-slate-300 font-medium">
                      {consent.package_name || '—'}
                    </td>
                    <td className="bg-slate-50 font-semibold p-2.5 border-r border-slate-300 text-slate-700">
                      Total Sessions:
                    </td>
                    <td className="p-2.5 font-medium">
                      {consent.total_sessions ?? '—'}
                    </td>
                  </tr>
                  <tr>
                    <td className="bg-slate-50 font-semibold p-2.5 border-r border-slate-300 text-slate-700">
                      Package Expiry Date:
                    </td>
                    <td colSpan={3} className="p-2.5 font-medium">
                      {consent.valid_until ? format(new Date(consent.valid_until), 'PPP') : 'No Expiry (Lifetime)'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Section: TERMS AND CONDITIONS */}
          <div>
            <h3 className="font-bold text-xs uppercase tracking-wider text-slate-700 mb-2">
              Terms and Conditions
            </h3>
            <div className="space-y-3 text-xs sm:text-sm text-slate-700 leading-relaxed">
              {termsList.map((term: any, idx: number) => (
                <div key={idx} className="flex gap-2 items-start">
                  <span className="font-bold text-slate-900 shrink-0">{idx + 1}.</span>
                  <div>
                    <span className="font-bold text-slate-900">{term.title}: </span>
                    <span>{term.text}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section: PATIENT DECLARATION */}
          <div className="border-t pt-4">
            <h3 className="font-bold text-xs uppercase tracking-wider text-slate-700 mb-2">
              Patient Declaration
            </h3>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed italic bg-slate-50 p-3 rounded border border-slate-200">
              "{consent.declaration || 'I confirm that I have read and understood all the above terms and conditions. I voluntarily agree to the package validity, session schedule, advance payment requirements, and no-refund policy. I accept these terms and conditions and agree to abide by them.'}"
            </p>
            {!isAlreadySigned && (
              <div className="flex items-center space-x-2 mt-3">
                <Checkbox
                  id="agree"
                  checked={agreed}
                  onCheckedChange={(c) => setAgreed(Boolean(c))}
                />
                <label
                  htmlFor="agree"
                  className="text-xs sm:text-sm font-medium text-slate-800 cursor-pointer select-none"
                >
                  I have read, understood, and accept all terms and conditions above.
                </label>
              </div>
            )}
          </div>

          {/* Signatures */}
          <div className="pt-4 border-t space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {/* Patient Signature */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Patient Signature
                </label>
                {isAlreadySigned ? (
                  <div className="border border-slate-300 rounded p-2 bg-slate-50 h-32 flex items-center justify-center">
                    {consent.signature_data ? (
                      <img
                        src={consent.signature_data}
                        alt="Patient Signature"
                        className="max-h-28 max-w-full object-contain"
                      />
                    ) : (
                      <span className="text-xs text-muted-foreground italic">Digitally Recorded</span>
                    )}
                  </div>
                ) : (
                  <div>
                    <div className="border-2 border-dashed border-slate-300 rounded-md bg-slate-50/50 touch-none relative overflow-hidden">
                      <canvas
                        ref={canvasRef}
                        width={380}
                        height={140}
                        className="w-full h-32 cursor-crosshair"
                      />
                      {!hasSig && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-xs text-slate-400">
                          Sign here with finger or mouse
                        </div>
                      )}
                    </div>
                    <div className="flex justify-between items-center mt-1.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs text-muted-foreground hover:text-foreground"
                        onClick={clearSignature}
                        disabled={!hasSig}
                      >
                        Clear Signature
                      </Button>
                      <span className="text-[11px] text-muted-foreground">Touch or draw to sign</span>
                    </div>
                  </div>
                )}
                <div className="mt-2 text-xs text-slate-600">
                  <span className="font-semibold">Date: </span>
                  {consent.signed_at
                    ? format(new Date(consent.signed_at), 'PPP')
                    : format(new Date(), 'PPP')}
                </div>
              </div>

              {/* Clinic Authorized Signature */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  For {clinic?.clinic_name || 'The Clinic'}
                </label>
                <div className="border border-slate-300 rounded p-2 bg-slate-50 h-32 flex flex-col justify-end text-xs text-slate-600 pb-2">
                  <div className="border-t border-slate-400 pt-1 text-center">
                    Authorized Signatory
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Submit Action */}
          {!isAlreadySigned && (
            <div className="pt-6 border-t flex flex-col sm:flex-row items-center justify-end gap-3 print:hidden">
              <Button
                size="lg"
                className="w-full sm:w-auto px-8 font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
                disabled={!agreed || !hasSig || submitMutation.isPending}
                onClick={() => submitMutation.mutate()}
              >
                {submitMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Submitting Declaration…
                  </>
                ) : (
                  'Sign & Submit Declaration'
                )}
              </Button>
            </div>
          )}

          {/* Footer note */}
          <div className="pt-6 border-t text-[11px] text-muted-foreground flex justify-between items-center">
            <span>{clinic?.clinic_name || 'Clinic'} | Package Booking Consent Form</span>
            <span>Page 1 of 1</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
