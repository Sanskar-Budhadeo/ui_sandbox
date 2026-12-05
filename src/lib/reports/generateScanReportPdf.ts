import { withBilingual } from '@/lib/reports/pdf/bilingual';
import { getReportLanguage } from '@/lib/reportLanguage';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { buildDocumentFilename } from '@/lib/reports/documentNaming';
import { FacialReportPrint } from '@/components/reports/facial/FacialReportPrint';
import { HairReportPrint } from '@/components/reports/hair/HairReportPrint';
import { TargetedSkinReportPrint } from '@/components/reports/skin/TargetedSkinReportPrint';
import { SkinSelfAnalysisReportPrint } from '@/consumer/components/reports/self-analysis/print/SkinSelfAnalysisReportPrint';
import {
  buildFacialPdf,
  buildHairPdf,
  buildTargetedSkinPdf,
  type BuildArgs,
  type ReportVariant,
} from '@/lib/reports/pdf/reportBuilders';
import { buildSkinSelfAnalysisPdf } from '@/lib/reports/pdf/skinSelfAnalysisPdf';
import { fetchReportSectionVisibility } from '@/lib/reports/reportLayoutClient';
import { savePdfBlob, describePdfSave } from '@/lib/reports/savePdfFile';
import { resolveReportPatient } from '@/lib/reports/resolveReportPatient';

export type ScanReportType = 'facial' | 'hair' | 'targeted';
export type ReportAction = 'download' | 'print';

const REPORT_TYPE_FOR_PDF: Record<ScanReportType, 'Facial' | 'Hair' | 'Targeted_Skin'> = {
  facial: 'Facial',
  hair: 'Hair',
  targeted: 'Targeted_Skin',
};

/**
 * Native (vector/text) PDF renderer for the three clinical modalities. Text
 * stays selectable and crisp at any zoom — no html2canvas rasterisation.
 */
const LAYOUT_REPORT_TYPE: Record<ScanReportType, string> = {
  facial: 'comprehensive_facial',
  hair: 'comprehensive_hair',
  targeted: 'targeted_skin',
};

interface ReportBranding {
  clinicName?: string;
  clinicLogoUrl?: string | null;
  clinicAddress?: string | null;
  clinicPhone?: string | null;
  clinicEmail?: string | null;
  doctorName?: string | null;
}

/**
 * Clinic letterhead + reviewing doctor for a scan analysis. Clinic master data
 * (address / phone / email) wins over the doctor profile copy.
 */
const resolveReportBranding = async (analysisData: any): Promise<ReportBranding> => {
  const sessionId = analysisData?.session_id;
  if (!sessionId) return {};
  try {
    const { data: sessionData } = await supabase
      .from('patient_scan_sessions')
      .select('doctor_id, clinic_id')
      .eq('id', sessionId)
      .maybeSingle();

    const branding: ReportBranding = {};

    if ((sessionData as any)?.doctor_id) {
      const { data: doctorData } = await supabase
        .from('doctor_profiles')
        .select('user_id, clinic_name, clinic_logo_url, clinic_address')
        .eq('user_id', (sessionData as any).doctor_id)
        .maybeSingle();
      branding.clinicName = (doctorData as any)?.clinic_name || undefined;
      branding.clinicLogoUrl = (doctorData as any)?.clinic_logo_url || undefined;
      branding.clinicAddress = (doctorData as any)?.clinic_address || undefined;
      if (doctorData?.user_id) {
        const { data: profile } = await supabase.from('profiles').select('full_name').eq('id', doctorData.user_id).maybeSingle();
        branding.doctorName = profile?.full_name || undefined;
      }
    }

    if ((sessionData as any)?.clinic_id) {
      const { data: clinic } = await supabase
        .from('clinics')
        .select('clinic_name, clinic_logo_url, address, phone, email')
        .eq('id', (sessionData as any).clinic_id)
        .maybeSingle();
      if (clinic) {
        branding.clinicName = (clinic as any).clinic_name || branding.clinicName;
        branding.clinicLogoUrl = (clinic as any).clinic_logo_url || branding.clinicLogoUrl;
        branding.clinicAddress = (clinic as any).address || branding.clinicAddress;
        branding.clinicPhone = (clinic as any).phone || null;
        branding.clinicEmail = (clinic as any).email || null;
      }
    }

    return branding;
  } catch (e) {
    console.warn('Could not resolve clinic branding for report', e);
    return {};
  }
};

/** Traceability fields printed in the report header. */
const buildIdentification = (
  analysisData: any,
  reportType: ScanReportType,
  doctorName?: string | null,
  patient?: { patientId: string | null; patientAge: number | null },
) => {
  const rawId = String(analysisData?.id || '');
  const prefix = reportType === 'facial' ? 'FA' : reportType === 'hair' ? 'HA' : 'TS';
  const verified =
    analysisData?.doctor_verified ??
    analysisData?.is_verified ??
    analysisData?.verified ??
    null;
  return {
    patientId: patient?.patientId || null,
    patientAge: patient?.patientAge,
    reportId: rawId ? `${prefix}-${rawId.slice(0, 8).toUpperCase()}` : null,
    bodyArea:
      analysisData?.body_area ||
      analysisData?.body_location ||
      analysisData?.analysis_data?.body_area ||
      null,
    doctorName: analysisData?.doctor_name || doctorName || null,
    verificationStatus:
      verified === null ? 'Pending doctor verification' : verified ? 'Verified by doctor' : 'Pending doctor verification',
    verifiedAt: analysisData?.verified_at || analysisData?.doctor_verified_at || null,
  };
};

/** Consumer self-analysis payloads use their own native builder. */
const isSelfAnalysisSkinPayload = (analysisData: any) =>
  !!analysisData &&
  !!(
    analysisData.comprehensive_scores ||
    analysisData.facial_zone_map ||
    analysisData.anti_aging_analysis ||
    analysisData.environmental_impact
  );

const buildNativePdf = (reportType: ScanReportType, args: BuildArgs) =>
  withBilingual(getReportLanguage(), () => buildNativePdfOnce(reportType, args));

const buildNativePdfOnce = async (reportType: ScanReportType, args: BuildArgs) => {
  // Consumer self-analysis skin scans have a distinct score-led shape.
  if (isSelfAnalysisSkinPayload(args.data)) {
    return buildSkinSelfAnalysisPdf({
      analysis: args.data,
      patientName: args.patientName,
      clinicName: args.clinicName,
      clinicLogoUrl: args.clinicLogoUrl,
      clinicAddress: args.clinicAddress,
      clinicPhone: args.clinicPhone,
      clinicEmail: args.clinicEmail,
      patientId: args.patientId,
      reportId: args.reportId,
      variant: args.variant,
    });
  }

  // Section visibility is governed from Super Admin → Report Studio.
  const sectionVisibility = await fetchReportSectionVisibility(
    'doctor',
    LAYOUT_REPORT_TYPE[reportType],
    args.variant === 'doctor' ? 'doctor' : 'patient',
  );
  const withLayout: BuildArgs = { ...args, sectionVisibility };
  if (reportType === 'facial') return buildFacialPdf(withLayout);
  if (reportType === 'hair') return buildHairPdf(withLayout);
  return buildTargetedSkinPdf(withLayout);
};


// Wait for images inside a container to load (with timeout safety).
const waitForImages = async (container: HTMLElement, maxWait = 5000): Promise<void> => {
  const images = Array.from(container.querySelectorAll('img'));
  if (images.length === 0) return;

  await Promise.all(
    images.map((img) => {
      if (img.src.includes('supabase.co')) img.crossOrigin = 'anonymous';
      if (img.complete && img.naturalHeight !== 0) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const t = setTimeout(() => resolve(), maxWait);
        const done = () => {
          clearTimeout(t);
          img.removeEventListener('load', done);
          img.removeEventListener('error', done);
          resolve();
        };
        img.addEventListener('load', done);
        img.addEventListener('error', done);
      });
    })
  );
};

const printNode = async (node: HTMLElement, title: string): Promise<void> => {
  const styles = Array.from(document.querySelectorAll('style,link[rel="stylesheet"]'))
    .map((n) => n.outerHTML)
    .join('\n');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>${styles}<style>body{margin:0;padding:24px;background:#fff;color:#171717;} .no-print,button,[role="tablist"]{display:none !important;}</style></head><body>${node.innerHTML}</body></html>`;

  const iframe = document.createElement('iframe');
  Object.assign(iframe.style, {
    position: 'fixed',
    right: '0',
    bottom: '0',
    width: '0',
    height: '0',
    border: '0',
  });
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    throw new Error('Could not open print iframe');
  }
  doc.open();
  doc.write(html);
  doc.close();

  const cleanup = () => setTimeout(() => iframe.remove(), 500);
  const trigger = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      cleanup();
    }
  };

  const imgs = Array.from(doc.images);
  if (imgs.length === 0) {
    setTimeout(trigger, 100);
  } else {
    let remaining = imgs.length;
    const done = () => {
      if (--remaining <= 0) setTimeout(trigger, 100);
    };
    imgs.forEach((img) => {
      if (img.complete) done();
      else {
        img.addEventListener('load', done);
        img.addEventListener('error', done);
      }
    });
    setTimeout(trigger, 3000);
  }
};

const PDF_RENDER_WIDTH_PX = 794;

const waitForPaint = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });

const createPdfStage = (widthPx = PDF_RENDER_WIDTH_PX) => {
  const stage = document.createElement('div');
  Object.assign(stage.style, {
    position: 'fixed',
    left: '-10000px',
    top: '0',
    width: `${widthPx}px`,
    maxWidth: `${widthPx}px`,
    minHeight: '1px',
    background: '#ffffff',
    color: '#171717',
    pointerEvents: 'none',
    overflow: 'visible',
    opacity: '1',
    zIndex: '1',
  });
  stage.className = 'printing pdf-render-stage';
  document.body.appendChild(stage);
  return stage;
};

const normalizePdfTree = (root: HTMLElement, widthPx = PDF_RENDER_WIDTH_PX) => {
  Object.assign(root.style, {
    width: `${widthPx}px`,
    maxWidth: `${widthPx}px`,
    minHeight: '1px',
    height: 'auto',
    overflow: 'visible',
    background: '#ffffff',
    color: '#171717',
    opacity: '1',
    position: 'relative',
  });

  root.querySelectorAll<HTMLElement>('.no-print, [data-pdf-exclude], button, [role="tablist"]').forEach((el) => {
    el.style.display = 'none';
  });

  root.querySelectorAll<HTMLElement>('*').forEach((el) => {
    const style = window.getComputedStyle(el);
    if (style.position === 'sticky' || style.position === 'fixed') el.style.position = 'static';
    if (style.overflow !== 'visible') el.style.overflow = 'visible';
    if (style.overflowX !== 'visible') el.style.overflowX = 'visible';
    if (style.overflowY !== 'visible') el.style.overflowY = 'visible';
    if (style.maxHeight !== 'none') el.style.maxHeight = 'none';
    if (style.height && style.height !== 'auto' && el.scrollHeight > el.clientHeight) el.style.height = 'auto';
  });
};

const waitForPdfAssets = async (container: HTMLElement) => {
  await waitForPaint();
  await waitForImages(container, 7000);
  if (document.fonts?.ready) {
    await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 2000))]);
  }
  await waitForPaint();
};

const renderPdfCanvas = async (
  html2canvas: typeof import('html2canvas').default,
  element: HTMLElement,
  widthPx = PDF_RENDER_WIDTH_PX,
): Promise<HTMLCanvasElement> => {
  normalizePdfTree(element, widthPx);
  await waitForPdfAssets(element);
  const height = Math.max(
    Math.ceil(element.scrollHeight),
    Math.ceil(element.getBoundingClientRect().height),
    1,
  );

  return html2canvas(element, {
    scale: 2,
    useCORS: true,
    allowTaint: false,
    backgroundColor: '#ffffff',
    logging: false,
    windowWidth: widthPx,
    windowHeight: height,
    width: widthPx,
    height,
    scrollX: 0,
    scrollY: 0,
  });
};

const canvasHasInk = (canvas: HTMLCanvasElement) => {
  if (!canvas.width || !canvas.height) return false;
  try {
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | null;
    if (!ctx) return true;
    const stepX = Math.max(1, Math.floor(canvas.width / 160));
    const stepY = Math.max(1, Math.floor(canvas.height / 220));
    for (let y = 0; y < canvas.height; y += stepY) {
      const row = ctx.getImageData(0, y, canvas.width, 1).data;
      for (let x = 0; x < canvas.width; x += stepX) {
        const i = x * 4;
        const alpha = row[i + 3];
        if (alpha > 12 && (row[i] < 245 || row[i + 1] < 245 || row[i + 2] < 245)) {
          return true;
        }
      }
    }
    return false;
  } catch {
    return true;
  }
};


const addCanvasPaginated = (
  pdf: any,
  canvas: HTMLCanvasElement,
  opts: { margin?: number; currentY?: number; hasContent?: boolean } = {},
) => {
  const margin = opts.margin ?? 10;
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const contentWidth = pageWidth - margin * 2;
  const contentHeight = pageHeight - margin * 2;
  const pageCanvasHeight = Math.max(1, Math.floor((contentHeight / contentWidth) * canvas.width));
  let sourceY = 0;
  let currentY = opts.currentY ?? margin;
  let hasContent = opts.hasContent ?? false;

  while (sourceY < canvas.height) {
    const remainingMm = pageHeight - margin - currentY;
    const remainingCanvasHeight = Math.max(1, Math.floor((remainingMm / contentWidth) * canvas.width));
    const availableCanvasHeight = currentY > margin ? remainingCanvasHeight : pageCanvasHeight;
    const sliceHeight = Math.min(availableCanvasHeight, canvas.height - sourceY);

    if (sliceHeight <= 2) {
      pdf.addPage();
      currentY = margin;
      hasContent = false;
      continue;
    }

    const slice = document.createElement('canvas');
    slice.width = canvas.width;
    slice.height = sliceHeight;
    const ctx = slice.getContext('2d');
    if (!ctx) throw new Error('Could not prepare PDF page');
    ctx.drawImage(canvas, 0, sourceY, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight);

    const sliceHeightMm = (sliceHeight * contentWidth) / canvas.width;
    if (hasContent && sliceHeightMm > remainingMm + 0.5) {
      pdf.addPage();
      currentY = margin;
      hasContent = false;
      continue;
    }

    pdf.addImage(slice.toDataURL('image/jpeg', 0.95), 'JPEG', margin, currentY, contentWidth, sliceHeightMm);
    sourceY += sliceHeight;
    currentY += sliceHeightMm + 3;
    hasContent = true;

    if (sourceY < canvas.height && currentY > pageHeight - margin - 4) {
      pdf.addPage();
      currentY = margin;
      hasContent = false;
    }
  }

  return { currentY, hasContent };
};



const deliverPdf = async (
  pdf: any,
  filename: string,
  action: ReportAction,
  label: string,
  printWindow?: Window | null,
) => {
  if (action === 'download') {
    // Only claim success once the file has actually been written (native) or
    // the browser download has been triggered without error.
    const result = await savePdfBlob(pdf.output('blob') as Blob, filename);
    const message = describePdfSave(result, label);
    if (result.ok) toast.success(message);
    else toast.error(message);
    return;
  }

  const blob = pdf.output('blob') as Blob;
  const url = URL.createObjectURL(blob);
  const win = printWindow && !printWindow.closed ? printWindow : window.open(url, '_blank');

  if (!win) {
    URL.revokeObjectURL(url);
    const result = await savePdfBlob(blob, filename);
    if (result.ok) toast.success(`Popup blocked — ${describePdfSave(result, label).toLowerCase()}`);
    else toast.error(describePdfSave(result, label));
    return;
  }

  win.location.href = url;
  setTimeout(() => {
    try {
      win.focus();
      win.print();
    } catch {
      // Browser PDF viewers may block scripted print; the PDF tab is still open.
    }
  }, 1000);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  toast.success(`Opening ${label.toLowerCase()} PDF for print…`);
};

interface PatientArgs {
  analysisData: any;
  reportType: ScanReportType;
  patientName: string;
  action: ReportAction;
}

interface BuildPatientPdfArgs {
  analysisData: any;
  reportType: ScanReportType;
  patientName: string;
  /** When true, no browser window is opened (headless/background generation). */
  action?: ReportAction;
}

/**
 * Core: render the patient-facing print report off-screen and rasterise it into
 * a jsPDF document. Shared by download/print and by background (email/WhatsApp)
 * PDF generation so every surface ships the identical score-based layout.
 */
const buildPatientReportPdf = async ({
  analysisData,
  reportType,
  patientName,
  action,
}: BuildPatientPdfArgs): Promise<{ pdf: any; filename: string; printWindow: Window | null }> => {
  if (!analysisData) {
    throw new Error('No analysis data available');
  }


  // Resolve clinic name + logo from session → doctor profile (same lookup
  // as the consumer report page).
  const branding = await resolveReportBranding(analysisData);
  const reportPatient = await resolveReportPatient(analysisData);
  const clinicName = branding.clinicName;
  const clinicLogoUrl = branding.clinicLogoUrl;

  // Normalize the data for the print templates (unwrap unified/clinical wrappers).
  let dataForPrint = analysisData;
  if (reportType === 'facial') {
    const unified = analysisData?.unified_analysis_data;
    const hasUnified = unified && typeof unified === 'object' && Object.keys(unified).length > 0;
    if (hasUnified) {
      dataForPrint = {
        ...analysisData,
        ...unified,
        unified_analysis_data: unified,
        created_at: analysisData?.created_at,
        patient_id: analysisData?.patient_id,
        id: analysisData?.id,
      };
    } else if (analysisData?.clinical_report) {
      dataForPrint = {
        ...analysisData,
        ...analysisData.clinical_report,
        created_at: analysisData?.created_at,
        patient_id: analysisData?.patient_id,
        id: analysisData?.id,
      };
    }
  }
  if (reportType === 'hair' && analysisData?.unified_analysis_data) {
    const hairUnified = analysisData.unified_analysis_data;
    const hasHairUnified = hairUnified && typeof hairUnified === 'object' && Object.keys(hairUnified).length > 0;
    dataForPrint = {
      ...analysisData,
      ...(hasHairUnified ? hairUnified : {}),
      unified_analysis_data: hairUnified,
      created_at: analysisData.created_at,
      patient_id: analysisData.patient_id,
      id: analysisData.id,
    };
  }

  // One naming standard for both audiences (issue #76):
  //   PatientHairReport-CLINIC-PatientName-YYYY-MM-DD.pdf
  //   DoctorHairReport-CLINIC-PatientName-YYYY-MM-DD.pdf
  const patientFilename = buildDocumentFilename({
    documentType: `Patient ${REPORT_TYPE_FOR_PDF[reportType]} Report`,
    patientName,
  });

  // Preferred path: native vector/text PDF (crisp at any zoom) — used for every
  // modality, including consumer self-analysis skin scans.
  {
    const nativeWindow = action === 'print' ? window.open('', '_blank') : null;
    try {
      const nativeDoc = await buildNativePdf(reportType, {
        data: dataForPrint,
        patientName,
        clinicName,
        clinicLogoUrl,
        clinicAddress: branding.clinicAddress,
        clinicPhone: branding.clinicPhone,
        clinicEmail: branding.clinicEmail,
        ...buildIdentification(analysisData, reportType, branding.doctorName, reportPatient),
        variant: 'patient',
      });
      return { pdf: nativeDoc.doc, filename: patientFilename, printWindow: nativeWindow };
    } catch (e) {
      if (nativeWindow && !nativeWindow.closed) nativeWindow.close();
      console.error('Native patient PDF failed, falling back to rasterised layout', e);
    }
  }

  const printWindow = action === 'print' ? window.open('', '_blank') : null;

  const printContainer = createPdfStage();

  const root = createRoot(printContainer);

  try {
    if (reportType === 'facial') {
      flushSync(() =>
        root.render(
          React.createElement(FacialReportPrint, {
            data: dataForPrint,
            patientAge: reportPatient.patientAge,
            patientDisplayId: reportPatient.patientId,
            patientName,
            clinicName,
            clinicLogoUrl,
          } as any)
        )
      );
    } else if (reportType === 'hair') {
      flushSync(() =>
        root.render(
          React.createElement(HairReportPrint, {
            analysis: dataForPrint,
            patientName,
            variant: 'patient',
            clinicName,
            clinicLogoUrl,
          } as any)
        )
      );
    } else {
      const isSelfAnalysisSkin =
        analysisData &&
        (analysisData.comprehensive_scores ||
          analysisData.facial_zone_map ||
          analysisData.anti_aging_analysis ||
          analysisData.environmental_impact);
      if (isSelfAnalysisSkin) {
        flushSync(() =>
          root.render(
            React.createElement(SkinSelfAnalysisReportPrint, {
              analysis: dataForPrint,
              patientName,
              clinicName,
              clinicLogoUrl,
            } as any)
          )
        );
      } else {
        flushSync(() =>
          root.render(
            React.createElement(TargetedSkinReportPrint, {
              analysisData: dataForPrint,
              patientName,
              clinicName,
              clinicLogoUrl,
              variant: 'patient',
            } as any)
          )
        );
      }
    }

    const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
      import('html2canvas'),
      import('jspdf'),
    ]);

    const canvas = await renderPdfCanvas(html2canvas, printContainer);
    if (!canvasHasInk(canvas)) {
      throw new Error('Rendered patient report is empty');
    }

    const pdf = new jsPDF('p', 'mm', 'a4');
    // Full-size, paginated raster fallback — never shrink the whole report onto
    // one page, which used to make clinical text unreadable.
    addCanvasPaginated(pdf, canvas, { margin: 8 });
    const filename = patientFilename;
    return { pdf, filename, printWindow };
  } catch (e) {
    if (printWindow && !printWindow.closed) printWindow.close();
    throw e;
  } finally {
    root.unmount();
    printContainer.remove();
  }
};

/**
 * Generate the patient-facing PDF/print using the same off-screen render path
 * as the actual report page. Excludes doctor clinical UI.
 */
export const generatePatientReportPdf = async ({
  analysisData,
  reportType,
  patientName,
  action,
}: PatientArgs): Promise<void> => {
  try {
    const { pdf, filename, printWindow } = await buildPatientReportPdf({
      analysisData,
      reportType,
      patientName,
      action,
    });
    await deliverPdf(pdf, filename, action, 'Patient report', printWindow);
  } catch (e: any) {
    console.error('Patient report generation failed', e);
    toast.error(`Failed to generate patient report: ${e?.message || 'unknown error'}`);
  }
};

/**
 * Headless variant: returns the patient report as a PDF blob for background
 * delivery (email / WhatsApp) without touching the UI.
 */
export const generatePatientReportPdfBlob = async ({
  analysisData,
  reportType,
  patientName,
}: {
  analysisData: any;
  reportType: ScanReportType;
  patientName: string;
}): Promise<{ blob: Blob; filename: string } | null> => {
  try {
    const { pdf, filename } = await buildPatientReportPdf({
      analysisData,
      reportType,
      patientName,
    });
    return { blob: pdf.output('blob') as Blob, filename };
  } catch (e) {
    console.error('Headless patient report PDF failed', e);
    return null;
  }
};


interface DoctorArgs {
  containerEl: HTMLElement | null;
  patientName: string;
  reportType: ScanReportType;
  action: ReportAction;
  /** When provided, a native (text-based) clinical PDF is produced. */
  analysisData?: any;
  clinicName?: string;
  clinicLogoUrl?: string | null;
}

/**
 * Generate the doctor's clinical PDF. When analysis data is available the
 * document is rendered natively (selectable text, vector charts); otherwise it
 * falls back to snapshotting the on-screen view.
 */
export const generateDoctorReportPdf = async ({
  containerEl,
  patientName,
  reportType,
  action,
  analysisData,
  clinicName,
  clinicLogoUrl,
}: DoctorArgs): Promise<void> => {
  const safeFilename = buildDocumentFilename({
    documentType: `Doctor ${REPORT_TYPE_FOR_PDF[reportType]} Report`,
    patientName,
  });

  if (analysisData) {
    const nativeWindow = action === 'print' ? window.open('', '_blank') : null;
    try {
      const doctorBranding = await resolveReportBranding(analysisData);
      const reportPatient = await resolveReportPatient(analysisData);
      const doc = await buildNativePdf(reportType, {
        data: analysisData,
        patientName,
        clinicName: clinicName || doctorBranding.clinicName,
        clinicLogoUrl: clinicLogoUrl ?? doctorBranding.clinicLogoUrl,
        clinicAddress: doctorBranding.clinicAddress,
        clinicPhone: doctorBranding.clinicPhone,
        clinicEmail: doctorBranding.clinicEmail,
        ...buildIdentification(analysisData, reportType, doctorBranding.doctorName, reportPatient),
        variant: 'doctor' as ReportVariant,
      });
      await deliverPdf(doc.doc, safeFilename, action, "Doctor's report", nativeWindow);
      return;
    } catch (e) {
      if (nativeWindow && !nativeWindow.closed) nativeWindow.close();
      console.error('Native doctor PDF failed, falling back to snapshot', e);
    }
  }

  if (!containerEl) {
    toast.error('Report content is not ready');
    return;
  }

  const printWindow = action === 'print' ? window.open('', '_blank') : null;
  const stage = createPdfStage();

  try {
    const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
      import('html2canvas'),
      import('jspdf'),
    ]);

    const clone = containerEl.cloneNode(true) as HTMLElement;
    stage.appendChild(clone);
    normalizePdfTree(stage);
    await waitForPdfAssets(stage);

    // Render the doctor view as one canvas and slice it across as many A4 pages
    // as it needs at full scale. Capping it to two pages used to squash the
    // clinical text until it was unreadable.
    const canvas = await renderPdfCanvas(html2canvas, clone);
    if (!canvasHasInk(canvas)) throw new Error('Rendered doctor report is empty');

    const pdf = new jsPDF('p', 'mm', 'a4');
    addCanvasPaginated(pdf, canvas, { margin: 8 });

    await deliverPdf(pdf, safeFilename, action, "Doctor's view", printWindow);

  } catch (e: any) {
    console.error("Doctor's view PDF failed", e);
    if (printWindow && !printWindow.closed) printWindow.close();
    toast.error(`PDF download failed: ${e?.message || 'unknown error'}`);
  } finally {
    stage.remove();
  }
};

