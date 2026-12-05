import { translateRxHtml } from './rxMultilingual';
import { buildPrescriptionDocument } from './prescriptionTemplate';
import { applyLabPresentation } from './labPresentation';
import { resolveRxStyle } from './rxPrintStyle';
import { supabase } from '@/integrations/supabase/client';
import { buildDocumentFilename } from '@/lib/reports/documentNaming';

/**
 * Single client-side prescription PDF pipeline.
 *
 * The `generate-prescription-pdf` edge function used to store the prescription
 * as an HTML file and hand back its URL as `pdfUrl`, so "Download PDF" only
 * opened a web page and WhatsApp recipients got an HTML link instead of a
 * prescription (issue #45). We now always render a real PDF in the browser
 * (same renderer used by the prescription preview) and, for WhatsApp, upload
 * that PDF through the edge function.
 */

interface PrescriptionRow {
  id: string;
  prescription_number?: string | null;
  prescription_html?: string | null;
  clinic_id?: string | null;
  appointment_id?: string | null;
}

async function loadPrescriptionHtml(prescriptionId: string): Promise<PrescriptionRow> {
  const { data, error } = await supabase
    .from('prescriptions')
    .select('id, prescription_number, prescription_html, clinic_id, appointment_id')
    .eq('id', prescriptionId)
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error('Prescription not found');
  return data as PrescriptionRow;
}

function filenameFor(rx: PrescriptionRow, patientName?: string | null) {
  return buildDocumentFilename({
    documentType: 'Prescription',
    patientName: patientName || null,
    reference: rx.prescription_number || rx.id.slice(0, 8),
  });
}

/**
 * Older saved prescriptions were stored without the clinic letterhead or the
 * Medikno footer — add them at render time (never twice).
 */
async function withLetterheadAndFooter(prescriptionId: string, html: string): Promise<string> {
  let out = html;
  if (!/Powered by Medikno/i.test(out)) {
    out += '<div style="margin-top:14px;text-align:center;font-size:10px;color:#777;">Digitally generated · Powered by Medikno</div>';
  }
  try {
    const { data, error } = await supabase.from('prescriptions').select('clinic_id, appointment_id').eq('id', prescriptionId).maybeSingle();
    if (error) throw error;
    const clinicId = (data as any)?.clinic_id;
    if (!clinicId) return out;

    {
      const { fetchActiveLetterhead, wrapHtmlWithLetterhead, fetchClinicHeaderBranding, buildClinicHeaderHtml } = await import('@/utils/clinicLetterhead');
      let branchId: string | null = null;
      if (data?.appointment_id) {
        const { data: appointment, error: appointmentError } = await supabase.from('appointments')
          .select('branch_id').eq('id', data.appointment_id).eq('clinic_id', clinicId).maybeSingle();
        if (appointmentError) throw appointmentError;
        branchId = appointment?.branch_id ?? null;
      }
      const lh = await fetchActiveLetterhead(clinicId, branchId);
      out = applyLabPresentation(out, resolveRxStyle(lh.margins.rx_style).lab_display);
      if (!lh.url) {
        if (lh.margins.show_header !== false && !out.includes('clinic-print-header')) {
          const branding = await fetchClinicHeaderBranding(clinicId);
          if (branding) {
            const header = branding.headerHtml?.trim() || buildClinicHeaderHtml(branding);
            const wrappedHeader = `<div class="clinic-print-header">${header}</div>`;
            if (out.includes('rx-letterhead-page')) {
              out = out.replace(/(<div class="rx-letterhead-page"[^>]*>)/, `$1${wrappedHeader}`);
            } else out = wrappedHeader + out;
          }
        }
      } else if (!out.includes('lh-art')) {
        // KAN-150: copies saved before the letterhead was uploaded (or on
        // pre-printed paper) carry the page frame without the artwork — add it.
        out = addLetterheadArt(out, wrapHtmlWithLetterhead('', lh)) ?? wrapHtmlWithLetterhead(out, lh);
      }
    }

    // Watermark injection for prescriptions: ALWAYS run regardless of lh.url or pre-existing letterhead
    try {
      const { fetchClinicWatermarkSettings } = await import('@/hooks/useClinicWatermarkSettings');
      const { buildWatermarkHtml, isWatermarkActiveForScope } = await import('@/lib/print/watermark');
      const wmRes = await fetchClinicWatermarkSettings(clinicId);
      if (isWatermarkActiveForScope(wmRes.settings, 'prescriptions') && !out.includes('data-watermark-layer')) {
        const wmHtml = buildWatermarkHtml(wmRes.settings, 'prescriptions', {
          clinicLogoUrl: wmRes.clinicLogoUrl,
          clinicName: wmRes.clinicName,
          customText: wmRes.settings.custom_text,
        });
        if (wmHtml) {
          if (out.includes('rx-letterhead-page')) {
            out = out.replace(/(<div class="rx-letterhead-page"[^>]*>)/, `$1${wmHtml}`);
          } else {
            out = `<div style="position:relative;min-height:100%">${wmHtml}${out}</div>`;
          }
        }
      }
    } catch (wmErr) {
      console.warn('Prescription PDF watermark injection skipped:', wmErr);
    }

    return out;
  } catch {
    return out;
  }
}

/** Put the artwork layer from a freshly built frame into an existing page frame. */
export function addLetterheadArt(html: string, freshFrame: string): string | null {
  if (!html.includes('rx-letterhead-page')) return null;
  const art = freshFrame.match(/<img class="lh-art"[^>]*\/>/)?.[0];
  if (!art) return null;
  return html.replace(/(<div class="rx-letterhead-page"[^>]*>)/, `$1${art}`);
}

/** Render the saved prescription HTML into a real PDF blob on clinic letterhead stationery. */
export async function buildPrescriptionPdf(
  prescriptionId: string,
  patientName?: string | null,
  language?: string,
  htmlOverride?: string
): Promise<{ blob: Blob; filename: string }> {
  // Export is read-only: prefer the current editor, then saved HTML. Structured
  // fields are only a fallback for prescriptions that have no saved document.
  const rx = await loadPrescriptionHtml(prescriptionId);
  const sourceHtml = htmlOverride ?? rx.prescription_html;
  let html: string;
  let filename = filenameFor(rx, patientName);
  if (sourceHtml?.trim()) {
    html = await withLetterheadAndFooter(prescriptionId, sourceHtml);
    if (rx.clinic_id) {
      const { fetchActiveLetterhead } = await import('@/utils/clinicLetterhead');
      let branchId: string | null = null;
      if (rx.appointment_id) {
        const { data, error } = await supabase.from('appointments').select('branch_id').eq('id', rx.appointment_id).eq('clinic_id', rx.clinic_id).maybeSingle();
        if (error) throw error;
        branchId = data?.branch_id ?? null;
      }
      const lh = await fetchActiveLetterhead(rx.clinic_id, branchId);
      const policy = resolveRxStyle(lh.margins.rx_style).multilingual;
      html = await translateRxHtml(html, policy, language ?? policy.default_language);
    }
  } else {
    const doc = await buildPrescriptionDocument(
      prescriptionId,
      language !== undefined ? { language } : undefined,
    );
    html = doc.html;
    filename = doc.filename || filename;
  }
  if (!html?.trim()) throw new Error('Prescription content not available');

  const [{ renderPrintHtml }, { generatePdfBlob }] = await Promise.all([
    import('@/utils/renderPrintElement'),
    import('@/utils/pdfGenerator'),
  ]);

  const rendered = await renderPrintHtml(html);
  try {
    const hasLetterheadPage =
      rendered.container.querySelector('.rx-letterhead-page') !== null ||
      rendered.container.classList.contains('rx-letterhead-page');
    const margins: [number, number, number, number] | undefined = hasLetterheadPage
      ? [0, 0, 0, 0]
      : undefined;

    const blob = await generatePdfBlob(rendered.container, filename, margins);
    if (!blob || blob.size < 2048) throw new Error('Could not generate the prescription PDF');

    return { blob, filename };
  } finally {
    rendered.cleanup();
  }
}

/** Download the prescription as a real PDF (works in browser and native apps). */
export async function downloadPrescriptionPdf(
  prescriptionId: string,
  patientName?: string | null,
  language?: string,
  htmlOverride?: string
): Promise<void> {
  const { blob, filename } = await buildPrescriptionPdf(prescriptionId, patientName, language, htmlOverride);
  const { savePdfBlob } = await import('@/lib/reports/savePdfFile');
  const result = await savePdfBlob(blob, filename);
  if (result.ok === false) throw new Error(result.error);
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the generated PDF'));
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve(result.includes(',') ? result.split(',')[1] : result);
    };
    reader.readAsDataURL(blob);
  });
}

export interface WhatsAppSendResult {
  pdfUrl: string | null;
  whatsAppSent: boolean;
  whatsAppError?: string | null;
}

/** Generate the PDF locally and let the edge function store + WhatsApp it. */
export async function sendPrescriptionOnWhatsApp(
  prescriptionId: string,
  patientName?: string | null,
  language?: string
): Promise<WhatsAppSendResult> {
  // If the browser can't render the PDF, the server builds a real one instead —
  // a blank or HTML file is never sent.
  let pdfBase64: string | null = null;
  let filename: string | null = null;
  try {
    const built = await buildPrescriptionPdf(prescriptionId, patientName, language);
    pdfBase64 = await blobToBase64(built.blob);
    filename = built.filename;
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : 'Could not prepare prescription PDF. Nothing was sent.');
  }

  const { data, error } = await supabase.functions.invoke('generate-prescription-pdf', {
    body: { prescriptionId, sendWhatsApp: true, pdfBase64, pdfFileName: filename ? (filename.endsWith('.pdf') ? filename : `${filename}.pdf`) : null },
  });
  if (error) throw error;
  if ((data as any)?.error) throw new Error(String((data as any).error));
  return {
    pdfUrl: (data as any)?.pdfUrl ?? null,
    whatsAppSent: (data as any)?.whatsAppSent === true,
    whatsAppError: (data as any)?.whatsAppError ?? null,
  };
}

/** Map raw WhatsApp provider errors to a brief, human reason (KAN-17). */
export function shortWhatsAppReason(raw?: string | null): string {
  const s = (raw || '').toLowerCase();
  if (!s) return 'Not delivered';
  if (s.includes('not configured')) return 'WhatsApp not set up';
  if (s.includes('quota') || s.includes('limit')) return 'Message limit reached';
  if (s.includes('not exist') || s.includes('not on whatsapp') || s.includes('not registered')) return 'Number not on WhatsApp';
  if (s.includes('phone') || s.includes('chatid') || s.includes('number') || s.includes('invalid')) return 'Invalid phone number';
  if (s.includes('unauthor') || s.includes('instance') || s.includes('token') || s.includes('401') || s.includes('403')) return 'WhatsApp disconnected';
  if (s.includes('network') || s.includes('fetch') || s.includes('timeout')) return 'Network error';
  return 'Not delivered';
}
