import React, { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { printHtmlDocument } from '@/utils/printHtmlDocument';
import { toast } from 'sonner';
import {
  FileSignature,
  Printer,
  Copy,
  ExternalLink,
  Send,
  Loader2,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Package,
} from 'lucide-react';

interface ConsentTermItem {
  title?: string;
  text?: string;
  body?: string;
}

const DEFAULT_DECLARATION_TEXT =
  'I confirm that I have read and understood all the above terms and conditions. I voluntarily agree to the package validity, session schedule, advance payment requirements, and no-refund policy. I accept these terms and conditions and agree to abide by them.';

function getConsentTerms(consent: any): ConsentTermItem[] {
  const raw = consent?.terms_snapshot ?? consent?.terms_and_conditions;
  return Array.isArray(raw) ? raw : [];
}

function getConsentContactNumber(consent: any): string {
  return consent?.contact_number || consent?.patient_phone || '-';
}

function getConsentExpiryLabel(consent: any): string {
  const expiry = consent?.valid_until || consent?.package_expiry_date;
  return expiry ? format(new Date(expiry), 'dd/MM/yyyy') : 'Lifetime / No Expiry';
}

function getConsentDeclaration(consent: any): string {
  return consent?.declaration_snapshot || consent?.declaration_text || DEFAULT_DECLARATION_TEXT;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  clinicId?: string | null;
  patientPackageId?: string | null;
}

export function PackageConsentViewerDialog({
  open,
  onOpenChange,
  patientId,
  clinicId,
  patientPackageId,
}: Props) {
  const [consents, setConsents] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sendingWa, setSendingWa] = useState(false);
  const [clinicName, setClinicName] = useState<string>('');

  useEffect(() => {
    if (!open || !patientId) return;
    let stale = false;
    setLoading(true);

    (async () => {
      try {
        let query = supabase
          .from('patient_package_consents' as any)
          .select('*')
          .eq('patient_id', patientId)
          .order('created_at', { ascending: false });

        if (clinicId) {
          query = query.eq('clinic_id', clinicId);
        }

        const { data, error } = await query;
        if (error) throw error;

        if (!stale) {
          const list = (data as any[]) || [];
          setConsents(list);
          if (patientPackageId) {
            const match = list.find((c) => c.patient_package_id === patientPackageId);
            setSelectedId(match ? match.id : list[0]?.id || null);
          } else {
            setSelectedId(list[0]?.id || null);
          }
        }

        // Fetch clinic name if available
        if (clinicId) {
          const { data: clinicData } = await supabase
            .from('clinics')
            .select('clinic_name')
            .eq('id', clinicId)
            .maybeSingle();
          if (clinicData?.clinic_name && !stale) {
            setClinicName(clinicData.clinic_name);
          }
        }
      } catch (e: any) {
        console.error('Failed to load package consents', e);
        if (!stale) toast.error('Could not load package consent records');
      } finally {
        if (!stale) setLoading(false);
      }
    })();

    return () => {
      stale = true;
    };
  }, [open, patientId, clinicId, patientPackageId]);

  const activeConsent = consents.find((c) => c.id === selectedId) || consents[0] || null;

  const handleResendWhatsApp = async () => {
    if (!activeConsent?.patient_package_id) return;
    setSendingWa(true);
    try {
      const { data, error } = await supabase.functions.invoke('send-package-consent-whatsapp', {
        body: { patient_package_id: activeConsent.patient_package_id },
      });
      if (error) throw error;
      if (data?.success) {
        toast.success(data.message || 'WhatsApp declaration link sent to patient');
        // Update local consent whatsapp timestamp
        setConsents((prev) =>
          prev.map((c) => (c.id === activeConsent.id ? { ...c, whatsapp_sent_at: new Date().toISOString() } : c))
        );
      } else {
        toast.error(data?.message || 'Could not send WhatsApp message');
      }
    } catch (e: any) {
      toast.error(e?.message || 'Failed to dispatch WhatsApp link');
    } finally {
      setSendingWa(false);
    }
  };

  const handleCopyLink = () => {
    if (!activeConsent?.token) return;
    const url = `${window.location.origin}/package-consent/${activeConsent.token}`;
    navigator.clipboard.writeText(url);
    toast.success('Consent form link copied to clipboard');
  };

  const handleOpenLink = () => {
    if (!activeConsent?.token) return;
    const url = `${window.location.origin}/package-consent/${activeConsent.token}`;
    window.open(url, '_blank');
  };

  const handlePrint = () => {
    if (!activeConsent) return;
    const isSigned = activeConsent.status === 'signed';
    const cName = activeConsent.clinic_name || clinicName || 'CLINIC';
    const terms = getConsentTerms(activeConsent);

    const termsHtml = terms
      .map(
        (t, idx) => `
        <div style="margin-bottom: 14px;">
          <strong style="color: #0f172a; font-size: 13px;">${idx + 1}. ${t.title || 'Term'}:</strong>
          <span style="color: #334155; font-size: 13px; line-height: 1.5;"> ${t.text ?? t.body ?? ''}</span>
        </div>
      `
      )
      .join('');

    const signatureHtml = isSigned && activeConsent.signature_data
      ? `<img src="${activeConsent.signature_data}" style="max-height: 60px; max-width: 180px; object-fit: contain; margin-bottom: 4px;" alt="Signature" /><br/>
         <div style="border-top: 1px solid #94a3b8; width: 180px; margin-top: 4px;"></div>
         <span style="font-size: 11px; color: #64748b;">Signed digitally on ${activeConsent.signed_at ? format(new Date(activeConsent.signed_at), 'dd/MM/yyyy h:mm a') : 'N/A'}</span>`
      : `<div style="border-bottom: 1px solid #94a3b8; width: 180px; height: 35px; margin-bottom: 4px;"></div>
         <span style="font-size: 11px; color: #64748b;">(Pending Signature)</span>`;

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 750px; margin: 0 auto; padding: 40px; color: #0f172a; background: #fff;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h1 style="font-size: 20px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; color: #1e3a8a; margin: 0 0 6px 0;">${cName}</h1>
          <h2 style="font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #475569; margin: 0;">PACKAGE BOOKING CONSENT FORM</h2>
        </div>

        <div style="margin-bottom: 24px;">
          <h3 style="font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; color: #1e293b; margin: 0 0 8px 0;">PATIENT DETAILS</h3>
          <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
            <tr>
              <td style="width: 18%; border: 1px solid #cbd5e1; padding: 8px 10px; font-weight: 600; background: #f8fafc;">Patient Name:</td>
              <td style="width: 32%; border: 1px solid #cbd5e1; padding: 8px 10px;">${activeConsent.patient_name || '-'}</td>
              <td style="width: 18%; border: 1px solid #cbd5e1; padding: 8px 10px; font-weight: 600; background: #f8fafc;">Contact Number:</td>
              <td style="width: 32%; border: 1px solid #cbd5e1; padding: 8px 10px;">${getConsentContactNumber(activeConsent)}</td>
            </tr>
            <tr>
              <td style="border: 1px solid #cbd5e1; padding: 8px 10px; font-weight: 600; background: #f8fafc;">Booked Package:</td>
              <td style="border: 1px solid #cbd5e1; padding: 8px 10px;">${activeConsent.package_name || '-'}</td>
              <td style="border: 1px solid #cbd5e1; padding: 8px 10px; font-weight: 600; background: #f8fafc;">Total Sessions:</td>
              <td style="border: 1px solid #cbd5e1; padding: 8px 10px;">${activeConsent.total_sessions ?? '-'}</td>
            </tr>
            <tr>
              <td style="border: 1px solid #cbd5e1; padding: 8px 10px; font-weight: 600; background: #f8fafc;">Package Expiry Date:</td>
              <td colspan="3" style="border: 1px solid #cbd5e1; padding: 8px 10px;">${getConsentExpiryLabel(activeConsent)}</td>
            </tr>
          </table>
        </div>

        <div style="margin-bottom: 24px;">
          <h3 style="font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; color: #1e293b; margin: 0 0 12px 0;">TERMS AND CONDITIONS</h3>
          ${termsHtml}
        </div>

        <div style="margin-bottom: 30px;">
          <h3 style="font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; color: #1e293b; margin: 0 0 8px 0;">PATIENT DECLARATION</h3>
          <p style="font-size: 12px; line-height: 1.6; color: #334155; margin: 0;">
            ${getConsentDeclaration(activeConsent)}
          </p>
        </div>

        <div style="display: flex; justify-content: space-between; align-items: flex-end; margin-top: 40px; padding-top: 20px;">
          <div>
            <div style="font-size: 12px; font-weight: 600; color: #1e293b; margin-bottom: 8px;">Patient Signature:</div>
            ${signatureHtml}
          </div>
          <div style="text-align: right;">
            <div style="font-size: 12px; font-weight: 600; color: #1e293b; margin-bottom: 35px;">For ${cName}</div>
            <div style="border-top: 1px solid #94a3b8; width: 180px; margin-left: auto;"></div>
            <span style="font-size: 11px; color: #64748b;">Authorized Signature</span>
          </div>
        </div>

        <div style="margin-top: 50px; pt: 10px; border-top: 1px solid #f1f5f9; display: flex; justify-content: space-between; font-size: 10px; color: #94a3b8;">
          <span>${cName} | Package Booking Consent Form</span>
          <span>Page 1</span>
        </div>
      </div>
    `;

    printHtmlDocument(html, `Package-Consent-${activeConsent.patient_name || 'Patient'}`);
  };

  const isSigned = activeConsent?.status === 'signed';
  const terms = getConsentTerms(activeConsent);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-3xl overflow-y-auto p-4 sm:p-6">
        <DialogHeader className="pb-3 border-b border-border">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
              <FileSignature className="h-5 w-5 text-primary shrink-0" />
              <span>Package Booking Consent & Declaration</span>
            </DialogTitle>

            {/* If patient has multiple package consents, allow selecting */}
            {consents.length > 1 && (
              <Select value={selectedId || ''} onValueChange={setSelectedId}>
                <SelectTrigger className="w-full sm:w-[240px] h-8 text-xs">
                  <SelectValue placeholder="Select package..." />
                </SelectTrigger>
                <SelectContent>
                  {consents.map((c) => (
                    <SelectItem key={c.id} value={c.id} className="text-xs">
                      {c.package_name || 'Package'} ({c.status})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </DialogHeader>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground gap-2">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <p className="text-sm">Loading package consent...</p>
          </div>
        ) : !activeConsent ? (
          <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
            <Package className="h-10 w-10 text-muted-foreground/40 mb-3" />
            <p className="text-sm font-medium text-foreground">No package consent found</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-xs">
              When a patient books or purchases a package, the declaration link is automatically sent via WhatsApp.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Action Bar & Status */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-muted/40 border border-border">
              <div className="flex items-center gap-2">
                {isSigned ? (
                  <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white gap-1 text-xs">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Consent Signed
                  </Badge>
                ) : (
                  <Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400 gap-1 text-xs">
                    <Clock className="h-3.5 w-3.5" /> Pending Signature
                  </Badge>
                )}
                {activeConsent.signed_at && (
                  <span className="text-xs text-muted-foreground">
                    Signed on {format(new Date(activeConsent.signed_at), 'd MMM yyyy, h:mm a')}
                  </span>
                )}
                {activeConsent.whatsapp_sent_at && !activeConsent.signed_at && (
                  <span className="text-xs text-muted-foreground">
                    WhatsApp sent {format(new Date(activeConsent.whatsapp_sent_at), 'd MMM, h:mm a')}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1"
                  disabled={sendingWa}
                  onClick={handleResendWhatsApp}
                  title="Send or resend the declaration link to patient's WhatsApp"
                >
                  {sendingWa ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  <span>{activeConsent.whatsapp_sent_at ? 'Resend WhatsApp' : 'Send WhatsApp'}</span>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1"
                  onClick={handleCopyLink}
                  title="Copy link to clipboard"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Link</span>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1"
                  onClick={handleOpenLink}
                  title="Open public form"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open</span>
                </Button>
                <Button
                  size="sm"
                  variant="default"
                  className="h-7 text-xs gap-1"
                  onClick={handlePrint}
                  title="Print or save as PDF"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print / PDF</span>
                </Button>
              </div>
            </div>

            {/* Document Preview (A4 style matching reference image) */}
            <div className="border border-border/80 rounded-lg p-5 sm:p-8 bg-card shadow-sm space-y-6">
              <div className="text-center border-b border-border/60 pb-4">
                <h2 className="text-base sm:text-lg font-bold tracking-wider uppercase text-primary">
                  {activeConsent.clinic_name || clinicName || 'THE CLINIC'}
                </h2>
                <p className="text-xs sm:text-sm font-semibold tracking-wider uppercase text-muted-foreground mt-0.5">
                  PACKAGE BOOKING CONSENT FORM
                </p>
              </div>

              {/* Patient Details Table */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-foreground mb-2">
                  PATIENT DETAILS
                </h3>
                <div className="border border-border rounded overflow-hidden text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-border">
                    <div className="grid grid-cols-3 divide-x divide-border">
                      <div className="p-2 font-medium bg-muted/30 col-span-1">Patient Name:</div>
                      <div className="p-2 col-span-2 text-foreground font-semibold">
                        {activeConsent.patient_name || '-'}
                      </div>
                    </div>
                    <div className="grid grid-cols-3 divide-x divide-border border-t sm:border-t-0">
                      <div className="p-2 font-medium bg-muted/30 col-span-1">Contact Number:</div>
                      <div className="p-2 col-span-2 text-foreground">
                        {getConsentContactNumber(activeConsent)}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-border border-t border-border">
                    <div className="grid grid-cols-3 divide-x divide-border">
                      <div className="p-2 font-medium bg-muted/30 col-span-1">Booked Package:</div>
                      <div className="p-2 col-span-2 text-foreground font-semibold">
                        {activeConsent.package_name || '-'}
                      </div>
                    </div>
                    <div className="grid grid-cols-3 divide-x divide-border border-t sm:border-t-0">
                      <div className="p-2 font-medium bg-muted/30 col-span-1">Total Sessions:</div>
                      <div className="p-2 col-span-2 text-foreground">
                        {activeConsent.total_sessions ?? '-'}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 divide-y divide-border border-t border-border">
                    <div className="grid grid-cols-6 divide-x divide-border">
                      <div className="p-2 font-medium bg-muted/30 col-span-2 sm:col-span-1">
                        Expiry Date:
                      </div>
                      <div className="p-2 col-span-4 sm:col-span-5 text-foreground">
                        {getConsentExpiryLabel(activeConsent)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Terms and Conditions */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-foreground mb-3">
                  TERMS AND CONDITIONS
                </h3>
                <div className="space-y-3 text-xs leading-relaxed text-muted-foreground">
                  {terms.map((term, idx) => (
                    <div key={idx}>
                      <span className="font-semibold text-foreground">
                        {idx + 1}. {term.title || 'Term'}:
                      </span>{' '}
                      <span>{term.text ?? term.body ?? ''}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Patient Declaration */}
              <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4" /> PATIENT DECLARATION
                  </h3>
                  {isSigned && (
                    <Badge variant="outline" className="text-[11px] bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300">
                      Agreed & Signed
                    </Badge>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-foreground/90">
                  {getConsentDeclaration(activeConsent)}
                </p>
              </div>

              {/* Signatures */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-border">
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-foreground block">
                    Patient Signature:
                  </span>
                  {isSigned && activeConsent.signature_data ? (
                    <div className="border border-border/80 rounded bg-background p-2 inline-block">
                      <img
                        src={activeConsent.signature_data}
                        alt="Patient Signature"
                        className="max-h-16 max-w-[200px] object-contain"
                      />
                      <p className="text-[10px] text-muted-foreground mt-1 border-t border-border/40 pt-0.5">
                        {activeConsent.signed_at
                          ? format(new Date(activeConsent.signed_at), 'dd/MM/yyyy h:mm a')
                          : 'Signed'}
                      </p>
                    </div>
                  ) : (
                    <div className="border border-dashed border-muted-foreground/30 rounded p-4 text-center">
                      <p className="text-xs text-muted-foreground italic">
                        Awaiting patient digital signature
                      </p>
                      <Button
                        size="sm"
                        variant="link"
                        className="h-6 text-xs text-primary p-0 mt-1"
                        disabled={sendingWa}
                        onClick={handleResendWhatsApp}
                      >
                        Resend WhatsApp Link
                      </Button>
                    </div>
                  )}
                </div>

                <div className="space-y-2 flex flex-col justify-end items-start sm:items-end text-left sm:text-right">
                  <span className="text-xs font-semibold text-foreground">
                    For {activeConsent.clinic_name || clinicName || 'The Clinic'}
                  </span>
                  <div className="w-44 border-b border-muted-foreground/50 h-10 mb-1" />
                  <span className="text-[11px] text-muted-foreground">Authorized Signature</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
