import { withBilingual } from './bilingual';
import { getReportLanguage } from '@/lib/reportLanguage';
/**
 * Deterministic PDF builder for the consumer product scans
 * (medicine, cosmetic, hair product).
 *
 * The old path screenshotted the live DOM with html2canvas, so the page layout
 * — and therefore the alignment of the PDF — depended on the phone's viewport,
 * fonts and lazily loaded images. That is what produced clipped edges, half-cut
 * cards and blank pages.
 *
 * Here the already-structured analysis row is typeset into a fixed A4 layout
 * with real jsPDF primitives: selectable text, measured page breaks, and images
 * placed at a known size. The output is identical on every device.
 */
import { ReportDocument, loadImage, sanitize, titleCase } from './documentEngine';

export type ConsumerProductCategory = 'medicine' | 'cosmetic' | 'hair_product' | 'skin' | 'hair';

export interface ConsumerReportPdfInput {
  category: ConsumerProductCategory;
  /** Product / report name shown in the banner. */
  reportName: string;
  analysis: any;
  imageUrl?: string | null;
  patientName?: string;
  clinicName?: string;
  clinicLogoUrl?: string | null;
  reportId?: string | null;
}

const TITLES: Record<ConsumerProductCategory, string> = {
  medicine: 'Medicine Analysis · Patient Copy',
  cosmetic: 'Cosmetic Analysis · Patient Copy',
  hair_product: 'Hair Product Analysis · Patient Copy',
  skin: 'Skin Health Analysis · Patient Copy',
  hair: 'Hair Health Analysis · Patient Copy',
};

/** Keys never printed: identifiers, plumbing, timestamps, raw payloads. */
const HIDDEN_KEYS = new Set([
  'id',
  'report_id',
  'scan_id',
  'user_id',
  'patient_id',
  'created_at',
  'updated_at',
  'image_url',
  'images',
  'raw_response',
  'raw_analysis',
  'analysis_data',
  'embedding',
  'metadata',
  'plain_english_explanations',
  'image_urls',
  'photo_url',
  'thumbnail_url',
  'clinic_id',
  'branch_id',
  'status',
  'model_used',
  'ai_provider',
  'prompt_version',
  'section_rationales',
]);

/** Scores rendered as bars, in the order they should appear. */
const SCORE_ORDER = [
  'overall_health_score',
  'safety_score',
  'authenticity_score',
  'skin_safety_index',
  'efficacy_score',
  'quality_score',
  'usage_complexity_score',
  'value_for_money_score',
];

const SMALL_SCALE_KEYS = new Set(['comedogenic_rating', 'irritation_rating', 'risk_rating']);

const isNumeric = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const isScoreKey = (k: string) => /(_score|_index)$/.test(k);
const isRatingKey = (k: string) => /_rating$/.test(k) || SMALL_SCALE_KEYS.has(k);

const label = (key: string) => titleCase(key.replace(/_/g, ' '));

/** Flatten an object entry into printable text lines. */
const objectToLines = (value: Record<string, unknown>): string[] =>
  Object.entries(value)
    .filter(([k, v]) => !HIDDEN_KEYS.has(k) && v != null && v !== '' && typeof v !== 'object')
    .map(([k, v]) => `${label(k)}: ${sanitize(v)}`);

/** Turn any array into printable bullet strings. */
const arrayToBullets = (items: unknown[]): string[] =>
  items
    .map((item) => {
      if (item == null) return '';
      if (typeof item === 'object') {
        const lines = objectToLines(item as Record<string, unknown>);
        return lines.join(' — ');
      }
      return sanitize(item);
    })
    .filter(Boolean);

export const buildConsumerProductReportPdf = (
  input: ConsumerReportPdfInput,
): Promise<{ blob: Blob } | null> => withBilingual(getReportLanguage(), () => buildConsumerProductReportPdfOnce(input));

const buildConsumerProductReportPdfOnce = async (
  input: ConsumerReportPdfInput,
): Promise<{ blob: Blob } | null> => {
  const analysis = input.analysis;
  if (!analysis || typeof analysis !== 'object') return null;

  const doc = await ReportDocument.create({
    title: TITLES[input.category] || 'Product Analysis · Patient Copy',
    clinicName: input.clinicName,
    clinicLogoUrl: input.clinicLogoUrl ?? null,
    patientName: input.patientName || 'Patient',
    reportDate: analysis.created_at || new Date().toISOString(),
    reportId: input.reportId ?? analysis.id ?? null,
  });

  const isScan = input.category === 'skin' || input.category === 'hair';
  doc.setFooterNote(
    isScan
      ? `Digitally generated · Powered by Medikno · © ${new Date().getFullYear()} Medikno. AI wellness guidance, not a diagnosis.`
      : `AI-generated product information · Powered by Medikno · © ${new Date().getFullYear()} Medikno. Read the label and consult a professional before use.`,
  );

  const productImage = await loadImage(input.imageUrl);

  // ------------------------------------------------------------------- banner
  const headline = sanitize(input.reportName) || 'Scanned product';
  doc.banner({
    eyebrow: label(input.category),
    title: headline,
    image: productImage,
    confidence: isNumeric(analysis.confidence_score) ? analysis.confidence_score : null,
  });

  // -------------------------------------------------------------------- scores
  const scoreKeys = Object.keys(analysis).filter(
    (k) => !HIDDEN_KEYS.has(k) && isNumeric(analysis[k]) && (isScoreKey(k) || isRatingKey(k)),
  );
  const orderedScores = [
    ...SCORE_ORDER.filter((k) => scoreKeys.includes(k)),
    ...scoreKeys.filter((k) => !SCORE_ORDER.includes(k)),
  ];

  if (orderedScores.length) {
    doc.sectionTitle('Assessment scores');
    orderedScores.forEach((key) => {
      const raw = Number(analysis[key]);
      const max = isRatingKey(key) ? (raw <= 5 ? 5 : 10) : 100;
      doc.scoreBar(label(key), raw, { max });
    });
  }

  // ---------------------------------------------------------------- key facts
  const factPairs: Array<[string, unknown]> = Object.keys(analysis)
    .filter((k) => {
      if (HIDDEN_KEYS.has(k) || isScoreKey(k) || isRatingKey(k)) return false;
      const v = analysis[k];
      if (v == null || v === '') return false;
      if (typeof v === 'boolean') return true;
      if (typeof v === 'number') return true;
      return typeof v === 'string' && v.length <= 60;
    })
    .map((k) => [label(k), typeof analysis[k] === 'boolean' ? (analysis[k] ? 'Yes' : 'No') : analysis[k]]);

  if (factPairs.length) {
    doc.sectionTitle(isScan ? 'Key findings' : 'Product details');
    doc.cards(factPairs, 3);
  }

  // ------------------------------------------------------------- long sections
  const longText: Array<[string, string]> = [];
  const listSections: Array<[string, string[]]> = [];

  Object.keys(analysis).forEach((key) => {
    if (HIDDEN_KEYS.has(key) || isScoreKey(key) || isRatingKey(key)) return;
    const value = analysis[key];
    if (value == null || value === '') return;

    if (Array.isArray(value)) {
      const bullets = arrayToBullets(value);
      if (bullets.length) listSections.push([label(key), bullets]);
      return;
    }
    if (typeof value === 'string') {
      if (value.length > 60) longText.push([label(key), value]);
      return;
    }
    if (typeof value === 'object') {
      // { positive: [], negative: [] } and similar grouped shapes
      Object.entries(value as Record<string, unknown>).forEach(([sub, subValue]) => {
        if (Array.isArray(subValue)) {
          const bullets = arrayToBullets(subValue);
          if (bullets.length) listSections.push([`${label(key)} — ${label(sub)}`, bullets]);
        } else if (typeof subValue === 'string' && subValue.length > 60) {
          longText.push([`${label(key)} — ${label(sub)}`, subValue]);
        }
      });
    }
  });

  // Ingredients and warnings first — the two things a patient looks for.
  const priority = ['Ingredients', 'Warnings', 'Side Effects', 'Drug Interactions'];
  listSections.sort((a, b) => {
    const ai = priority.indexOf(a[0]);
    const bi = priority.indexOf(b[0]);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });

  // Patient copies stay concise: fewer sections, fewer bullets.
  listSections.slice(0, isScan ? 6 : 99).forEach(([heading, bullets]) => {
    doc.sectionTitle(heading);
    doc.bullets(bullets, { max: isScan ? 6 : 40 });
  });

  longText.slice(0, isScan ? 3 : 99).forEach(([heading, text]) => {
    doc.sectionTitle(heading);
    doc.paragraph(text);
  });

  doc.space(2);
  doc.callout(
    isScan ? 'This report is generated by Medikno AI from your photo for general wellness guidance only. It is not a diagnosis or a substitute for advice from a qualified dermatologist.' : 'This report is generated from an image of the product and is intended as general guidance only. It is not a prescription, diagnosis, or a substitute for advice from your doctor or pharmacist.',
  );

  doc.finalize();
  return { blob: doc.blob() };
};
