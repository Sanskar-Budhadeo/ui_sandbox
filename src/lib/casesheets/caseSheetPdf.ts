import { invokeWhatsApp } from '@/lib/invokeWhatsApp';
import { supabase } from '@/integrations/supabase/client';
import { buildDocumentFilename } from '@/lib/reports/documentNaming';
import { waitForContainerImages } from '@/shared/lib/pdf';
import { fetchActiveLetterhead, resolveCurrentClinicId, DEFAULT_MARGINS_MM } from '@/utils/clinicLetterhead';
import { loadPreprintedSetting } from '@/lib/print/preprintedStationery';

export interface WhatsAppCaseSheetResult {
  pdfUrl?: string | null;
  whatsAppSent: boolean;
  whatsAppError?: string | null;
}

export function blobToBase64(blob: Blob): Promise<string> {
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

export const dermPrintStyles = `
  .derm-pdf-wrapper {
    display: block !important;
    color: #000 !important;
    background: #fff !important;
    font-family: Inter, system-ui, -apple-system, sans-serif !important;
    font-size: 11pt !important;
    line-height: 1.45 !important;
    width: 794px !important;
    max-width: 794px !important;
    padding: 24px !important;
    box-sizing: border-box !important;
  }
  .derm-pdf-wrapper * { box-sizing: border-box; }
  .derm-pdf-wrapper img { max-width: 100% !important; height: auto !important; }
  .derm-pdf-wrapper .cs-header { text-align: center; border-bottom: 2px solid #111; padding-bottom: 8px; margin-bottom: 12px; }
  .derm-pdf-wrapper .cs-clinic { font-size: 14pt; font-weight: 700; }
  .derm-pdf-wrapper .cs-title { font-size: 18pt; font-weight: 800; letter-spacing: 2px; margin-top: 4px; }
  .derm-pdf-wrapper .cs-meta { font-size: 9.5pt; color: #333; margin-top: 4px; display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
  .derm-pdf-wrapper .cs-patient { border: 1px solid #ccc; padding: 8px 10px; border-radius: 4px; margin-bottom: 10px; }
  .derm-pdf-wrapper .cs-patient-row { display: flex; gap: 18px; flex-wrap: wrap; }
  .derm-pdf-wrapper .cs-vitals { margin-bottom: 12px; }
  .derm-pdf-wrapper .cs-vitals-grid { display: grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap: 6px 16px; padding: 6px 10px; border: 1px solid #e5e5e5; border-radius: 4px; background: #fafafa; }
  .derm-pdf-wrapper .cs-section { margin-bottom: 14px; page-break-inside: avoid; break-inside: avoid; }
  .derm-pdf-wrapper .cs-h2 { font-size: 12pt; font-weight: 700; border-bottom: 1px solid #111; padding-bottom: 3px; margin: 8px 0 6px; text-transform: uppercase; letter-spacing: 0.5px; }
  .derm-pdf-wrapper .cs-h3 { font-size: 10.5pt; font-weight: 600; margin: 8px 0 3px; color: #222; }
  .derm-pdf-wrapper .cs-section-body { padding-left: 2px; }
  .derm-pdf-wrapper .cs-p { margin: 2px 0 6px; white-space: pre-wrap; }
  .derm-pdf-wrapper .cs-kv { display: inline-flex; gap: 6px; margin-right: 14px; align-items: baseline; }
  .derm-pdf-wrapper .cs-k { font-weight: 600; color: #444; font-size: 9.5pt; }
  .derm-pdf-wrapper .cs-v { color: #000; }
  .derm-pdf-wrapper .cs-kv-grid { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 3px 18px; }
  .derm-pdf-wrapper .cs-table { width: 100%; border-collapse: collapse; margin: 4px 0 8px; font-size: 10pt; }
  .derm-pdf-wrapper .cs-table th, .derm-pdf-wrapper .cs-table td { border: 1px solid #ccc; padding: 4px 6px; text-align: left; vertical-align: top; }
  .derm-pdf-wrapper .cs-table th { background: #f3f3f3; font-weight: 600; }
  .derm-pdf-wrapper .cs-ul { margin: 4px 0 6px 18px; padding: 0; }
  .derm-pdf-wrapper .cs-ul li { margin: 2px 0; }
  .derm-pdf-wrapper .cs-dx-primary { display: inline-flex; align-items: center; gap: 8px; padding: 4px 8px; border: 1px solid #111; border-radius: 4px; font-weight: 600; margin-bottom: 6px; }
  .derm-pdf-wrapper .cs-tag { font-size: 8pt; background: #111; color: #fff; padding: 2px 6px; border-radius: 3px; letter-spacing: 0.5px; }
  .derm-pdf-wrapper .cs-allergy { color: #b00020; font-weight: 600; }
  .derm-pdf-wrapper .cs-footer { margin-top: 18px; border-top: 1px solid #ccc; padding-top: 10px; }
  .derm-pdf-wrapper .cs-sign-row { display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; }
  .derm-pdf-wrapper .cs-sign-block { min-width: 220px; }
  .derm-pdf-wrapper .cs-sign-line { border-top: 1px solid #111; margin-top: 32px; }
  .derm-pdf-wrapper .cs-sign-label { font-size: 9pt; color: #444; margin-top: 2px; }
  .derm-pdf-wrapper .cs-sign-name { font-size: 10pt; font-weight: 600; }
  .derm-pdf-wrapper .cs-generated { font-size: 8.5pt; color: #666; }
  .derm-pdf-wrapper .cs-qna { display: flex; flex-direction: column; gap: 6px; margin: 4px 0 8px; }
  .derm-pdf-wrapper .cs-qna-item { padding: 4px 8px; border-left: 2px solid #ccc; }
  .derm-pdf-wrapper .cs-q { font-weight: 600; font-size: 10pt; color: #111; }
  .derm-pdf-wrapper .cs-a { font-size: 10pt; color: #222; margin-top: 1px; }
  .derm-pdf-wrapper .cs-rx-head { display: flex; gap: 18px; flex-wrap: wrap; margin-bottom: 4px; padding: 4px 8px; background: #fafafa; border: 1px solid #e5e5e5; border-radius: 4px; }
`;

/** Render the current Derma Sheet printable view into a real PDF blob. */
export async function buildCaseSheetPdf(
  caseSheetNumber?: string | null,
  patientName?: string | null,
  clinicId?: string | null,
): Promise<{ blob: Blob; filename: string }> {
  const printRoot = document.querySelector('.derm-print-root') as HTMLElement | null;
  if (!printRoot) {
    throw new Error('Case sheet printable view is not mounted');
  }

  const filename = buildDocumentFilename({
    documentType: 'CaseSheet',
    patientName: patientName || null,
    reference: caseSheetNumber || 'General',
  });

  const host = document.createElement('div');
  host.style.position = 'absolute';
  host.style.left = '-10000px';
  host.style.top = '0';
  host.style.width = '794px';
  host.style.background = '#ffffff';
  host.style.zIndex = '-9999';
  host.style.pointerEvents = 'none';

  const styleEl = document.createElement('style');
  styleEl.textContent = dermPrintStyles;
  host.appendChild(styleEl);

  const clone = printRoot.cloneNode(true) as HTMLElement;
  clone.className = 'derm-pdf-wrapper';
  clone.removeAttribute('aria-hidden');
  host.appendChild(clone);
  document.body.appendChild(host);

  try {
    const cid = clinicId || await resolveCurrentClinicId();
    const letterhead = await fetchActiveLetterhead(cid);
    // Pre-printed paper without uploaded artwork still needs top clearance.
    const pre = await loadPreprintedSetting(cid).catch(() => ({ enabled: false, topMm: 0 }));
    const margins = letterhead.fileName
      ? letterhead.margins
      : pre.enabled ? { ...DEFAULT_MARGINS_MM, top: Math.max(0, pre.topMm) } : null;
    if (margins) clone.style.setProperty('padding', '0', 'important');

    // Watermark injection (Phase 7: case_sheets scope)
    try {
      if (cid) {
        const { data: clinicRow } = await supabase.from('clinics').select('settings, clinic_name, clinic_logo_url').eq('id', cid).maybeSingle();
        const { resolveWatermarkSettings } = await import('@/hooks/useClinicWatermarkSettings');
        const { buildWatermarkHtml, isWatermarkActiveForScope } = await import('@/lib/print/watermark');
        const wmSettings = resolveWatermarkSettings((clinicRow as any)?.settings?.watermark);
        if (isWatermarkActiveForScope(wmSettings, 'case_sheets')) {
          const wmHtml = buildWatermarkHtml(wmSettings, 'case_sheets', {
            clinicLogoUrl: (clinicRow as any)?.clinic_logo_url,
            clinicName: (clinicRow as any)?.clinic_name,
          });
          const wmDiv = document.createElement('div');
          wmDiv.innerHTML = wmHtml;
          if (wmDiv.firstElementChild) {
            clone.style.position = 'relative';
            clone.insertBefore(wmDiv.firstElementChild, clone.firstChild);
          }
        }
      }
    } catch (wmErr) {
      console.warn('Case sheet watermark injection skipped:', wmErr);
    }

    await waitForContainerImages(host);
    const { generatePdfBlob } = await import('@/shared/lib/pdf');
    const blob = await generatePdfBlob(clone, filename, margins
      ? [margins.top, margins.left, margins.bottom, margins.right] : undefined);

    if (!blob || blob.size < 2048) {
      throw new Error('Could not generate the case sheet PDF');
    }

    return { blob, filename };
  } finally {
    if (host.parentNode) {
      document.body.removeChild(host);
    }
  }
}

/** Download the Derma Sheet as a real PDF file. */
export async function downloadCaseSheetPdf(
  caseSheetNumber?: string | null,
  patientName?: string | null,
  clinicId?: string | null,
): Promise<void> {
  const { blob, filename } = await buildCaseSheetPdf(caseSheetNumber, patientName, clinicId);
  const { savePdfBlob } = await import('@/lib/reports/savePdfFile');
  const result = await savePdfBlob(blob, filename);
  if (result.ok === false) throw new Error(result.error);
}

/**
 * Send the Derma Sheet PDF directly to the patient's WhatsApp via Green API.
 * Similar to how prescriptions and scan reports are sent.
 */
export async function sendCaseSheetOnWhatsApp({
  caseSheetId,
  caseSheetNumber,
  patientPhone,
  patientName,
  doctorName,
  clinicId,
  summaryText,
}: {
  caseSheetId: string;
  caseSheetNumber?: string | null;
  patientPhone: string;
  patientName: string;
  doctorName?: string | null;
  clinicId?: string | null;
  summaryText?: string;
}): Promise<WhatsAppCaseSheetResult> {
  let pdfBase64: string | null = null;
  let filename: string | null = null;

  try {
    const built = await buildCaseSheetPdf(caseSheetNumber, patientName, clinicId);
    pdfBase64 = await blobToBase64(built.blob);
    filename = built.filename;
  } catch (err) {
    console.warn('Could not generate client-side Case Sheet PDF:', err);
  }

  // 1. Primary invocation: send-casesheet-whatsapp
  try {
    const { data, error } = await invokeWhatsApp('send-casesheet-whatsapp', {
      body: {
        caseSheetId,
        caseSheetNumber,
        patientPhone,
        patientName,
        doctorName,
        clinicId,
        pdfBase64,
        pdfFileName: filename ? (filename.endsWith('.pdf') ? filename : `${filename}.pdf`) : null,
        messageText: summaryText,
      },
    });

    if (!error && data?.success) {
      return {
        pdfUrl: data.pdfUrl ?? null,
        whatsAppSent: data.fileSent === true || data.success === true,
        whatsAppError: data.error ?? null,
      };
    }

    if (error) {
      console.warn('send-casesheet-whatsapp error, checking fallback:', error);
    }
  } catch (e) {
    console.warn('send-casesheet-whatsapp call failed:', e);
  }

  // 2. Fallback invocation: send-report-whatsapp
  if (!clinicId) throw new Error('Clinic context is required to send the case sheet');
  const { data: caseSheet, error: caseSheetError } = await supabase
    .from('derma_case_sheets')
    .select('patient_id')
    .eq('id', caseSheetId)
    .eq('clinic_id', clinicId)
    .maybeSingle();
  if (caseSheetError || !caseSheet?.patient_id) {
    throw new Error('Unable to identify the case-sheet patient in this clinic');
  }
  const { data: repData, error: repError } = await invokeWhatsApp('send-report-whatsapp', {
    body: {
      analysisId: caseSheetId,
      analysisType: 'case_sheet',
      patientId: caseSheet.patient_id,
      patientPhone,
      patientName,
      clinicId,
      customMessage: summaryText,
    },
  });

  if (repError) throw repError;
  return {
    pdfUrl: repData?.pdfUrl ?? null,
    whatsAppSent: repData?.fileSent === true || repData?.success === true,
    whatsAppError: repData?.fileError || repData?.error || null,
  };
}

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
