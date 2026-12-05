/**
 * Native A4 builder for the consumer skin self-analysis report.
 *
 * Previously this modality was the only scan report still captured with
 * html2canvas and pasted into a single A4 page as one JPEG — text was pixels,
 * scaled down to fit, and blurry when printed. Here the same content the print
 * template shows is typeset with real PDF primitives, so it stays selectable,
 * searchable and paginates properly.
 */
import { MEDIKNO_LOGO_URL } from '@/lib/constants';
import {
  COLORS,
  ReportDocument,
  loadImage,
  sanitize,
  titleCase,
  type DocumentMeta,
} from './documentEngine';
import {
  buildComprehensiveTiles,
  buildZoneTiles,
  extractRoutines,
  getAvgConfidence,
  normalizeSunDamageSigns,
} from '@/consumer/components/reports/self-analysis/skin-helpers';

export interface SkinSelfAnalysisPdfArgs {
  analysis: any;
  patientName?: string;
  clinicName?: string;
  clinicLogoUrl?: string | null;
  clinicAddress?: string | null;
  clinicPhone?: string | null;
  clinicEmail?: string | null;
  patientId?: string | null;
  reportId?: string | null;
  variant?: 'patient' | 'doctor';
}

const num = (v: any): number | null => {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export const buildSkinSelfAnalysisPdf = async (
  args: SkinSelfAnalysisPdfArgs,
): Promise<ReportDocument> => {
  const a = args.analysis || {};
  const isDoctor = args.variant === 'doctor';

  const meta: DocumentMeta = {
    title: isDoctor ? 'Skin Health Report · Physician Copy' : 'Skin Health Report · Patient Copy',
    clinicName: args.clinicName,
    clinicLogoUrl: args.clinicLogoUrl ?? null,
    clinicAddress: args.clinicAddress ?? null,
    clinicPhone: args.clinicPhone ?? null,
    clinicEmail: args.clinicEmail ?? null,
    mediknoLogoUrl: MEDIKNO_LOGO_URL,
    patientName: args.patientName || 'Patient',
    reportDate: a.created_at,
    patientId: args.patientId ?? null,
    reportId: args.reportId ?? (a.id ? `SK-${String(a.id).slice(0, 8).toUpperCase()}` : null),
  };

  const doc = await ReportDocument.create(meta);
  doc.setFooterNote(
    'AI-generated skin health guidance by Medikno. Not a diagnosis; consult a dermatologist for medical advice.',
  );

  const overall = num(a.overall_health_score);
  const image = await loadImage(a.image_url || a.images?.[0] || null);

  const profileBits = [
    a.skin_type ? `${titleCase(a.skin_type)} skin type` : null,
    a.sensitivity_level ? `Sensitivity: ${sanitize(a.sensitivity_level)}` : null,
    a.barrier_strength ? `Barrier: ${sanitize(a.barrier_strength)}` : null,
  ]
    .filter(Boolean)
    .join('  ·  ');

  doc.banner({
    eyebrow: 'Skin health summary',
    title: overall != null ? `Overall skin score ${overall}/100` : 'Skin analysis complete',
    image,
    confidence: num(getAvgConfidence(a.comprehensive_scores)) || null,
  });

  if (profileBits) doc.paragraph(profileBits, { size: 9.5 });

  // ------------------------------------------------------------- key metrics
  const metrics: Array<{ label: string; value: number | null; max?: number; suffix?: string }> = [
    { label: 'Overall skin health', value: overall },
    { label: 'Hydration', value: num(a.hydration_level), suffix: '%' },
    { label: 'Elasticity', value: num(a.elasticity_score) },
    { label: 'Pigmentation', value: num(a.pigmentation_score) },
    { label: 'Collagen', value: num(a.anti_aging_analysis?.collagen_score) },
    { label: 'Barrier function', value: num(a.environmental_impact?.barrier_function) },
    { label: 'UV sensitivity', value: num(a.environmental_impact?.uv_sensitivity) },
  ].filter((m) => m.value != null);

  if (metrics.length) {
    doc.sectionTitle('Key metrics');
    metrics.forEach((m) =>
      doc.scoreBar(m.label, m.value as number, { max: m.max ?? 100, suffix: m.suffix }),
    );
  }

  // ------------------------------------------------------------ skin profile
  const facts: Array<[string, unknown]> = [
    ['Skin type', a.skin_type],
    ['Sensitivity', a.sensitivity_level],
    ['Barrier', a.barrier_strength],
    ['Sebum', a.sebum_production],
    ['Redness', a.redness_level],
    ['Age spots', a.age_spots],
    ['Tone (base)', a.skin_tone?.base],
    ['Undertone', a.skin_tone?.undertone],
    [
      'Biological age',
      a.anti_aging_analysis?.biological_age != null
        ? `${a.anti_aging_analysis.biological_age} yrs`
        : null,
    ],
  ];
  if (facts.some(([, v]) => sanitize(v))) {
    doc.sectionTitle('Skin profile');
    doc.cards(facts, 3);
  }

  // --------------------------------------------------- comprehensive scores
  const tiles = buildComprehensiveTiles(a.comprehensive_scores);
  if (tiles.length) {
    doc.sectionTitle('Comprehensive scores');
    doc.paragraph(
      `AI confidence: ${getAvgConfidence(a.comprehensive_scores)}%  ·  ${tiles.length} indicators evaluated`,
      { size: 8.5, color: COLORS.muted },
    );
    tiles.forEach((t) =>
      doc.scoreBar(titleCase(t.label), t.score, {
        note: isDoctor ? t.rationale : t.rationale ? t.rationale : undefined,
      }),
    );
  }

  // ------------------------------------------------------------------ zones
  const zones = buildZoneTiles(a.facial_zone_map);
  if (zones.length) {
    doc.sectionTitle('Zone-wise concerns');
    doc.table(
      ['Zone', 'Main concern', 'Severity'],
      zones.map((z) => [z.zone, z.topConcern, `${z.severity}/10`]),
      { widths: [3, 6, 2] },
    );
  }

  // ------------------------------------------------------------- sun damage
  const { signs, hadPlaceholder } = normalizeSunDamageSigns(a.sun_damage_signs);
  if (signs.length) {
    doc.sectionTitle('Sun damage indicators');
    doc.table(
      ['Sign', 'Severity'],
      signs.map((s: any) => [s.description, `${s.severity}/100`]),
      { widths: [8, 2] },
    );
  } else if (hadPlaceholder) {
    doc.sectionTitle('Sun damage indicators');
    doc.paragraph('No visible signs of sun damage were detected in this scan.');
  }

  // ---------------------------------------------------------------- routine
  const routine = extractRoutines(a.care_recommendations);
  const routineBlocks: Array<[string, string[]]> = [
    ['Morning routine', routine.morning],
    ['Evening routine', routine.evening],
    ['Weekly care', routine.weekly],
  ].filter(([, list]) => (list as string[]).length) as Array<[string, string[]]>;

  if (routineBlocks.length) {
    doc.sectionTitle('Recommended care routine');
    routineBlocks.forEach(([heading, list]) => {
      doc.paragraph(heading, { size: 9.5, style: 'bold', color: COLORS.ink });
      doc.bullets(list, { max: 12 });
    });
  }

  const actives = Array.isArray(a.recommended_ingredients) ? a.recommended_ingredients : [];
  if (actives.length) {
    doc.sectionTitle('Recommended actives');
    doc.bullets(actives, { max: 12 });
  }

  const lifestyle = a.lifestyle_recommendations;
  if (lifestyle && typeof lifestyle === 'object') {
    const blocks = Object.entries(lifestyle).filter(
      ([, v]) => Array.isArray(v) ? (v as unknown[]).length : sanitize(v),
    );
    if (blocks.length) {
      doc.sectionTitle('Lifestyle guidance');
      blocks.forEach(([key, value]) => {
        doc.paragraph(titleCase(key.replace(/_/g, ' ')), {
          size: 9.5,
          style: 'bold',
          color: COLORS.ink,
        });
        if (Array.isArray(value)) doc.bullets(value as unknown[], { max: 10 });
        else doc.paragraph(value);
      });
    }
  }

  if (Array.isArray(a.warnings) && a.warnings.length) {
    doc.sectionTitle('Precautions');
    doc.bullets(a.warnings, { max: 10 });
  }

  doc.space(2);
  doc.callout(
    'This skin health report is generated from your uploaded photograph using AI. It is intended as personal guidance and does not replace an in-person examination by a dermatologist.',
  );

  doc.finalize();
  return doc;
};
