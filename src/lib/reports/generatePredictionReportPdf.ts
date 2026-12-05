import { MEDIKNO_LOGO_URL } from '@/lib/constants';
import { ReportDocument, loadImage, sanitize, titleCase } from '@/lib/reports/pdf/documentEngine';
import { withBilingual } from '@/lib/reports/pdf/bilingual';
import { getReportLanguage } from '@/lib/reportLanguage';
import { savePdfBlob, describePdfSave } from '@/lib/reports/savePdfFile';
import { generateFilename } from '@/utils/pdfGenerator';

interface Args {
  scan: any;
  images: any[];
  patient: any;
  clinic: any;
}

async function safeLoadImage(url?: string | null) {
  if (!url) return null;
  try {
    return await loadImage(url);
  } catch (err) {
    console.warn('[generatePredictionReportPdf] Failed to load image:', url, err);
    return null;
  }
}

/**
 * Prediction report typeset natively with jsPDF (no DOM capture — that
 * produced endless loaders/blank files inside the phone apps), then handed to
 * the device file saver on phones or downloaded in the browser.
 */
async function buildOnce({ scan, images, patient, clinic }: Args): Promise<ReportDocument> {
  const proc = scan.prediction_procedures || {};
  const doc = await ReportDocument.create({
    title: 'Prediction Scan Report',
    clinicName: clinic?.clinic_name || clinic?.name,
    clinicLogoUrl: clinic?.clinic_logo_url || clinic?.logo_url,
    mediknoLogoUrl: MEDIKNO_LOGO_URL,
    patientName: patient?.full_name,
    reportDate: new Date(scan.created_at).toLocaleDateString(),
    reportId: String(scan.id).slice(0, 8),
    bodyArea: proc.body_area,
  });
  const [baseline, ...weeks] = await Promise.all([
    safeLoadImage(scan.original_image_url),
    ...images.map((i) => safeLoadImage(i.image_url)),
  ]);
  doc.banner({ eyebrow: titleCase(String(proc.category || '').replace('_', ' & ')), title: sanitize(proc.name) });
  if (proc.description) doc.paragraph(proc.description);
  if (scan.notes) doc.paragraph(`Notes: ${scan.notes}`);
  doc.sectionTitle('Week-wise visualisation');
  const validGrid = [
    ...(baseline ? [{ image: baseline, label: 'Baseline (Today)' }] : []),
    ...images.map((i, idx) => ({ image: weeks[idx], label: `Week ${i.week_number}` })).filter(item => !!item.image),
  ];
  if (validGrid.length > 0) {
    doc.imageGrid(validGrid as any);
  } else {
    doc.paragraph('Visualisation images could not be loaded for print. Please refer to live portal analysis.');
  }
  doc.callout(
    'AI-generated visualisation for illustrative purposes only. Actual clinical outcomes may vary based on individual response, adherence to aftercare and other medical factors. Not a substitute for professional medical advice.',
  );
  doc.finalize();
  return doc;
}

export async function generatePredictionReportPdf(args: Args): Promise<{ title: string; description: string } | null> {
  try {
    const doc = await withBilingual(getReportLanguage(), () => buildOnce(args));
    const filename = generateFilename(args.patient?.full_name || 'Patient', 'Prediction') || `Prediction_${String(args.scan.id).slice(0, 8)}.pdf`;
    const result = await savePdfBlob(doc.blob(), filename);
    if (result.ok === false) throw new Error(result.error);
    return { title: 'PDF saved', description: describePdfSave(result, 'Prediction report') };
  } catch (err: any) {
    console.error('generatePredictionReportPdf error:', err);
    throw new Error(err.message || 'Failed to generate PDF report');
  }
}
