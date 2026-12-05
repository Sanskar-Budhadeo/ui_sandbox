import React, { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Loader2,
  CheckCircle2,
  AlertCircle,
  Clock,
  Send,
  RefreshCw,
  FileText,
  ShieldCheck,
  ShieldAlert,
} from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';
import { supabase } from '@/integrations/supabase/client';
import { invokeWhatsApp } from '@/lib/invokeWhatsApp';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { flushSync } from 'react-dom';
import { generatePdfBlob, generateFilename } from '@/utils/pdfGenerator';
import { cn } from '@/lib/utils';

async function hasVisibleInk(el: HTMLElement): Promise<boolean> {
  try {
    const html2canvas = (await import('html2canvas')).default;
    const canvas = await html2canvas(el, { scale: 0.25, useCORS: true, backgroundColor: '#ffffff', logging: false });
    const ctx = canvas.getContext('2d');
    if (!ctx || !canvas.width || !canvas.height) return false;
    const d = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let dark = 0;
    for (let i = 0; i < d.length; i += 16) if (d[i] < 235 || d[i + 1] < 235 || d[i + 2] < 235) dark++;
    return dark > 40;
  } catch {
    return true;
  }
}

function formatDisplayPhone(phone?: string | null): string {
  const raw = String(phone || '').trim();
  if (!raw) return '';
  if (raw.startsWith('+')) {
    const digits = raw.replace(/\D/g, '');
    return digits ? `+${digits}` : '';
  }
  const digits = raw.replace(/\D/g, '').replace(/^0+/, '');
  if (!digits) return '';
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return `+${digits}`;
}

export interface ManualReportShareModalProps {
  analysisId: string;
  analysisType: 'facial' | 'hair' | 'skin' | 'case_sheet' | 'medicine' | 'cosmetic';
  patientId?: string | null;
  clinicId?: string | null;
  branchId?: string | null;
  patientName?: string | null;
  patientPhone?: string | null;
  defaultRemarks?: string;
  printElement?: React.ReactElement;
  triggerButton?: React.ReactNode;
  triggerLabel?: string;
  variant?: 'default' | 'outline' | 'ghost' | 'secondary';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  className?: string;
  iconOnly?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSentSuccess?: () => void;
}

export interface DeliveryLogRecord {
  id: string;
  whatsapp_status: 'pending' | 'queued' | 'sent' | 'delivered' | 'failed' | 'skipped';
  delivered_at?: string | null;
  released_at?: string | null;
  error_details?: any;
  report_version?: number;
}

export const ManualReportShareModal: React.FC<ManualReportShareModalProps> = ({
  analysisId,
  analysisType,
  patientId: propPatientId,
  clinicId: propClinicId,
  branchId,
  patientName: propPatientName,
  patientPhone: propPatientPhone,
  defaultRemarks = '',
  printElement,
  triggerButton,
  triggerLabel = 'Send via WhatsApp',
  variant = 'outline',
  size = 'sm',
  className = '',
  iconOnly = false,
  open: controlledOpen,
  onOpenChange,
  onSentSuccess,
}) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setIsOpen = (next: boolean) => {
    if (onOpenChange) onOpenChange(next);
    else setInternalOpen(next);
  };

  const { toast } = useToast();
  const { user } = useAuth();
  const hiddenContainerRef = useRef<HTMLDivElement>(null);

  const [resolvedPatientId, setResolvedPatientId] = useState<string | null>(propPatientId || null);
  const [resolvedClinicId, setResolvedClinicId] = useState<string | null>(propClinicId || null);
  const [patientName, setPatientName] = useState<string>(propPatientName || '');
  const [registeredPhone, setRegisteredPhone] = useState<string>(formatDisplayPhone(propPatientPhone));
  const [hasConsent, setHasConsent] = useState<boolean | null>(null);
  const [remarks, setRemarks] = useState<string>(defaultRemarks);
  const [isSending, setIsSending] = useState(false);
  const [isCheckingConsent, setIsCheckingConsent] = useState(false);
  const [statusMessage, setSendStatusMessage] = useState<string>('');
  const [deliveryLog, setDeliveryLog] = useState<DeliveryLogRecord | null>(null);

  // Sync props when changed
  useEffect(() => {
    if (propPatientId) setResolvedPatientId(propPatientId);
    if (propClinicId) setResolvedClinicId(propClinicId);
    if (propPatientName) setPatientName(propPatientName);
    if (propPatientPhone) setRegisteredPhone(formatDisplayPhone(propPatientPhone));
  }, [propPatientId, propClinicId, propPatientName, propPatientPhone]);

  // When dialog opens, resolve missing fields and check consent & recent delivery status
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    const fetchContextAndConsent = async () => {
      setIsCheckingConsent(true);
      try {
        let pId = resolvedPatientId;
        let cId = resolvedClinicId;

        // If clinicId missing, attempt resolution from user profile
        if (!cId && user?.id) {
          const { data: docData } = await supabase
            .from('doctor_profiles')
            .select('clinic_id')
            .eq('user_id', user.id)
            .maybeSingle();
          if (docData?.clinic_id) {
            cId = docData.clinic_id;
            if (isMounted) setResolvedClinicId(cId);
          }
        }

        // Fetch patient profile if phone or name missing
        if (pId) {
          const { data: prof } = await supabase
            .from('profiles')
            .select('id, full_name, phone')
            .eq('id', pId)
            .maybeSingle();

          if (prof && isMounted) {
            if (prof.full_name) setPatientName(prof.full_name);
            if (prof.phone) setRegisteredPhone(formatDisplayPhone(prof.phone));
          }
        }

        // Verify patient communication consent
        if (pId && cId) {
          const { data: rel } = await supabase
            .from('clinic_patient_relationships')
            .select('consent_given, relationship_status')
            .eq('clinic_id', cId)
            .eq('patient_id', pId)
            .eq('relationship_status', 'active')
            .maybeSingle();

          let consentGiven = rel?.consent_given === true;
          if (!consentGiven) {
            const { data: mConsent } = await supabase
              .from('patient_marketing_consent')
              .select('consent_given')
              .eq('patient_id', pId)
              .in('consent_type', ['communication', 'transactional', 'all'])
              .eq('consent_given', true)
              .limit(1)
              .maybeSingle();

            if (mConsent?.consent_given) {
              consentGiven = true;
            }
          }

          if (isMounted) {
            setHasConsent(consentGiven);
          }
        } else if (pId) {
          // Check general marketing/communication consent if clinicId not resolved yet
          const { data: mConsent } = await supabase
            .from('patient_marketing_consent')
            .select('consent_given')
            .eq('patient_id', pId)
            .in('consent_type', ['communication', 'transactional', 'all'])
            .eq('consent_given', true)
            .limit(1)
            .maybeSingle();

          if (isMounted) {
            setHasConsent(mConsent?.consent_given === true);
          }
        }

        // Fetch latest delivery log for this analysis
        if (analysisId) {
          const { data: log } = await supabase
            .from('report_delivery_log')
            .select('id, whatsapp_status, delivered_at, released_at, error_details, report_version')
            .eq('analysis_id', String(analysisId))
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          if (log && isMounted) {
            setDeliveryLog(log as DeliveryLogRecord);
          }
        }
      } catch (err) {
        console.error('Error fetching share context:', err);
      } finally {
        if (isMounted) setIsCheckingConsent(false);
      }
    };

    fetchContextAndConsent();
    return () => {
      isMounted = false;
    };
  }, [isOpen, resolvedPatientId, resolvedClinicId, analysisId, user?.id]);

  const generateAndUploadPdf = async (): Promise<string | null> => {
    if (!printElement || !hiddenContainerRef.current) return null;

    try {
      setSendStatusMessage('Rendering report canvas...');
      const { createRoot } = await import('react-dom/client');
      const container = hiddenContainerRef.current;
      container.innerHTML = '';

      const wrapper = document.createElement('div');
      wrapper.style.width = '794px';
      wrapper.style.background = 'white';
      wrapper.style.overflow = 'hidden';
      wrapper.style.boxSizing = 'border-box';
      container.appendChild(wrapper);

      const root = createRoot(wrapper);
      const { prepareFacialPrint } = await import('@/lib/reports/prepareFacialPrint');
      const preparedElement = await prepareFacialPrint(printElement, resolvedClinicId);
      flushSync(() => {
        root.render(<React.Fragment>{preparedElement}</React.Fragment>);
      });

      await new Promise<void>((resolve) => {
        const checkImages = () => {
          const images = Array.from(wrapper.querySelectorAll('img'));
          if (images.length === 0) {
            setTimeout(resolve, 400);
            return;
          }
          const imagePromises = images.map((img) => {
            if (img.complete && img.naturalHeight !== 0) return Promise.resolve();
            return new Promise<void>((res) => {
              img.onload = () => res();
              img.onerror = () => res();
              setTimeout(res, 4000);
            });
          });
          Promise.all(imagePromises).then(() => setTimeout(resolve, 400));
        };
        setTimeout(checkImages, 250);
      });

      setSendStatusMessage('Generating PDF...');
      if (!(await hasVisibleInk(wrapper))) {
        console.warn('Rendered report snapshot is empty — falling back to server-side PDF generator');
        root.unmount();
        container.innerHTML = '';
        return null;
      }

      const blob = await generatePdfBlob(
        wrapper,
        generateFilename(patientName || 'Patient', analysisType as any)
      );

      root.unmount();
      container.innerHTML = '';

      if (!blob || blob.size < 2048) {
        return null;
      }

      setSendStatusMessage('Uploading PDF...');
      const userId = user?.id || 'reports';
      const filePath = `${userId}/whatsapp_${analysisId}_${Date.now()}.pdf`;
      const { error: uploadError } = await supabase.storage
        .from('analysis-pdfs')
        .upload(filePath, blob, {
          contentType: 'application/pdf',
          upsert: true,
        });

      if (uploadError) {
        console.error('PDF upload error:', uploadError);
        return null;
      }

      const { data: urlData } = await supabase.storage
        .from('analysis-pdfs')
        .createSignedUrl(filePath, 3600); // 1 hour

      return urlData?.signedUrl || null;
    } catch (err) {
      console.error('Client PDF snapshot failed:', err);
      return null;
    }
  };

  const handleSend = async () => {
    if (!resolvedPatientId) {
      toast({
        title: 'Missing Patient',
        description: 'Patient ID is required to release the report.',
        variant: 'destructive',
      });
      return;
    }

    if (!resolvedClinicId) {
      toast({
        title: 'Missing Clinic Context',
        description: 'Clinic ID is required for report dispatch.',
        variant: 'destructive',
      });
      return;
    }

    if (hasConsent === false) {
      toast({
        title: 'Consent Required',
        description: 'Patient communication consent is not granted on file. Dispatch blocked.',
        variant: 'destructive',
      });
      return;
    }

    setIsSending(true);
    setSendStatusMessage('Preparing report release...');

    try {
      let clientPdfUrl: string | null = null;
      if (printElement) {
        clientPdfUrl = await generateAndUploadPdf();
      }

      setSendStatusMessage('Sending via WhatsApp...');

      const { data, error } = await invokeWhatsApp('send-report-whatsapp', {
        body: {
          analysisId,
          analysisType,
          patientId: resolvedPatientId,
          clinicId: resolvedClinicId,
          // Compatibility with older deployments; the current service resolves
          // the destination from patientId and never trusts these hints.
          patientPhone: registeredPhone,
          patientName,
          branchId: branchId || null,
          doctorRemarks: remarks.trim() || null,
          ...(clientPdfUrl ? { pdfUrl: clientPdfUrl } : {}),
        },
      });

      if (error) {
        let detail = error.message;
        try {
          const body = await (error as any).context?.json?.();
          if (body?.error) detail = body.error;
        } catch {
          // ignore
        }
        throw new Error(detail || 'Dispatch failed');
      }

      if (data?.skipped) {
        toast({
          title: 'Dispatch Skipped',
          description: data.reason || 'A report dispatch was recently completed for this patient.',
        });
        setIsOpen(false);
        return;
      }

      if (data?.success) {
        toast({
          title: 'Report Sent Successfully',
          description: `Dispatched to ${patientName || 'patient'} (${registeredPhone}). WhatsApp status: Sent.`,
        });

        setDeliveryLog({
          id: data.deliveryLogId || '',
          whatsapp_status: 'sent',
          released_at: new Date().toISOString(),
          report_version: data.version,
        });

        if (onSentSuccess) {
          onSentSuccess();
        }

        setTimeout(() => {
          setIsOpen(false);
        }, 800);
      } else {
        throw new Error(data?.error || 'WhatsApp message rejected by provider');
      }
    } catch (err: any) {
      console.error('Manual report release failed:', err);
      toast({
        title: 'Delivery Failed',
        description: err.message || 'Unable to release report via WhatsApp.',
        variant: 'destructive',
      });
      setDeliveryLog((prev) =>
        prev
          ? { ...prev, whatsapp_status: 'failed', error_details: { error: err.message } }
          : {
              id: '',
              whatsapp_status: 'failed',
              error_details: { error: err.message },
            }
      );
    } finally {
      setIsSending(false);
      setSendStatusMessage('');
    }
  };

  const renderStatusBadge = () => {
    if (!deliveryLog) return null;
    const s = deliveryLog.whatsapp_status;

    if (s === 'delivered') {
      return (
        <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-300 gap-1 text-xs">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Delivered to Patient
        </Badge>
      );
    }
    if (s === 'sent') {
      return (
        <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-300 gap-1 text-xs">
          <Clock className="w-3.5 h-3.5 text-blue-600" /> Sent (Awaiting Delivery)
        </Badge>
      );
    }
    if (s === 'failed') {
      return (
        <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/30 gap-1 text-xs">
          <AlertCircle className="w-3.5 h-3.5 text-destructive" /> Delivery Failed
        </Badge>
      );
    }
    if (s === 'pending' || s === 'queued') {
      return (
        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300 gap-1 text-xs">
          <Loader2 className="w-3.5 h-3.5 text-amber-600 animate-spin" /> In Flight
        </Badge>
      );
    }
    return null;
  };

  const isBlockedByConsent = hasConsent === false;
  const isFailed = deliveryLog?.whatsapp_status === 'failed';

  return (
    <>
      {/* Hidden off-screen container for HTML snapshot rendering */}
      <div
        ref={hiddenContainerRef}
        style={{
          position: 'fixed',
          left: '-9999px',
          top: 0,
          zIndex: -1,
          pointerEvents: 'none',
        }}
        aria-hidden="true"
      />

      {/* Trigger Button if not controlled */}
      {!controlledOpen && (
        triggerButton ? (
          <span onClick={() => setIsOpen(true)}>{triggerButton}</span>
        ) : (
          <Button
            type="button"
            variant={variant}
            size={size}
            className={cn('gap-1.5', className)}
            onClick={() => setIsOpen(true)}
            title="Send report to patient via WhatsApp"
          >
            <FaWhatsapp className="h-4 w-4 text-emerald-600" />
            {!iconOnly && <span>{triggerLabel}</span>}
          </Button>
        )
      )}

      {/* Confirmation & Release Dialog */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-full bg-emerald-100 dark:bg-emerald-950/40 flex items-center justify-center text-emerald-600">
                  <FaWhatsapp className="w-5 h-5" />
                </div>
                <div>
                  <DialogTitle className="text-base font-semibold">
                    Send Report via WhatsApp
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground">
                    Review details before releasing the clinical report directly to the patient.
                  </DialogDescription>
                </div>
              </div>
              {renderStatusBadge()}
            </div>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Patient & Consent Summary Card */}
            <div className="rounded-lg border bg-muted/30 p-3 space-y-2.5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Recipient Patient:</span>
                <span className="font-medium text-foreground">{patientName || 'Loading patient...'}</span>
              </div>

              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Registered Phone:</span>
                <span className="font-mono text-xs font-semibold text-foreground">
                  {registeredPhone ? (registeredPhone.trim().startsWith('+') ? registeredPhone.trim() : `+91${registeredPhone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '').replace(/^0/, '')}`) : 'No registered phone on profile'}
                </span>
              </div>

              <div className="flex items-center justify-between text-sm pt-1 border-t">
                <span className="text-muted-foreground">Communication Consent:</span>
                {isCheckingConsent ? (
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Loader2 className="w-3 h-3 animate-spin" /> Verifying...
                  </span>
                ) : hasConsent === true ? (
                  <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-300 gap-1 text-[11px]">
                    <ShieldCheck className="w-3 h-3 text-emerald-600" /> Consent Verified
                  </Badge>
                ) : (
                  <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/30 gap-1 text-[11px]">
                    <ShieldAlert className="w-3 h-3 text-destructive" /> No Consent on File
                  </Badge>
                )}
              </div>
            </div>

            {/* Consent Block Notice */}
            {isBlockedByConsent && !isCheckingConsent && (
              <Alert variant="destructive" className="py-2.5">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="text-xs">
                  Patient communication consent is not granted in the database. Dispatches are strictly blocked until consent is recorded.
                </AlertDescription>
              </Alert>
            )}

            {/* Failure Retry Banner */}
            {isFailed && (
              <Alert variant="destructive" className="py-2.5">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="text-xs">
                  Previous delivery attempt failed: {deliveryLog?.error_details?.error || 'Provider rejected'}. You can safely retry.
                </AlertDescription>
              </Alert>
            )}

            {/* Doctor Remarks Input */}
            <div className="space-y-1.5">
              <Label htmlFor="doctor-remarks" className="text-xs font-medium">
                Doctor's Note / Remarks (Optional)
              </Label>
              <Textarea
                id="doctor-remarks"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Add clinical observations, medication instructions, or follow-up notes to accompany the PDF report..."
                className="text-xs min-h-[80px]"
                disabled={isSending}
              />
              <p className="text-[11px] text-muted-foreground">
                This note will be included directly in the WhatsApp message text above the PDF attachment.
              </p>
            </div>
          </div>

          <DialogFooter className="flex items-center justify-between sm:justify-between pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsOpen(false)}
              disabled={isSending}
            >
              Cancel
            </Button>

            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={handleSend}
              disabled={isSending || isBlockedByConsent || !registeredPhone || isCheckingConsent}
              className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
            >
              {isSending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{statusMessage || 'Sending...'}</span>
                </>
              ) : isFailed ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Send Report</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>Confirm & Send Report</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ManualReportShareModal;
