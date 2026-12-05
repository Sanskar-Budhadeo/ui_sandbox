import { supabase } from '@/integrations/supabase/client';
import {
  generatePatientReportPdfBlob,
  type ScanReportType,
} from '@/lib/reports/generateScanReportPdf';

export interface AnalysisReportPdfInput {
  analysisId: string;
  analysisType: string;
  analysisData: any;
  patientName?: string;
}

/**
 * Map the many analysisType strings used across portals onto the three
 * print-report types the shared PDF generator understands.
 */
export const resolveReportType = (analysisType: string): ScanReportType | null => {
  const t = String(analysisType || '').toLowerCase();
  if (t === 'hair') return 'hair';
  if (t === 'skin' || t === 'targeted' || t === 'targeted_skin' || t === 'dermatoscope') return 'targeted';
  if (t === 'facial' || t === 'skin_facial' || t === 'face') return 'facial';
  return null;
};

/**
 * Upload a generated report PDF to the analysis-pdfs bucket and return a
 * signed URL usable for email/WhatsApp delivery.
 */
export const uploadAnalysisReportPdf = async (
  blob: Blob,
  fileName: string,
  expiresInSeconds = 604800,
): Promise<{ pdfUrl: string; fileName: string } | null> => {
  try {
    const path = `client/${crypto.randomUUID()}/${fileName}`;
    const { error: uploadError } = await supabase.storage
      .from('analysis-pdfs')
      .upload(path, blob, { contentType: 'application/pdf', upsert: false });

    if (uploadError) {
      console.error('[analysisReportPdf] upload failed:', uploadError);
      return null;
    }

    const { data: signed, error: signError } = await supabase.storage
      .from('analysis-pdfs')
      .createSignedUrl(path, expiresInSeconds);

    if (signError || !signed?.signedUrl) {
      console.error('[analysisReportPdf] signing failed:', signError);
      return null;
    }

    return { pdfUrl: signed.signedUrl, fileName: path };
  } catch (error) {
    console.error('[analysisReportPdf] upload error:', error);
    return null;
  }
};

/**
 * Render the same score-based patient report shown on screen, upload it, and
 * return a signed URL. Returns null so callers can fall back to the
 * server-side text generator.
 */
export const buildAndUploadAnalysisReportPdf = async (
  input: AnalysisReportPdfInput,
): Promise<{ pdfUrl: string; fileName: string } | null> => {
  const reportType = resolveReportType(input.analysisType);
  if (!reportType || !input.analysisData) return null;

  const generated = await generatePatientReportPdfBlob({
    analysisData: input.analysisData,
    reportType,
    patientName: input.patientName || 'Patient',
  });
  if (!generated) return null;

  const safeName = generated.filename.replace(/\.pdf$/i, '');
  return uploadAnalysisReportPdf(generated.blob, `${safeName}_${input.analysisId}.pdf`);
};
