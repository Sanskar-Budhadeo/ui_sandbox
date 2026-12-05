import { MEDIKNO_LOGO_URL } from '@/lib/constants';
import { facialAgeComparison, scarSeverity } from '@/lib/reports/facialReportValues';
import {
  COLORS,
  ReportDocument,
  loadImage,
  sanitize,
  titleCase,
  toneForUrgency,
  type DocumentMeta,
} from './documentEngine';

export type ReportVariant = 'patient' | 'doctor';

export interface BuildArgs {
  data: any;
  patientName?: string;
  clinicName?: string;
  clinicLogoUrl?: string | null;
  clinicAddress?: string | null;
  clinicPhone?: string | null;
  clinicEmail?: string | null;
  /** Identification metadata printed in the report header. */
  patientId?: string | null;
  patientAge?: number | null;
  reportId?: string | null;
  bodyArea?: string | null;
  doctorName?: string | null;
  verificationStatus?: string | null;
  verifiedAt?: string | null;
  variant: ReportVariant;
  /**
   * DB-driven section visibility (Super Admin → Report Studio). Unknown or
   * missing keys default to visible so builders keep their own defaults.
   */
  sectionVisibility?: Record<string, boolean>;
}

/** Section gate — visible unless the DB layout explicitly hides the key. */
const vis = (args: BuildArgs, key: string): boolean => args.sectionVisibility?.[key] !== false;


const baseMeta = (args: BuildArgs, title: string, reportDate?: string): DocumentMeta => ({
  title,
  clinicName: args.clinicName,
  clinicLogoUrl: args.clinicLogoUrl,
  clinicAddress: args.clinicAddress,
  clinicPhone: args.clinicPhone,
  clinicEmail: args.clinicEmail,
  mediknoLogoUrl: MEDIKNO_LOGO_URL,
  patientName: args.patientName,
  reportDate,
  patientId: args.patientId,
  reportId: args.reportId,
  bodyArea: args.bodyArea,
  doctorName: args.doctorName,
  verificationStatus: args.verificationStatus,
  verifiedAt: args.verifiedAt,
});

const asArray = (value: any): any[] => {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') return [value];
  if (typeof value === 'object') return Object.values(value);
  return [];
};

const num = (value: any): number | null => {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

// ---------------------------------------------------------------------------
// Targeted skin
// ---------------------------------------------------------------------------

const normalizeTargetedSkin = (analysisData: any) => {
  const inner = analysisData?.analysis_data ?? analysisData ?? {};
  const classification = inner?.classification || {};
  const riskAssessment = inner?.risk_assessment || {};
  const lesionChars = inner?.lesion_characteristics || {};
  const measurements = inner?.measurements || {};
  const abcde = inner?.abcde || {};
  const clinicalRec = inner?.clinical_recommendation;
  const clinical = inner?.clinical_assessment || {};
  const findings = inner?.clinical_findings || {};
  const recommendations = inner?.clinical_recommendations || {};

  const rawPd = inner?.primary_diagnosis || clinical?.primary_diagnosis || analysisData?.primary_diagnosis || null;

  const newConfidence =
    typeof classification.confidence === 'number'
      ? Math.round(classification.confidence <= 1 ? classification.confidence * 100 : classification.confidence)
      : classification.confidence_percent;

  const condition =
    rawPd?.condition ||
    rawPd?.name ||
    (typeof rawPd === 'string' ? rawPd : undefined) ||
    classification.primary_prediction ||
    analysisData?.diagnosis_name ||
    'Not specified';

  const confidence =
    num(rawPd?.confidence_percent) ??
    num(rawPd?.diagnostic_confidence_percent) ??
    num(inner?.clinical_scores?.diagnostic_confidence_score) ??
    num(newConfidence);

  const rationale =
    rawPd?.clinical_rationale || rawPd?.rationale || riskAssessment?.rationale || classification?.rationale;

  const severityGrading =
    clinical.severity_grading || {
      overall_severity: inner?.severity_level || riskAssessment?.risk_level,
      urgency_level: inner?.triage_level || riskAssessment?.urgency,
    };

  const descriptive =
    findings.descriptive_features || {
      color: lesionChars.color,
      surface_texture: lesionChars.surface || lesionChars.texture,
      borders: abcde.border?.finding || abcde.border || lesionChars.borders,
      symmetry: abcde.asymmetry?.finding || abcde.asymmetry || lesionChars.symmetry,
      size_mm: measurements.diameter_mm || measurements.longest_axis_mm || abcde.diameter?.value_mm,
      location_specifics: inner?.body_location?.specifics || inner?.body_location?.description,
    };

  const normalizedRecs: any =
    recommendations && (recommendations.immediate_actions || recommendations.follow_up_timeline)
      ? recommendations
      : typeof clinicalRec === 'string'
      ? { immediate_actions: [clinicalRec] }
      : clinicalRec && typeof clinicalRec === 'object'
      ? {
          immediate_actions: clinicalRec.immediate_actions || (clinicalRec.action ? [clinicalRec.action] : undefined),
          follow_up_timeline: clinicalRec.follow_up || clinicalRec.follow_up_timeline,
        }
      : recommendations;

  const dermoscopicRaw = inner?.dermoscopic_features;
  // AT-14: nested objects/arrays must read as text, never "[object Object]".
  const describe = (v: any): string => {
    if (v == null || v === '') return '';
    if (Array.isArray(v)) return v.map(describe).filter(Boolean).join(', ');
    if (typeof v === 'object') {
      if (v.feature || v.name) {
        const label = titleCase(sanitize(v.feature || v.name));
        const st = v.status || v.description || v.value;
        const conf = typeof v.confidence === 'number' ? ` (${Math.round(v.confidence <= 1 ? v.confidence * 100 : v.confidence)}%)` : '';
        return `${label}${st ? `: ${describe(st)}` : ''}${conf}`;
      }
      return Object.entries(v)
        .filter(([, x]) => x != null && x !== '' && x !== false)
        .map(([k, x]) => (x === true ? titleCase(k.replace(/_/g, ' ')) : `${titleCase(k.replace(/_/g, ' '))}: ${describe(x)}`))
        .join('; ');
    }
    if (typeof v === 'boolean') return v ? 'present' : '';
    return sanitize(String(v));
  };
  const dermoscopic = Array.isArray(dermoscopicRaw)
    ? dermoscopicRaw.map((f: any) => (typeof f === 'string' ? f : describe(f) || 'noted')).filter(Boolean)
    : dermoscopicRaw && typeof dermoscopicRaw === 'object'
    ? Object.entries(dermoscopicRaw)
        .filter(([, v]) => v)
        .map(([k, v]) => (v === true ? titleCase(k.replace(/_/g, ' ')) : `${titleCase(k.replace(/_/g, ' '))}: ${describe(v)}`))
    : [];

  // Alternate predictions: new schema (classification.differential_diagnosis with
  // disease/confidence/reason) plus legacy differential lists.
  const differentialRaw = asArray(
    classification?.differential_diagnosis ||
      inner?.differential_diagnoses ||
      clinical?.differential_diagnoses,
  );
  const differentials = differentialRaw
    .map((d: any) => {
      if (typeof d === 'string') return { name: sanitize(d), confidence: null as number | null, reason: '' };
      const confRaw = num(d?.confidence) ?? num(d?.confidence_percent);
      const confidence = confRaw == null ? null : Math.round(confRaw <= 1 ? confRaw * 100 : confRaw);
      return {
        name: sanitize(d?.disease || d?.condition || d?.name),
        confidence,
        reason: sanitize(d?.reason || d?.rationale || d?.justification),
      };
    })
    .filter((d) => d.name);

  return {
    condition,
    confidence,
    rationale,
    explainable: sanitize(inner?.explainable_ai),
    riskSummary: sanitize(riskAssessment?.summary),
    riskLevel: sanitize(riskAssessment?.risk_level),
    clinicalPriority: sanitize(riskAssessment?.clinical_priority),
    severity: severityGrading?.overall_severity || 'Moderate',
    urgency: String(severityGrading?.urgency_level || 'routine'),
    icd10: inner?.icd10_code || inner?.icd_10 || rawPd?.icd10_code,
    differentials,
    surfaceFeatures: lesionChars,
    regionSpecific: inner?.region_specific || analysisData?.region_specific,
    regionKey: inner?.region_key || analysisData?.region_key,
    descriptive,
    morphology: findings.morphology,
    recommendations: normalizedRecs,
    patientSummary:
      inner?.patient_summary || inner?.patient_friendly_summary || clinical?.patient_summary || rationale,
    imageUrl: analysisData?.image_url || inner?.image_url || analysisData?.original_image_url || null,
    region: analysisData?.region || inner?.body_location?.region || inner?.body_location || 'Unspecified region',
    abcde,
    dermoscopic,
    createdAt: analysisData?.created_at,
  };
};


export const buildTargetedSkinPdf = async (args: BuildArgs): Promise<ReportDocument> => {
  const n = normalizeTargetedSkin(args.data);
  const isPatient = args.variant === 'patient';
  const doc = await ReportDocument.create(
    baseMeta(
      args,
      isPatient ? 'Skin Analysis · Patient Copy' : 'Skin Analysis · Physician Copy',
      n.createdAt,
    ),
  );

  const tone = toneForUrgency(n.urgency);
  const image = await loadImage(n.imageUrl);

  doc.banner({
    eyebrow: `${isPatient ? 'Diagnosis' : 'Primary diagnosis'} · ${n.region}`,
    title: n.condition,
    chip: {
      label: isPatient ? tone.label : `${tone.label} · ${sanitize(n.severity)}`,
      fill: tone.fill,
      border: tone.border,
      text: tone.text,
    },
    confidence: n.confidence,
    image,
  });

  // Confidence is already printed inside the diagnosis banner above — printing a
  // second score bar here duplicated the number on every report.


  if (isPatient) {
    if (n.patientSummary) {
      doc.sectionTitle('What this means for you');
      doc.paragraph(n.patientSummary, { size: 10 });
    }
  } else {
    doc.sectionTitle('Clinical rationale');
    doc.paragraph(n.rationale || n.explainable || n.patientSummary || 'Rationale not documented.');
    if (n.explainable && n.explainable !== sanitize(n.rationale)) {
      doc.paragraph(`Explainable AI: ${n.explainable}`, { size: 9 });
    }
    if (n.riskSummary) doc.paragraph(`Risk rationale: ${n.riskSummary}`, { size: 9 });
    const riskLine = [
      n.riskLevel ? `Risk level: ${titleCase(n.riskLevel)}` : null,
      n.clinicalPriority ? `Priority: ${titleCase(n.clinicalPriority)}` : null,
      n.icd10 ? `ICD-10: ${sanitize(n.icd10)}` : null,
    ]
      .filter(Boolean)
      .join('   |   ');
    if (riskLine) doc.paragraph(riskLine, { size: 9, color: COLORS.muted });
  }

  const observed: Array<[string, unknown]> = [
    ['Color', n.descriptive?.color],
    ['Texture', n.descriptive?.surface_texture],
    ['Border', n.descriptive?.borders],
    ['Symmetry', n.descriptive?.symmetry],
  ];
  if (!isPatient) {
    observed.push(['Size', n.descriptive?.size_mm ? `${n.descriptive.size_mm} mm` : null]);
    observed.push(['Lesion type', n.morphology?.primary_lesion_type]);
    observed.push(['Location', n.descriptive?.location_specifics]);
  }
  if (vis(args, 'key_findings') && observed.some(([, v]) => sanitize(v))) {
    doc.sectionTitle(isPatient ? 'What we observed' : 'Descriptive features');
    doc.cards(observed, isPatient ? 2 : 3);
  }

  if (!isPatient) {
    const sf = n.surfaceFeatures || {};
    const surfaceCards = ([
      ['Finding type', sf.category],
      ['Shape', sf.shape],
      ['Surface', sf.surface],
      ['Texture', sf.texture],
      ['Elevation', sf.elevation],
      ['Border type', sf.border_type],
      ['Symmetry', sf.symmetry],
      ['Pigmentation pattern', sf.pigmentation_pattern],
      ['Dominant colour', sf.dominant_color],
      [
        'Secondary colours',
        Array.isArray(sf.secondary_colors) ? sf.secondary_colors.join(', ') : sf.secondary_colors,
      ],
    ] as Array<[string, unknown]>).filter(([, v]) => sanitize(v));
    if (vis(args, 'surface_features') && surfaceCards.length) {
      doc.sectionTitle('Surface features');
      doc.cards(surfaceCards, 3);
    }

    const abcdeRows: unknown[][] = [
      ['A - Asymmetry', n.abcde?.asymmetry?.finding ?? n.abcde?.asymmetry],
      ['B - Border', n.abcde?.border?.finding ?? n.abcde?.border],
      ['C - Color', n.abcde?.color?.finding ?? n.abcde?.color],
      ['D - Diameter', n.abcde?.diameter?.value_mm ? `${n.abcde.diameter.value_mm} mm` : n.abcde?.diameter],
      ['E - Evolution', n.abcde?.evolution?.finding ?? n.abcde?.evolution],
    ].filter((row) => sanitize(row[1]));
    if (vis(args, 'key_findings') && abcdeRows.length) {
      doc.sectionTitle('ABCDE assessment');
      doc.table(['Criterion', 'Finding'], abcdeRows, { widths: [1, 2.4] });
    }

    if (vis(args, 'differential_diagnosis') && n.differentials.length) {
      doc.sectionTitle('Alternate predictions (differential diagnoses)');
      doc.table(
        ['Condition', 'Confidence', 'Why considered'],
        n.differentials.slice(0, 6).map((d) => [
          d.name,
          d.confidence != null ? `${d.confidence}%` : '-',
          d.reason || '-',
        ]),
        { widths: [1.2, 0.6, 2.2], size: 9 },
      );
    }

    const regionEntries = Object.entries(
      (n.regionSpecific && typeof n.regionSpecific === 'object' && !Array.isArray(n.regionSpecific)
        ? n.regionSpecific
        : {}) as Record<string, unknown>,
    )
      .map(([k, v]) => [
        titleCase(k.replace(/_/g, ' ')),
        Array.isArray(v) ? v.map((x) => sanitize(x)).filter(Boolean).join(', ') : sanitize(v),
      ] as [string, string])
      .filter(([, v]) => v);
    if (vis(args, 'region_findings') && regionEntries.length) {
      doc.sectionTitle(`${titleCase(String(n.regionKey || n.region || 'Region').replace(/_/g, ' '))} findings`);
      doc.table(['Parameter', 'Finding'], regionEntries, { widths: [1.1, 2.3], size: 9 });
    }

    if (vis(args, 'key_findings') && n.dermoscopic.length) {
      doc.sectionTitle('Dermoscopic findings');
      doc.bullets(n.dermoscopic, { max: 12, size: 9 });
    }
  }


  const actions = asArray(n.recommendations?.immediate_actions);
  if (vis(args, 'guidance') && actions.length) {
    doc.sectionTitle(isPatient ? 'Recommended next steps' : 'Management plan');
    doc.bullets(actions, { ordered: true, max: isPatient ? 5 : 8 });
  }
  // Always print a concrete review interval, derived from priority when the model
  // omits a timeline, so the report never leaves follow-up unstated.
  const priorityText = `${n.clinicalPriority ?? ''} ${n.riskLevel ?? ''} ${n.urgency ?? ''}`;
  const derivedFollowUp = /urgent|immediate|high/i.test(priorityText)
    ? 'Review within 1 week'
    : /moderate/i.test(priorityText)
      ? 'Review in 4-6 weeks'
      : 'Review in 3 months';
  doc.paragraph(
    `Follow-up: ${sanitize(n.recommendations?.follow_up_timeline || derivedFollowUp)}`,
    { size: 9, style: 'bold' },
  );

  // Single disclaimer per document — rendered once per page footer.
  doc.setFooterNote(
    isPatient
      ? 'This report is generated by Medikno DermAI Vision as decision support. Please review it with your treating physician. It does not replace an in-person consultation or biopsy where indicated.'
      : 'AI-generated decision support (Medikno DermAI Vision). Clinical correlation required. Histopathology remains the gold standard where diagnostic uncertainty persists.',
  );

  doc.finalize();
  return doc;
};

// ---------------------------------------------------------------------------
// Hair
// ---------------------------------------------------------------------------

const toTen = (value: any): number => {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Number((n > 10 ? n / 10 : n).toFixed(1));
};

export const buildHairPdf = async (args: BuildArgs): Promise<ReportDocument> => {
  const analysis = args.data || {};
  const overall = analysis.overall_analysis || {};
  const primary = overall.primary_diagnosis || {};
  const clinicalAssessment = overall.comprehensive_clinical_assessment || {};
  const severity = clinicalAssessment.severity_grading || {};
  const pattern = clinicalAssessment.pattern_analysis || {};
  const isPatient = args.variant === 'patient';

  const doc = await ReportDocument.create(
    baseMeta(
      args,
      isPatient ? 'Hair Analysis · Patient Copy' : 'Hair Analysis · Physician Copy',
      analysis.created_at,
    ),
  );

  const healthScore = toTen(analysis.overall_health_score);
  const tone = toneForUrgency(severity.treatment_urgency);

  doc.banner({
    eyebrow: 'Primary diagnosis',
    title: primary.name || 'Scalp & hair assessment',
    chip: {
      label: `${tone.label} · ${sanitize(severity.overall_severity || primary.severity_level || 'Moderate')}`,
      fill: tone.fill,
      border: tone.border,
      text: tone.text,
    },
    confidence: num(primary.confidence_percentage) ?? num(primary.diagnostic_confidence_percent),
  });

  doc.scoreBar('Overall hair health', healthScore, { max: 10, suffix: '/10' });

  const summaryCards: Array<[string, unknown]> = [
    ['Severity', severity.overall_severity || primary.severity_level || 'Moderate'],
    ['Classification', primary.classification_stage || primary.norwood_hamilton_stage],
    ['Urgency', titleCase(severity.treatment_urgency || 'Routine')],
  ];
  if (!isPatient) summaryCards.push(['Progression', severity.progression_velocity]);
  doc.cards(summaryCards, 3);

  const concerns = asArray(overall.primary_concerns);
  if (vis(args, 'primary_concerns') && concerns.length) {
    doc.sectionTitle('Primary concerns');
    doc.bullets(concerns, { max: 6 });
  }

  const regions = [
    { name: 'Frontal', data: analysis.frontal_analysis },
    { name: 'Crown', data: analysis.crown_analysis },
    { name: 'Left side', data: analysis.left_side_analysis },
    { name: 'Right side', data: analysis.right_side_analysis },
    { name: 'Back', data: analysis.back_analysis },
    { name: 'Macro', data: analysis.macro_analysis },
  ].filter((r) => r.data);

  if (vis(args, 'zone_scores') && regions.length) {
    doc.sectionTitle('Zone-wise scores');
    regions.forEach(({ name, data }) => {
      const score = toTen((data as any)?.region_health_score);
      const note = isPatient
        ? undefined
        : sanitize((data as any)?.clinical_rationale || (data as any)?.summary);
      doc.scoreBar(name, score, { max: 10, suffix: '/10', note });
    });
  }

  if (vis(args, 'trichoscopic_findings') && !isPatient && regions.length) {
    doc.sectionTitle('Trichoscopic findings');
    const rows = regions.map(({ name, data }) => {
      const tf = (data as any)?.trichoscopic_findings || {};
      const ia = (data as any)?.inflammation_assessment || {};
      return [
        name,
        `${toTen((data as any)?.region_health_score)}/10`,
        tf.miniaturization_percentage != null ? `${tf.miniaturization_percentage}%` : '-',
        tf.terminal_vellus_ratio != null ? `${tf.terminal_vellus_ratio}:1` : '-',
        tf.follicular_units_per_cm2 ?? '-',
        tf.yellow_dots_count ?? 0,
        `Grade ${ia.erythema_grade ?? '0'}`,
      ];
    });
    doc.table(['Zone', 'Score', 'Miniat.', 'T:V', 'FU/cm2', 'Yellow dots', 'Erythema'], rows, {
      widths: [1.5, 1, 1.1, 0.9, 1, 1.2, 1.1],
    });
  }

  if (!isPatient && primary.clinical_rationale) {
    doc.sectionTitle('Clinical rationale');
    doc.paragraph(primary.clinical_rationale);
  }

  if (!isPatient) {
    const evidence = asArray(primary.supporting_evidence);
    if (evidence.length) {
      doc.sectionTitle('Supporting evidence');
      doc.bullets(evidence, { max: 6 });
    }
    const patternCards: Array<[string, unknown]> = [
      ['Symmetry', pattern.symmetry],
      ['Activity level', pattern.activity_level],
      ['Progression stage', pattern.progression_stage],
    ];
    if (patternCards.some(([, v]) => sanitize(v))) {
      doc.sectionTitle('Pattern analysis');
      doc.cards(patternCards, 3);
    }
  }

  const photoUrls: Array<{ url: string; label: string }> = [];
  [['Frontal', analysis.frontal_analysis], ['Crown', analysis.crown_analysis], ['Left side', analysis.left_side_analysis],
   ['Right side', analysis.right_side_analysis], ['Back', analysis.back_analysis], ['Trichoscopy', analysis.macro_analysis]]
    .forEach(([label, d]: any) => { const u = d?.image_url || analysis[`${String(label).toLowerCase().replace(' ', '_')}_image_url`]; if (typeof u === 'string' && u) photoUrls.push({ url: u, label }); });
  if (!photoUrls.length && typeof analysis.image_url === 'string') photoUrls.push({ url: analysis.image_url, label: 'Scalp' });
  if (photoUrls.length) {
    const photos = await Promise.all(photoUrls.map(async (p) => ({ image: await loadImage(p.url), label: p.label })));
    if (photos.some((p) => p.image)) { doc.sectionTitle('Trichology photos'); doc.imageGrid(photos.filter((p) => p.image), 3); }
  }

  if (!isPatient) {
    const ddx = asArray(overall.differential_diagnoses || clinicalAssessment.differential_diagnoses)
      .map((d: any) => (typeof d === 'string' ? d : sanitize(d?.name || d?.condition || d))).filter(Boolean);
    if (ddx.length) { doc.sectionTitle('Differential diagnoses'); doc.bullets(ddx, { max: 6 }); }
    const labs = asArray(overall.suggested_investigations || overall.lab_investigations || clinicalAssessment.suggested_investigations || clinicalAssessment.lab_tests)
      .map((d: any) => (typeof d === 'string' ? d : sanitize(d?.test || d?.name || d))).filter(Boolean);
    if (labs.length) { doc.sectionTitle('Suggested investigations'); doc.bullets(labs, { max: 8 }); }
  }

  const recs = [
    ...asArray(overall.treatment_recommendations),
    ...asArray(analysis.recommendations),
    ...asArray(overall.recommendations),
    ...asArray(clinicalAssessment.recommendations),
  ].map((r: any) => (typeof r === 'string' ? r : sanitize(r?.recommendation || r?.title || r)));
  if (vis(args, 'guidance') && recs.filter(Boolean).length) {
    doc.sectionTitle('Recommendations');
    doc.bullets(recs, { ordered: true, max: 8 });
  }

  doc.setFooterNote(
    isPatient
      ? 'This hair analysis is generated by Medikno DermAI Vision as decision support. Please review it with your treating physician before starting or changing treatment.'
      : 'AI-generated trichology decision support (Medikno DermAI Vision). Clinical correlation and trichoscopy review required.',
  );

  doc.finalize();
  return doc;
};

// ---------------------------------------------------------------------------
// Facial
// ---------------------------------------------------------------------------

const toTenScore = (value: any): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const clamped = Math.max(0, n);
  return Number((clamped > 10 ? clamped / 10 : clamped).toFixed(1));
};

const formatMetricLabel = (key: string): string => {
  const spaced = key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();
  return titleCase(spaced);
};

const collectMetricScores = (data: any): Array<[string, number, unknown]> => {
  const out: Array<[string, number, unknown]> = [];
  const seen = new Set<string>();

  const pushMetric = (label: string, rawScore: any, assessment?: unknown) => {
    const cleanLabel = formatMetricLabel(label);
    if (!cleanLabel || seen.has(cleanLabel.toLowerCase())) return;
    const score = toTenScore(rawScore);
    if (score == null) return;
    seen.add(cleanLabel.toLowerCase());
    out.push([cleanLabel, score, assessment]);
  };

  const processObject = (obj: any, depth = 0) => {
    if (!obj || typeof obj !== 'object' || depth > 3) return;

    Object.entries(obj).forEach(([key, val]) => {
      if (val === null || val === undefined) return;

      // Skip administrative, image, identity, and date fields
      if (
        /^(id|patient_id|session_id|clinic_id|user_id|doctor_id|created_at|updated_at|deleted_at|image_url|primary_image_url|.*_image_url|image_metadata|ai_provider|analysis_version|version)$/i.test(
          key,
        )
      ) {
        return;
      }

      // 1. Direct number: e.g. { hydration: 8 } or { hydration: 75 }
      if (typeof val === 'number' || (typeof val === 'string' && Number.isFinite(Number(val)) && val.trim() !== '')) {
        if (!/^(age|chronological_age|image_quality|count|confidence|order)$/i.test(key)) {
          pushMetric(key, val);
        }
        return;
      }

      // 2. Metric descriptor object: e.g. { score: 8, assessment: '...' }
      if (typeof val === 'object' && !Array.isArray(val)) {
        const itemObj = val as Record<string, any>;
        const scoreCandidate = itemObj.score ?? itemObj.value ?? itemObj.healthScore;
        if (scoreCandidate !== undefined && Number.isFinite(Number(scoreCandidate))) {
          const assessment = itemObj.assessment || itemObj.rationale || itemObj.note || itemObj.description;
          pushMetric(key, scoreCandidate, assessment);
          return;
        }

        // 3. Nested category group (e.g. { texture_surface: { smoothness: { score: 8 } } })
        processObject(val, depth + 1);
      }
    });
  };

  const unified =
    data?.unified_analysis_data && typeof data.unified_analysis_data === 'object'
      ? data.unified_analysis_data
      : null;

  const scoringSources = [
    data?.comprehensive_scoring,
    unified?.comprehensive_scoring,
    data?.acne_classification ? { acne_classification: data.acne_classification } : null,
    unified?.acne_classification ? { acne_classification: unified.acne_classification } : null,
    data?.skin_metrics,
    unified?.skin_metrics,
    data?.detailed_scoring,
    unified?.detailed_scoring,
    data?.severity_scores,
    unified?.severity_scores,
    data?.comprehensive_scores,
  ];

  for (const src of scoringSources) {
    if (src && typeof src === 'object') {
      processObject(src, 0);
    }
  }

  // If few or no metrics were extracted, fall back to regional analyses
  if (out.length < 3) {
    const regional = data?.regional_analysis || unified?.regional_analysis;
    if (regional && typeof regional === 'object') {
      Object.entries(regional).forEach(([region, rVal]: [string, any]) => {
        if (!rVal || typeof rVal !== 'object') return;
        if (rVal.overall_score !== undefined && Number.isFinite(Number(rVal.overall_score))) {
          pushMetric(`${region} health`, rVal.overall_score, rVal.treatment_focus || rVal.lesion_mapping);
        }
        processObject(rVal, 1);
      });
    }

    const legacyRegions = [
      ['Forehead', data?.forehead_analysis || unified?.forehead_analysis],
      ['Right cheek', data?.right_cheek_analysis || unified?.right_cheek_analysis],
      ['Left cheek', data?.left_cheek_analysis || unified?.left_cheek_analysis],
      ['Nose', data?.nose_analysis || unified?.nose_analysis],
      ['Chin', data?.chin_analysis || unified?.chin_analysis],
    ];
    for (const [rName, rData] of legacyRegions) {
      if (rData && typeof rData === 'object') {
        if (rData.overall_score !== undefined && Number.isFinite(Number(rData.overall_score))) {
          pushMetric(`${rName} overall`, rData.overall_score);
        }
        processObject(rData, 1);
      }
    }
  }

  return out;
};

export const buildFacialPdf = async (args: BuildArgs): Promise<ReportDocument> => {
  const data = { ...args.data, ...args.data?.clinical_report };
  const unified =
    data.unified_analysis_data &&
    typeof data.unified_analysis_data === 'object' &&
    Object.keys(data.unified_analysis_data).length > 0
      ? data.unified_analysis_data
      : null;

  const summary = {
    ...(data.overall_analysis || {}),
    ...(unified?.overall_analysis || {}),
    ...(data.executive_summary || {}),
    ...(unified?.executive_summary || {}),
    ...(data.clinical_assessment || {}),
    ...(unified?.clinical_assessment || {}),
  };

  const scoring = data.comprehensive_scoring || unified?.comprehensive_scoring || {};
  const bio =
    data.biological_age_assessment ||
    unified?.biological_age_assessment ||
    data.overall_analysis?.biological_age_assessment ||
    {};
  const metadata = data.report_metadata || unified?.report_metadata || {};
  const isPatient = args.variant === 'patient';

  const doc = await ReportDocument.create(
    baseMeta(
      args,
      isPatient ? 'Facial Analysis · Patient Copy' : 'Facial Analysis · Physician Copy',
      data.created_at || metadata.analysis_date,
    ),
  );

  const primaryDiag = data.primary_diagnosis || unified?.primary_diagnosis;
  const diagName =
    typeof primaryDiag === 'string'
      ? primaryDiag
      : primaryDiag?.name || primaryDiag?.condition || null;

  const treatmentPriority =
    summary.treatment_priority ||
    (data.triage_level && data.triage_level !== 'routine' ? data.triage_level : null) ||
    summary.priority;
  const tone = toneForUrgency(treatmentPriority);

  const diagConfidence =
    num(primaryDiag?.confidence_percentage) ??
    num(primaryDiag?.diagnostic_confidence_percent) ??
    num(primaryDiag?.confidence);

  const assessmentTitle = sanitize(
    summary.assessment_level ||
      summary.clinical_severity ||
      diagName ||
      (data.triage_level ? `${titleCase(data.triage_level)} triage` : null) ||
      'Comprehensive facial analysis',
  );

  doc.banner({
    eyebrow: 'Facial skin assessment',
    title: assessmentTitle,
    chip: treatmentPriority
      ? { label: `Priority · ${sanitize(treatmentPriority)}`, fill: tone.fill, border: tone.border, text: tone.text }
      : undefined,
    confidence: diagConfidence,
  });

  const metrics = collectMetricScores(data);

  const overall = toTenScore(
    summary.overall_score ??
      summary.overall_health_score ??
      summary.health_score ??
      data.overall_health_score ??
      unified?.overall_health_score ??
      data.overall_analysis?.overall_health_score ??
      data.overall_analysis?.health_score ??
      unified?.overall_analysis?.overall_health_score,
  );
  const derivedOverall =
    overall ??
    (metrics.length > 0
      ? Number((metrics.reduce((sum, [, sc]) => sum + sc, 0) / metrics.length).toFixed(1))
      : null);

  if (derivedOverall != null) {
    doc.scoreBar('Overall skin score', derivedOverall, { max: 10, suffix: '/10' });
  }

  const clinicalSeverity =
    summary.clinical_severity ||
    data.clinical_assessment?.clinical_severity ||
    data.clinical_assessment?.severity_level ||
    primaryDiag?.severity_level ||
    (data.triage_level ? titleCase(data.triage_level) : null);

  const prognosis =
    summary.prognosis ||
    data.clinical_assessment?.prognosis ||
    data.clinical_assessment?.outlook;

  const headline: Array<[string, unknown]> = [
    ['Primary diagnosis', diagName],
    ['Clinical severity', clinicalSeverity],
    ['GAGS score', summary.gags_score],
    ['IGA score', summary.iga_score],
    ['Prognosis', prognosis],
    ['Triage level', data.triage_level ? titleCase(data.triage_level) : null],
  ];
  const validHeadline = headline.filter(([, v]) => sanitize(v));
  if (validHeadline.length > 0) {
    doc.sectionTitle('Clinical assessment');
    doc.cards(validHeadline, Math.min(validHeadline.length, 2));
  }

  const rawConcerns =
    summary.primary_concerns ||
    data.overall_analysis?.primary_concerns ||
    data.overall_analysis?.key_findings ||
    data.clinical_assessment?.key_findings ||
    unified?.executive_summary?.primary_concerns ||
    data.key_findings;
  const concerns = asArray(rawConcerns)
    .map((c) => sanitize(c))
    .filter(Boolean);
  if (vis(args, 'key_findings') && concerns.length) {
    doc.sectionTitle(isPatient ? 'Key findings' : 'Critical findings');
    doc.bullets(concerns, { max: 6 });
  }

  if (vis(args, 'skin_age') && bio.biological_skin_age != null && Number.isFinite(Number(bio.biological_skin_age))) {
    doc.sectionTitle('Biological skin age');
    const ageCards: Array<[string, unknown]> = [];
    const age = facialAgeComparison(bio.chronological_age, bio.biological_skin_age, args.patientAge);
    ageCards.push(['Chronological age', age.chronologicalAge !== null ? `${age.chronologicalAge} years` : 'Not recorded']);
    ageCards.push(['Biological skin age', `${bio.biological_skin_age} years`]);
    if (age.difference !== null) {
      const diff = age.difference;
      const diffStr = `${diff > 0 ? '+' : ''}${diff} years ${diff > 0 ? '(older)' : diff < 0 ? '(younger)' : '(matching)'}`;
      ageCards.push(['Difference', diffStr]);
    }
    doc.cards(ageCards, ageCards.length > 2 ? 3 : 2);
    const drivers = asArray(bio.aging_drivers);
    if (drivers.length) doc.bullets(drivers, { max: 4, size: 9 });
    if (!isPatient && bio.clinical_implications) doc.paragraph(bio.clinical_implications, { size: 9 });
  }

  const skinType =
    scoring?.skin_type_classification ||
    data.skin_type_classification ||
    unified?.skin_type_classification ||
    data.overall_analysis?.skin_type_classification;
  const rawSkinType = data.skin_type || data.overall_analysis?.skin_type || unified?.overall_analysis?.skin_type;

  const fitzpatrick =
    skinType?.fitzpatrick_type?.type ||
    skinType?.fitzpatrick_type ||
    (rawSkinType?.fitzpatrick ? `Type ${rawSkinType.fitzpatrick}` : null);
  const skinCharacter =
    skinType?.skin_character?.type ||
    skinType?.skin_character ||
    (typeof rawSkinType === 'string' ? rawSkinType : rawSkinType?.character || null);

  const skinCards: Array<[string, unknown]> = [];
  if (fitzpatrick) skinCards.push(['Fitzpatrick type', fitzpatrick]);
  if (skinCharacter) skinCards.push(['Skin character', skinCharacter]);
  if (vis(args, 'skin_type') && skinCards.length) {
    doc.sectionTitle('Skin type & character');
    doc.cards(skinCards, 2);
  }

  if (vis(args, 'parameter_scores') && metrics.length) {
    doc.sectionTitle('Parameter scores');
    const comedones = metrics.filter(([label]) => /\b(blackheads|whiteheads)\b/i.test(label));
    const ordered = [...comedones, ...metrics.filter(metric => !comedones.includes(metric))];
    const scarLabels = new Set(Object.keys(scoring.scar_typing || {}).map(formatMetricLabel));
    ordered.slice(0, isPatient ? 12 : 28).forEach(([label, score, assessment]) => {
      const isScar =
        scarLabels.has(label) ||
        /\b(ice[- ]?pick|boxcar|rolling|hypertrophic)\b/i.test(label);
      const note = isScar ? `${scarSeverity(score).label} presence${!isPatient && assessment ? `: ${sanitize(assessment)}` : ''}` : isPatient ? undefined : assessment;
      doc.scoreBar(label, score, { max: 10, suffix: '/10', note, lowerIsBetter: isScar });
    });
  }

  const rawRegions = data.regional_analysis || unified?.regional_analysis;
  const legacyRegionEntries: Record<string, any> = {};
  const legacyRegionMap: Array<[string, any]> = [
    ['forehead', data.forehead_analysis || unified?.forehead_analysis],
    ['right_cheek', data.right_cheek_analysis || unified?.right_cheek_analysis],
    ['left_cheek', data.left_cheek_analysis || unified?.left_cheek_analysis],
    ['nose', data.nose_analysis || unified?.nose_analysis],
    ['chin', data.chin_analysis || unified?.chin_analysis],
    ['eye_area', data.eye_area_analysis || unified?.eye_area_analysis],
  ];
  legacyRegionMap.forEach(([k, v]) => {
    if (v && typeof v === 'object') legacyRegionEntries[k] = v;
  });
  const regions =
    rawRegions && typeof rawRegions === 'object' && Object.keys(rawRegions).length > 0
      ? rawRegions
      : Object.keys(legacyRegionEntries).length > 0
      ? legacyRegionEntries
      : null;

  if (!isPatient && vis(args, 'regional_analysis') && regions) {
    doc.sectionTitle('Regional analysis');
    Object.entries(regions).forEach(([key, region]: [string, any]) => {
      if (!region || typeof region !== 'object') return;
      const score = toTenScore(region.overall_score?.health_score ?? region.overall_score ?? region.health_score);
      doc.paragraph(titleCase(key.replace(/_region$|_profile$/g, '')), { size: 11 });
      if (score !== null) doc.scoreBar('Regional health', score, { max: 10, suffix: '/10' });
      doc.bullets(asArray(region.key_findings), { size: 9 });
      if (region.treatment_focus) doc.paragraph(`Treatment focus: ${sanitize(region.treatment_focus)}`, { size: 9 });
    });
  }

  const suitability =
    data.risk_profiling?.procedural_suitability ||
    unified?.risk_profiling?.procedural_suitability ||
    data.procedural_suitability ||
    unified?.procedural_suitability ||
    data.clinical_assessment?.procedural_suitability;
  if (!isPatient && vis(args, 'procedural_suitability') && suitability) {
    doc.sectionTitle('Procedural suitability assessment');
    Object.entries(suitability).forEach(([key, value]: [string, any]) => {
      doc.paragraph(titleCase(key), { size: 11 });
      if (typeof value !== 'object' || value === null) { doc.paragraph(sanitize(value), { size: 9 }); return; }
      doc.table(['Assessment', 'Details'], Object.entries(value).map(([field, entry]) => [titleCase(field), entry]), { size: 9 });
    });
  }

  const rawRecommendations =
    data.recommendations ||
    unified?.recommendations ||
    summary.recommendations ||
    data.treatment_suggestions ||
    unified?.treatment_suggestions ||
    data.cosmetic_recommendations?.cosmetic_recommendations ||
    data.cosmetic_recommendations?.treatments ||
    data.procedural_recommendations ||
    data.clinical_assessment?.treatment_guidance ||
    data.clinical_assessment?.recommendations;

  const recommendations = asArray(rawRecommendations)
    .map((r: any) => (typeof r === 'string' ? r : sanitize(r?.recommendation || r?.title || r?.action || r?.name || r)))
    .filter(Boolean);

  if (vis(args, 'guidance') && recommendations.length) {
    doc.sectionTitle(isPatient ? 'General care guidance' : 'Management plan');
    doc.bullets(recommendations, { ordered: true, max: 8 });
  }

  doc.setFooterNote(
    isPatient
      ? 'This facial analysis is generated by Medikno DermAI Vision as decision support. Please review it with your treating physician before starting any treatment.'
      : 'AI-generated decision support (Medikno DermAI Vision). Clinical correlation required for treatment planning.',
  );

  doc.finalize();
  return doc;
};
