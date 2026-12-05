import { MEDIKNO_LOGO_URL } from '@/lib/constants';
import { getReportLanguage } from '@/lib/reportLanguage';
import { ReportDocument, loadImage, sanitize } from './documentEngine';
import { withBilingual } from './bilingual';
import { MORPH_LABELS, type LeprosyResult, type MorphField } from '@/components/leprosy/leprosyTypes';

export interface LeprosyPdfInput {
  result: LeprosyResult;
  images: Record<string, string>;
  patientName?: string;
  screeningId?: string;
  isDoctor: boolean;
}

const txt = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : typeof v === 'object' ? (v as MorphField).finding ?? '' : String(v));

async function buildOnce({ result: r, images, patientName, screeningId, isDoctor }: LeprosyPdfInput) {
  const doc = await ReportDocument.create({
    title: "Hansen's Disease Screening",
    mediknoLogoUrl: MEDIKNO_LOGO_URL,
    patientName,
    reportDate: new Date().toLocaleDateString(),
    reportId: screeningId?.slice(0, 8),
  });
  const prob = Math.max(0, Math.min(100, Math.round(Number(r.leprosy_probability ?? 0))));
  doc.banner({ eyebrow: `${r.risk_level ?? 'low'} risk`, title: `Leprosy probability ${prob}%` });
  if (r.screening_impression) doc.paragraph(r.screening_impression);

  const photos = await Promise.all(Object.entries(images).map(async ([k, v]) => ({ image: await loadImage(v), label: k.replace('_', ' ') })));
  if (photos.length) {
    doc.sectionTitle('Photos');
    doc.imageGrid(photos, 4);
  }

  const rows = Object.keys(MORPH_LABELS)
    .map((k) => {
      const f = r.morphology?.[k] as MorphField | string | undefined;
      if (!f) return null;
      const o = typeof f === 'string' ? { finding: f } : f;
      return [MORPH_LABELS[k], o.finding || '-', o.certainty || ''];
    })
    .filter(Boolean) as string[][];
  if (rows.length) {
    doc.sectionTitle('Morphological features');
    if (r.morphology?.pattern_summary) doc.paragraph(txt(r.morphology.pattern_summary));
    doc.table(['Feature', 'Finding', 'Certainty'], rows, { widths: [0.25, 0.55, 0.2] });
  }
  if (r.cardinal_signs?.length) {
    doc.sectionTitle('WHO cardinal signs');
    doc.table(['Sign', 'Status'], r.cardinal_signs.map((s) => [s.sign, String(s.status).replace('_', ' ')]), { widths: [0.7, 0.3] });
  }
  if (r.differential_diagnoses?.length) {
    doc.sectionTitle('Differential diagnosis');
    r.differential_diagnoses.slice(0, isDoctor ? 6 : 3).forEach((d) => doc.scoreBar(sanitize(d.name), Number(d.likelihood ?? 0), { suffix: '%' }));
  }
  if (r.referral?.to) doc.paragraph(`Referral (${r.referral.urgency ?? 'routine'}): ${r.referral.to}`);
  if (isDoctor && r.recommendations?.length) {
    doc.sectionTitle('Recommendations');
    doc.bullets(r.recommendations);
  }
  if (r.patient_summary) {
    doc.sectionTitle('For the patient');
    doc.paragraph(r.patient_summary);
  }
  doc.callout('AI screening support, not a diagnosis. Clinical correlation required.');
  doc.finalize();
  return doc;
}

export const buildLeprosyReportPdf = (input: LeprosyPdfInput) => withBilingual(getReportLanguage(), () => buildOnce(input));
