import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import {
  User,
  MapPin,
  Stethoscope,
  Clock,
  Camera,
  ShieldCheck,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  FileText,
  Activity,
  Ruler,
  Layers,
  ScanLine,
  ZoomIn,
  X,
} from 'lucide-react';
import { LesionOverlayCanvas, type LesionGeometry } from './LesionOverlayCanvas';
import { RegionSpecificFindings } from './RegionSpecificFindings';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';

interface DoctorInfo {
  full_name?: string | null;
  specialization?: string | null;
  medical_license_number?: string | null;
  signature_image_url?: string | null;
}

interface ClinicInfo {
  name?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
}

interface DesktopDermReportProps {
  data: any;
  patientName?: string;
  patientId?: string;
  patientAge?: string | number;
  patientSex?: string;
  patientSkinType?: string;
  bodyLocation?: string;
  deviceId?: string;
  createdAt?: string;
  images: string[];
  doctor?: DoctorInfo | null;
  /** Clinic letterhead details printed in the header and footer. */
  clinic?: ClinicInfo | null;
  /** Taxonomy region key used to title the region-specific findings section. */
  regionKey?: string | null;
}

type Severity = 'excellent' | 'good' | 'average' | 'poor' | 'critical' | 'neutral';

const severityFromLabel = (s?: string): Severity => {
  if (!s) return 'neutral';
  const v = s.toLowerCase();
  if (v.includes('severe') || v.includes('critical') || v.includes('high') || v.includes('urgent')) return 'critical';
  if (v.includes('moderate') || v.includes('poor')) return 'poor';
  if (v.includes('mild') || v.includes('fair') || v.includes('average')) return 'average';
  if (v.includes('good') || v.includes('minimal') || v.includes('low')) return 'good';
  if (v.includes('excellent') || v.includes('none')) return 'excellent';
  return 'neutral';
};

const sevText: Record<Severity, string> = {
  excellent: 'text-scoring-excellent',
  good: 'text-scoring-good',
  average: 'text-scoring-average',
  poor: 'text-scoring-poor',
  critical: 'text-scoring-critical',
  neutral: 'text-muted-foreground',
};
const sevBg: Record<Severity, string> = {
  excellent: 'bg-scoring-excellent',
  good: 'bg-scoring-good',
  average: 'bg-scoring-average',
  poor: 'bg-scoring-poor',
  critical: 'bg-scoring-critical',
  neutral: 'bg-muted-foreground',
};
const sevTint: Record<Severity, string> = {
  excellent: 'bg-scoring-excellent/8 border-scoring-excellent/25',
  good: 'bg-scoring-good/8 border-scoring-good/25',
  average: 'bg-scoring-average/8 border-scoring-average/25',
  poor: 'bg-scoring-poor/8 border-scoring-poor/25',
  critical: 'bg-scoring-critical/8 border-scoring-critical/25',
  neutral: 'bg-muted/40 border-border',
};

const makeReportId = (data: any, createdAt?: string): string => {
  const id: string | undefined = data?.id || data?.report_id;
  const short = id ? id.replace(/-/g, '').slice(-5).toUpperCase() : Math.floor(10000 + Math.random() * 89999).toString();
  const d = createdAt ? new Date(createdAt) : new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `MKNO-${yyyy}-${mm}-${dd}-${short}`;
};

/** Single date/time format used in the header, body and footer of every report. */
export const formatReportDateTime = (d: Date): string =>
  `${String(d.getDate()).padStart(2, '0')} ${d.toLocaleString('en-GB', { month: 'short' })} ${d.getFullYear()}, ${String(
    d.getHours(),
  ).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

const pctRound = (n?: number | null): number | null => {
  if (typeof n !== 'number') return null;
  return Math.round(n <= 1 ? n * 100 : n);
};

/**
 * Softens absolute negatives ("no signs of malignancy") into hedged wording when
 * AI confidence is below the high-confidence threshold, so the report never
 * over-claims certainty it does not have.
 */
export const hedgeAbsoluteClaims = (text: string, confident: boolean): string => {
  if (!text || confident) return text;
  return text
    .replace(/\bno (signs? of|evidence of)\b/gi, 'no clear $1')
    .replace(/\bno concerning\b/gi, 'no clearly concerning')
    .replace(/\bno (suspicious|malignant|abnormal)\b/gi, 'no clearly $1')
    .replace(/\bis benign\b/gi, 'appears benign on imaging')
    .replace(/\bnot malignant\b/gi, 'without imaging features of malignancy');
};


/* ============================================================================ */
/*  SECTION SHELL                                                                */
/* ============================================================================ */

const Section: React.FC<{
  n: number;
  title: string;
  icon?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
  /** Hidden from the patient copy PDF. */
  clinicalOnly?: boolean;
}> = ({ n, title, icon, className, bodyClassName, children, clinicalOnly }) => (
  <section
    data-pdf-section
    data-clinical-only={clinicalOnly ? '' : undefined}
    className={cn(
      'rounded-xl border border-border/70 bg-background shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden',
      'break-inside-avoid print:break-inside-avoid',
      className,
    )}
  >
    <header className="flex items-center gap-2 px-4 py-2.5 border-b border-border/60 bg-muted/40">
      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold">
        {n}
      </span>
      {icon && <span className="text-primary">{icon}</span>}
      <h3 className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-foreground">{title}</h3>
    </header>
    <div className={cn('p-4', bodyClassName)}>{children}</div>
  </section>
);

const InfoField: React.FC<{ icon: React.ReactNode; label: string; value?: React.ReactNode }> = ({
  icon,
  label,
  value,
}) => (
  <div className="flex items-start gap-2.5">
    <span className="w-7 h-7 rounded-md bg-primary/8 text-primary flex items-center justify-center shrink-0 mt-0.5">
      {icon}
    </span>
    <div className="min-w-0 flex-1">
      <p className="text-[9px] uppercase tracking-[0.08em] text-muted-foreground leading-none">{label}</p>
      <p className="text-[12px] font-semibold text-foreground mt-1 leading-snug break-words">{value || '—'}</p>
    </div>
  </div>
);

const cleanText = (value: any): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const s = value.trim();
  if (!s || s === '—' || /^unknown$/i.test(s) || /^not specified$/i.test(s)) return undefined;
  return s;
};

const fieldText = (...values: any[]): string => values.map(cleanText).find(Boolean) || 'Not clearly visible';

const normalizeStatus = (value: any): boolean | null => {
  if (typeof value === 'boolean') return value;
  const s = cleanText(String(value ?? ''))?.toLowerCase();
  if (!s) return null;
  if (/\b(present|seen|visible|detected|positive|yes)\b/.test(s)) return true;
  if (/\b(absent|not seen|not visible|none|negative|no)\b/.test(s)) return false;
  return null;
};

const featureLabel = (key: string): string =>
  key
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

const ThumbTile: React.FC<{ label: string; src: string; onOpen: () => void }> = ({ label, src, onOpen }) => (
  <button
    type="button"
    onClick={onOpen}
    className="group relative aspect-square rounded-md overflow-hidden border border-border/60 bg-muted/30 focus:outline-none focus:ring-2 focus:ring-primary"
    aria-label={`Open ${label}`}
  >
    <img src={src} alt={label} className="w-full h-full object-cover transition-transform group-hover:scale-[1.03]" />
    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
      <ZoomIn className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow" />
    </div>
    <span className="absolute bottom-1.5 left-1.5 text-[9px] uppercase tracking-wider bg-background/90 backdrop-blur px-1.5 py-0.5 rounded text-foreground border border-border/60">
      {label}
    </span>
  </button>
);


/* ============================================================================ */
/*  MAIN                                                                         */
/* ============================================================================ */

export const DesktopDermReport: React.FC<DesktopDermReportProps> = ({
  data,
  patientName,
  patientId,
  patientAge,
  patientSex,
  patientSkinType,
  bodyLocation,
  deviceId,
  createdAt,
  images,
  doctor,
  clinic,
  regionKey,
}) => {
  const [collageUrl, setCollageUrl] = useState<string | null>(
    typeof data?.collage_url === 'string' ? data.collage_url : null,
  );
  const [collageLoading, setCollageLoading] = useState(false);
  const [collageError, setCollageError] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ src: string; label: string } | null>(null);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setLightbox(null);
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [lightbox]);

  const primaryImage = images[0];
  const dbId: string | undefined = typeof data?.id === 'string' ? data.id : undefined;

  const generateCollage = React.useCallback(
    async () => {
      if (!primaryImage) return;
      setCollageLoading(true);
      setCollageError(null);
      try {
        const { data: res, error } = await supabase.functions.invoke('generate-lesion-collage', {
          body: { imageUrl: primaryImage, reportId: dbId },
        });
        if (error) setCollageError(error.message || 'Failed');
        else if (res?.collageUrl) setCollageUrl(res.collageUrl as string);
        else setCollageError('No collage returned');
      } catch (e: any) {
        setCollageError(e?.message ?? 'Failed');
      } finally {
        setCollageLoading(false);
      }
    },
    [primaryImage, dbId],
  );

  /* Auto-render the AI visualization once so the section is never blank. */
  const autoTried = React.useRef(false);
  useEffect(() => {
    if (autoTried.current) return;
    if (!primaryImage || collageUrl || collageLoading) return;
    autoTried.current = true;
    void generateCollage();
  }, [primaryImage, collageUrl, collageLoading, generateCollage]);



  /* -------- Derived -------- */
  const cls = data.classification || {};
  const risk = data.risk_assessment || {};
  const meas = data.measurements || {};
  const abcde = data.abcde || {};
  const diffs: any[] = Array.isArray(cls.differential_diagnosis) ? cls.differential_diagnosis : [];
  const reportId = makeReportId(data, createdAt);
  const created = createdAt ? new Date(createdAt) : new Date();

  const primaryPred = cls.primary_prediction || data.primary_diagnosis || 'Analysis';
  const confidence = pctRound(cls.confidence ?? data.primary_diagnosis_confidence);
  const riskLevel = risk.risk_level || 'Unknown';
  const riskSev = severityFromLabel(riskLevel);
  const riskShort = String(riskLevel).split(/[\s(,-]/)[0] || 'Unknown';
  const urgency = /urgent|immediate|high/i.test(risk.clinical_priority || riskLevel || '')
    ? 'Urgent referral'
    : /moderate/i.test(risk.clinical_priority || '')
      ? 'Soon (within 2 weeks)'
      : 'Routine follow-up';
  /** Concrete review interval so "Routine" is never printed on its own. */
  const followUpInterval = /urgent|immediate|high/i.test(risk.clinical_priority || riskLevel || '')
    ? 'Review within 1 week'
    : /moderate/i.test(risk.clinical_priority || riskLevel || '')
      ? 'Review in 4–6 weeks'
      : 'Review in 3 months';

  const rawQualityLabel: string =
    data.image_quality?.quality_label || data.image_quality?.overall_quality || 'Good';

  const imageQualityScore: number | null =
    typeof data.image_quality_score === 'number'
      ? data.image_quality_score
      : typeof data.image_quality?.score === 'number'
        ? data.image_quality.score
        : null;

  const geometry: LesionGeometry | null =
    data.lesion_geometry && typeof data.lesion_geometry === 'object' ? data.lesion_geometry : null;

  /* Differentials only — the primary prediction is shown in the assessment card. */
  const alternatives: { name: string; confidence: number | null; reason?: string }[] = diffs
    .slice(0, 5)
    .map((d: any) => ({
      name: d.disease || d.name || d.condition || '—',
      confidence: pctRound(d.confidence),
      reason: cleanText(d.reason || d.rationale || d.note),
    }))
    .filter((d) => String(d.name).trim().toLowerCase() !== String(primaryPred).trim().toLowerCase());


  const lesionChars = data.lesion_characteristics || {};
  const colorText = [lesionChars.dominant_color, ...(Array.isArray(lesionChars.secondary_colors) ? lesionChars.secondary_colors : [])]
    .map(cleanText)
    .filter(Boolean)
    .join(', ');

  const abcdeItems = [
    { key: 'A', label: 'Asymmetry', value: fieldText(abcde.asymmetry?.finding, abcde.asymmetry, lesionChars.symmetry) },
    { key: 'B', label: 'Border', value: fieldText(abcde.border?.finding, abcde.border, lesionChars.border_type) },
    { key: 'C', label: 'Color', value: fieldText(abcde.color?.finding, abcde.color, colorText, lesionChars.pigmentation_pattern) },
    {
      key: 'D',
      label: 'Diameter',
      value: typeof meas.maximum_diameter_mm === 'number' ? `${meas.maximum_diameter_mm} mm` : fieldText(abcde.diameter),
    },
    { key: 'E', label: 'Evolution', value: fieldText(abcde.evolution?.finding, abcde.evolution, 'No prior comparison') },
  ];
  const abcdeCount = ['asymmetry', 'border', 'color', 'diameter', 'evolution'].filter((k) => abcde[k]).length;

  const rawFeatures = data.dermoscopic_features || data.clinical_findings?.dermoscopic_features || {};
  const featureArray = Array.isArray(rawFeatures) ? rawFeatures : [];
  const featureMap = Array.isArray(rawFeatures) ? {} : rawFeatures;
  const featureList = [
    'pigment_network',
    'globules',
    'dots',
    'streaks',
    'blue_white_veil',
    'regression_structures',
    'vascular_pattern',
    'ulceration',
    'crust',
    'comedo_like_openings',
    'milia_like_cysts',
  ].map((k) => {
    const f = featureMap[k] || featureArray.find((item: any) => {
      const name = String(item?.feature || item?.name || item?.label || '').toLowerCase().replace(/[-\s]+/g, '_');
      return !!name && (name === k || name.includes(k) || k.includes(name));
    });
    let present: boolean | null = null;
    let conf: number | null = null;
    if (f && typeof f === 'object') {
      present = typeof f.present === 'boolean' ? f.present : normalizeStatus(f.status ?? f.finding ?? f.value);
      conf = pctRound(f.confidence);
    } else if (typeof f === 'boolean') present = f;
    return {
      name: featureLabel(k),
      present,
      confidence: conf,
      note: cleanText(f?.note || f?.reason || f?.finding),
    };
  });

  const measurementRows: [string, string][] = [
    ['Diameter (max)', typeof meas.maximum_diameter_mm === 'number' ? `${meas.maximum_diameter_mm} mm` : '—'],
    ['Area', typeof meas.area_mm2 === 'number' ? `${meas.area_mm2} mm²` : '—'],
    ['Perimeter', typeof meas.perimeter_mm === 'number' ? `${meas.perimeter_mm} mm` : '—'],
    ['Circularity', typeof meas.circularity === 'number' ? meas.circularity.toFixed(2) : '—'],
    ['Border Irregularity', meas.border_irregularity ?? '—'],
    ['Color Variance', typeof meas.color_variance === 'number' ? meas.color_variance.toFixed(1) : '—'],
    ['Symmetry Index', typeof meas.symmetry_index === 'number' ? meas.symmetry_index.toFixed(2) : '—'],
  ];

  const malignancyProb: number | null = pctRound(risk.malignancy_probability ?? risk.estimated_malignancy_probability);
  const sanitizeRecommendation = (val: unknown): string => {
    const raw =
      typeof val === 'string'
        ? val
        : val && typeof val === 'object'
        ? cleanText((val as any).recommendation || (val as any).action || (val as any).text || (val as any).summary || '')
        : cleanText(val);
    if (!raw) return '';
    return /refer\s+to\s+(a\s+)?dermatolog/i.test(raw)
      ? 'Dermatology workflow: correlate with clinical examination and consider dermoscopic monitoring, biopsy procedure, or histopathology request based on risk.'
      : raw;
  };

  const clinicalRec =
    sanitizeRecommendation(data.clinical_recommendation ?? risk.clinical_recommendation) ||
    'Dermatology review completed; correlate with clinical examination and consider dermoscopic follow-up or biopsy procedure based on risk.';

  const heatmapFeatures = Array.isArray(geometry?.heatmap_regions)
    ? geometry.heatmap_regions.map((r: any) => cleanText(r?.feature)).filter(Boolean).slice(0, 4)
    : [];

  const explainableText: string =
    cleanText(data.explainable_ai) ||
    cleanText(cls.rationale) ||
    cleanText(cls.classification_rationale) ||
    cleanText(data.certainty_rationale) ||
    cleanText(risk.summary) ||
    `Most consistent with ${primaryPred}. See the starred heatmap in the AI Visualization section above; highlighted regions indicate the visual cues driving this result${heatmapFeatures.length ? `, including ${heatmapFeatures.join(', ')}` : ''}.`;

  const recommendedActions: string[] = Array.isArray(data.recommended_actions)
    ? data.recommended_actions.map((r: any) => sanitizeRecommendation(typeof r === 'string' ? r : r.action || r.text || '')).filter(Boolean)
    : [];
  const defaultRecommendations = [
    { label: 'Dermoscopic photo-documentation and clinical correlation', checked: true },
    { label: 'Dermoscopy follow-up interval based on risk category', checked: riskSev !== 'critical' },
    { label: 'Procedure: punch/excisional biopsy if clinically suspicious', checked: !!data.biopsy_recommended || riskSev === 'poor' || riskSev === 'critical' },
    { label: 'Procedure planning / histopathology request if lesion is changing', checked: riskSev === 'poor' || riskSev === 'critical' },
    { label: 'Urgent in-clinic evaluation recommended', checked: riskSev === 'critical' },
  ];

  const confCategory =
    confidence != null && confidence >= 85 ? 'High' : confidence != null && confidence >= 60 ? 'Moderate' : 'Low';

  // --- Additional derivations (surface all DB fields) ---
  const imgQ: any = data.image_quality || {};
  const requiresRecapture: boolean = imgQ.requires_recapture === true;
  const imageQualityDetailRows: [string, string][] = (
    [
      ['Blur', imgQ.blur],
      ['Focus', imgQ.focus],
      ['Contrast', imgQ.contrast],
      ['Lighting', imgQ.lighting],
      ['Reflection', imgQ.reflection],
      ['Hair Occlusion', imgQ.hair_occlusion],
      ['Lesion Visibility', imgQ.lesion_visibility],
      ['Field of View', imgQ.field_of_view],
    ] as [string, any][]
  )
    .map(([k, v]) => [k, cleanText(v)] as [string, string])
    .filter(([, v]) => !!v);
  const imgQRemarks = cleanText(imgQ.remarks);

  /* The headline quality label must agree with the detail flags: a capture with
     blur, poor lighting or hair occlusion can never be reported as "Good". */
  const qualityFlagText = [
    ...imageQualityDetailRows.map(([k, v]) => `${k} ${v}`),
    imgQRemarks,
  ]
    .join(' ')
    .toLowerCase();
  const hasQualityDefect =
    requiresRecapture ||
    /blur|motion|poor|occlusion|obscur|overexpos|underexpos|shadow|glare|out of focus|insufficient/.test(qualityFlagText);
  const imageQualityLabel: string = hasQualityDefect
    ? /poor|insufficient/.test(String(rawQualityLabel).toLowerCase())
      ? 'Poor'
      : 'Limited'
    : rawQualityLabel;
  const suitableForAI = !/poor|limited|insufficient/i.test(imageQualityLabel);

  /* No focal lesion → measurements are not meaningful. */
  const noFocalLesion =
    data.no_lesion_detected === true ||
    /no (suspicious )?(focal|discrete) (pigmented )?lesion/i.test(
      `${cleanText(risk.summary)} ${cleanText(data.clinical_impression)} ${cleanText(cls.primary_prediction)}`,
    );
  /* Non-polarised macro capture → dermoscopic feature grid is not applicable. */
  const captureMode: string = cleanText(data.capture_mode) || cleanText(imgQ.capture_mode) || '';
  const isNonPolarised = /non[- ]?polar|macro/i.test(`${captureMode} ${cleanText(imgQ.remarks)}`);
  const preliminary = confidence == null || confidence < 85;

  const lesionCharRows: [string, string][] = (
    [
      ['Shape', lesionChars.shape],
      ['Surface', lesionChars.surface],
      ['Texture', lesionChars.texture],
      ['Elevation', lesionChars.elevation],
      ['Category', lesionChars.category],
      ['Symmetry', lesionChars.symmetry],
      ['Border Type', lesionChars.border_type],
      ['Dominant Color', lesionChars.dominant_color],
      ['Pigmentation Pattern', lesionChars.pigmentation_pattern],
    ] as [string, any][]
  )
    .map(([k, v]) => [k, cleanText(v)] as [string, string])
    .filter(([, v]) => !!v);
  const secondaryColors: string[] = Array.isArray(lesionChars.secondary_colors)
    ? lesionChars.secondary_colors.map((c: any) => cleanText(c)).filter(Boolean)
    : [];

  /* Comparison table is rendered only when a previous visit actually exists. */
  const previousComparison: any = data.comparison_with_previous || data.previous_comparison || null;
  const previousComparisonRows: { parameter: string; previous: string; current: string; change: string }[] =
    Array.isArray(previousComparison)
      ? previousComparison
          .map((r: any) => ({
            parameter: cleanText(r.parameter || r.name),
            previous: cleanText(r.previous ?? r.baseline) || '—',
            current: cleanText(r.current) || '—',
            change: cleanText(r.change ?? r.delta) || '—',
          }))
          .filter((r) => !!r.parameter)
      : [];
  const hasPreviousVisit = previousComparisonRows.length > 0;


  const aiModelName: string = 'Medikno DermAI Vision';
  const promptVersion = data.prompt_version ?? null;
  const schemaVersion: string = cleanText(data.schema_version) || '';
  const patientSummaryText: string = cleanText(data.patient_summary);
  const providedDisclaimer: string = cleanText(data.disclaimer);
  const clinicalPriority: string = cleanText(risk.clinical_priority);
  const riskSummary: string = hedgeAbsoluteClaims(cleanText(risk.summary), confidence != null && confidence >= 85);

  /* Sequential section numbering — evaluated top-down while rendering so
     conditional sections never leave gaps or fractional numbers. */
  let sectionNo = 0;
  const nextSec = () => ++sectionNo;

  const demographicsMismatch =
    !!data.inferred_age &&
    patientAge != null &&
    Math.abs(Number(data.inferred_age) - Number(patientAge)) >= 10;

  return (
    <>
    <div className="w-full bg-muted/30 px-2 py-4 sm:px-4 sm:py-8 lg:px-6 print:p-0 print:bg-white tablet-safe-surface tab-report tab-container derm-doc-report">
      <style>{`
        .derm-doc-report .text-muted-foreground { color: hsl(var(--foreground) / 0.72); }
        .derm-doc-report [class*="text-[9px]"], .derm-doc-report [class*="text-[10px]"] { font-size: 10.5px; }
        @media print {
          .derm-doc-report [data-pdf-section] { break-inside: avoid; page-break-inside: avoid; }
          .derm-doc-report .derm-page-break { break-before: page; page-break-before: always; }
        }
      `}</style>
      <div className="mx-auto max-w-[1240px] bg-background border border-border/70 shadow-[0_2px_20px_rgba(0,0,0,0.04)] print:shadow-none print:border-0 rounded-xl sm:rounded-2xl overflow-hidden">
        {/* ============================================================ */}
        {/*  HEADER                                                       */}
        {/* ============================================================ */}
        <header className="relative px-8 pt-6 pb-5 border-b border-border/60 bg-gradient-to-br from-primary/5 via-background to-background">
          <div className="grid grid-cols-[auto_1fr_auto] items-center gap-8">
            <div className="flex items-center gap-3">
              <img src={MEDIKNO_LOGO_URL} alt="Medikno" className="h-12 w-12 object-contain" />
              <div>
                <p className="text-xl font-bold text-primary leading-none tracking-tight">Medikno</p>
                <p className="text-[10px] text-muted-foreground mt-1 tracking-wide uppercase">AI For Better Health</p>
                {clinic?.name && (
                  <p className="text-[10.5px] font-semibold text-foreground mt-1">{clinic.name}</p>
                )}
              </div>
            </div>
            <div className="text-center">
              <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground mb-1">Clinical Report</p>
              <h1 className="text-[22px] font-bold text-foreground leading-tight">
                AI Dermatoscope Analysis
              </h1>
              <p className="text-[11px] text-muted-foreground mt-1 italic">
                Computer-Assisted Skin Lesion Assessment · Medikno DermAI Vision
              </p>
            </div>
            <div className="text-right text-[10px] text-muted-foreground leading-relaxed">
              <p className="uppercase tracking-wider text-[9px]">Report ID</p>
              <p className="font-mono text-[11px] font-semibold text-foreground">{reportId}</p>
              <p className="uppercase tracking-wider text-[9px] mt-2">Generated</p>
              <p className="text-foreground font-medium">{formatReportDateTime(created)}</p>
            </div>
          </div>

          {/* Patient strip */}
          <div className="mt-5 grid grid-cols-3 xl:grid-cols-6 gap-3 rounded-xl bg-background border border-border/60 shadow-sm p-3">
            <InfoField icon={<User className="w-3.5 h-3.5" />} label="Patient" value={patientName || '—'} />
            <InfoField icon={<FileText className="w-3.5 h-3.5" />} label="Patient ID" value={patientId || '—'} />
            <InfoField
              icon={<User className="w-3.5 h-3.5" />}
              label="Age / Sex"
              value={`${patientAge ?? '—'}${patientSex ? ` / ${patientSex}` : ''}`}
            />
            <InfoField icon={<Layers className="w-3.5 h-3.5" />} label="Fitzpatrick" value={patientSkinType || data.fitzpatrick_skin_type || 'Not recorded'} />
            <InfoField icon={<MapPin className="w-3.5 h-3.5" />} label="Body Location" value={bodyLocation || '—'} />
            <InfoField icon={<Camera className="w-3.5 h-3.5" />} label="Device" value={deviceId || '—'} />
            <InfoField icon={<Clock className="w-3.5 h-3.5" />} label="Scanned" value={formatReportDateTime(created)} />
            <InfoField
              icon={<ShieldCheck className="w-3.5 h-3.5" />}
              label="Verification"
              value={data.doctor_verified ? 'Verified by doctor' : 'Pending doctor verification'}
            />
          </div>
          {demographicsMismatch && (
            <p className="mt-2 text-[10.5px] font-medium text-scoring-average">
              Verify demographics — AI-inferred age differs from the registered record.
            </p>
          )}
        </header>

        <div className="p-6 space-y-5">
          {requiresRecapture && (
            <div className="rounded-lg border border-scoring-average/40 bg-scoring-average/10 px-4 py-3 flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-scoring-average shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-[12px] font-semibold text-foreground">
                  Recapture recommended — image quality insufficient for definitive analysis
                </p>
                {imgQRemarks && (
                  <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">{imgQRemarks}</p>
                )}
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/*  HERO ROW — Visualization + Assessment sidebar               */}
          {/* ============================================================ */}
          <div className="grid grid-cols-[1.55fr_1fr] gap-5">
            {/* AI Visualization */}
            <Section n={nextSec()} title="AI Visualization" icon={<ScanLine className="w-3.5 h-3.5" />} bodyClassName="p-3">
              {primaryImage && geometry ? (
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: 'Clinical', node: <img src={primaryImage} alt="Clinical" className="w-full h-full object-cover" /> },
                    {
                      label: 'Polarized',
                      node: images[1]
                        ? <img src={images[1]} alt="Polarized" className="w-full h-full object-cover" />
                        : <LesionOverlayCanvas imageUrl={primaryImage} geometry={geometry} mode="segmentation" className="w-full h-full object-cover" />,
                    },
                    {
                      label: 'Heatmap *',
                      node: <LesionOverlayCanvas imageUrl={primaryImage} geometry={geometry} mode="heatmap" className="w-full h-full object-cover" />,
                    },
                    {
                      label: 'Segmentation',
                      node: <LesionOverlayCanvas imageUrl={primaryImage} geometry={geometry} mode="segmentation" className="w-full h-full object-cover" />,
                    },
                  ].map((tile, i) => (
                    <div key={i} className="relative">
                      <div className="aspect-square rounded-md overflow-hidden border border-border/60 bg-muted/30 flex items-center justify-center">
                        {tile.node}
                      </div>
                      <span className="absolute bottom-1.5 left-1.5 text-[9px] uppercase tracking-wider bg-background/90 backdrop-blur px-1.5 py-0.5 rounded text-foreground border border-border/60">
                        {tile.label}
                      </span>
                    </div>
                  ))}
                </div>
              ) : primaryImage ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <ThumbTile
                      label="Clinical Image"
                      src={primaryImage}
                      onOpen={() => setLightbox({ src: primaryImage, label: 'Clinical Image' })}
                    />
                    {collageUrl ? (
                      <ThumbTile
                        label="AI Visualization"
                        src={collageUrl}
                        onOpen={() => setLightbox({ src: collageUrl, label: 'AI Visualization' })}
                      />
                    ) : (
                      <div className="aspect-square rounded-md border border-dashed border-border/60 bg-muted/20 flex flex-col items-center justify-center gap-1.5 p-2 text-center">
                        {collageLoading ? (
                          <>
                            <div className="w-6 h-6 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                            <p className="text-[10px] text-muted-foreground">Rendering…</p>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-5 h-5 text-muted-foreground" />
                            <p className="text-[10px] text-muted-foreground leading-tight">No AI visualization yet</p>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col items-center gap-1 pt-1">
                    <button
                      onClick={() => generateCollage()}
                      disabled={collageLoading}
                      className="text-[11px] font-semibold text-primary hover:underline disabled:opacity-60"
                    >
                      {collageLoading
                        ? 'Rendering AI visualization…'
                        : collageUrl
                          ? 'Regenerate AI Visualization'
                          : 'Generate AI Visualization'}
                    </button>
                    {collageError && (
                      <p className="text-[10px] text-muted-foreground">Last attempt failed: {collageError}</p>
                    )}
                  </div>
                </div>

              ) : collageUrl ? (
                <div className="rounded-lg overflow-hidden border border-border/60 bg-muted/10">
                  <img
                    src={collageUrl}
                    alt="AI dermatoscope views: Original, Segmented, Heatmap, Polarised"
                    className="w-full h-auto object-contain"
                  />
                </div>
              ) : collageLoading ? (
                <div className="rounded-lg border border-border/60 bg-muted/30 aspect-square flex flex-col items-center justify-center gap-2">
                  <div className="w-10 h-10 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                  <p className="text-[11px] text-muted-foreground">Rendering AI visualization…</p>
                </div>
              ) : (
                <div className="rounded-lg border border-border/60 bg-muted/30 aspect-square flex items-center justify-center">
                  <span className="text-[10px] text-muted-foreground">No image available</span>
                </div>
              )}
              <p className="mt-2 px-1 text-[10.5px] text-foreground/75 italic text-center">
                * Heatmap tile marks diagnostic attention areas. AI-generated illustrative visualization — not a physical polarised capture.
              </p>
            </Section>

            {/* Assessment sidebar */}
            <div className="flex flex-col gap-3">
              <Section n={nextSec()} title="AI Assessment" icon={<Sparkles className="w-3.5 h-3.5" />} bodyClassName="p-4">
                {preliminary && (
                  <p className="mb-2 inline-flex items-center gap-1 rounded-full border border-scoring-average/40 bg-scoring-average/10 px-2 py-0.5 text-[10.5px] font-semibold text-scoring-average">
                    <AlertTriangle className="w-3 h-3" /> AI-preliminary — requires doctor verification
                  </p>
                )}
                <p className="text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">Primary Prediction</p>
                <p className={cn('text-[18px] font-bold leading-tight mt-1', sevText[riskSev === 'critical' || riskSev === 'poor' ? riskSev : 'excellent'])}>
                  {primaryPred}
                </p>

                <div data-clinical-only className="mt-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">
                      Confidence ({confCategory})
                    </span>
                    <span className="text-[15px] font-bold text-foreground tabular-nums">
                      {confidence != null ? `${confidence}%` : '—'}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className={cn('h-full rounded-full transition-all', sevBg.excellent)}
                      style={{ width: `${confidence ?? 0}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className={cn('rounded-lg border p-2.5', sevTint[riskSev])}>
                    <div className="flex items-center gap-1.5">
                      <ShieldCheck className={cn('w-3.5 h-3.5', sevText[riskSev])} />
                      <span className="text-[10.5px] uppercase tracking-wider text-muted-foreground">Risk level</span>
                    </div>
                    <p className={cn('text-[13px] font-bold mt-1 capitalize', sevText[riskSev])}>{riskShort}</p>
                  </div>
                  <div className="rounded-lg border border-border/60 bg-muted/20 p-2.5">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-primary" />
                      <span className="text-[10.5px] uppercase tracking-wider text-muted-foreground">Urgency</span>
                    </div>
                    <p className="text-[11.5px] font-semibold text-foreground mt-1 leading-tight">{urgency}</p>
                    <p className="text-[10.5px] text-muted-foreground mt-0.5">{followUpInterval}</p>
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-border/60 flex items-center justify-between text-[10.5px]">
                  <span className="text-muted-foreground">Image Quality</span>
                  <span className={cn('font-semibold', suitableForAI ? 'text-scoring-excellent' : 'text-scoring-average')}>
                    {imageQualityLabel}
                    {imageQualityScore != null && (
                      <span className="text-muted-foreground font-normal ml-1">({imageQualityScore.toFixed(1)}/10)</span>
                    )}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-2 text-[10px] mt-1">
                  <span className="text-muted-foreground shrink-0">Referring Doctor</span>
                  <span className="font-semibold text-foreground text-right break-words">
                    {doctor?.full_name || '—'}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-2 text-[10px] mt-1">
                  <span className="text-muted-foreground shrink-0">AI Model</span>
                  <span className="font-semibold text-foreground text-right break-words">
                    {aiModelName}
                    {promptVersion != null && <span className="text-muted-foreground font-normal ml-1">· v{promptVersion}</span>}
                  </span>

                </div>
              </Section>

              <Section n={nextSec()} title="Risk Assessment" icon={<AlertTriangle className="w-3.5 h-3.5" />} bodyClassName="p-4">
                <div className={cn('rounded-lg border p-3', sevTint[riskSev])}>
                  <div className="flex items-baseline justify-between">
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Est. Malignancy Probability
                    </span>
                    <span className={cn('text-[20px] font-bold tabular-nums', sevText[riskSev])}>
                      {malignancyProb != null ? `${malignancyProb}%` : '—'}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 rounded-full bg-background/60 overflow-hidden">
                    <div className={cn('h-full rounded-full', sevBg[riskSev])} style={{ width: `${malignancyProb ?? 0}%` }} />
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-[10px]">
                  <div className="rounded-md border border-border/60 bg-muted/20 px-2 py-1.5">
                    <p className="uppercase tracking-wider text-muted-foreground text-[9px]">Risk Level</p>
                    <p className={cn('font-semibold mt-0.5', sevText[riskSev])}>{riskLevel}</p>
                  </div>
                  <div className="rounded-md border border-border/60 bg-muted/20 px-2 py-1.5">
                    <p className="uppercase tracking-wider text-muted-foreground text-[9px]">Clinical Priority</p>
                    <p className="font-semibold text-foreground mt-0.5 leading-snug">{clinicalPriority || urgency}</p>
                  </div>
                </div>
                {riskSummary && (
                  <p className="text-[11px] text-foreground mt-3 leading-relaxed">{riskSummary}</p>
                )}
                <p className="text-[11px] text-foreground mt-2 leading-relaxed">{clinicalRec}</p>

              </Section>
            </div>
          </div>

          <RegionSpecificFindings
            regionSpecific={data?.region_specific}
            regionKey={regionKey ?? data?.region_key}
          />



          {/* ============================================================ */}
          {/*  ROW — Alt Predictions / ABCDE                                */}
          {/* ============================================================ */}
          <div className="grid grid-cols-[1fr_1.2fr] gap-5">
            <Section n={nextSec()} clinicalOnly title="Alternative Predictions (Differentials)" icon={<Activity className="w-3.5 h-3.5" />}>
              {alternatives.length === 0 && (
                <p className="text-[11.5px] text-foreground leading-relaxed">
                  No alternative differentials were returned for this capture.
                </p>
              )}
              <ul className="space-y-2.5">

                {alternatives.slice(0, 5).map((a, i) => (
                  <li key={i} className="grid grid-cols-[20px_1fr_auto] items-start gap-3">
                    <span className={cn('text-[10px] font-bold mt-0.5', i === 0 ? 'text-primary' : 'text-muted-foreground')}>
                      #{i + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[12px] font-medium text-foreground break-words">{a.name}</p>
                      <div className="mt-1 h-1 rounded-full bg-muted overflow-hidden">
                        <div
                          className={cn('h-full rounded-full', i === 0 ? 'bg-scoring-excellent' : 'bg-muted-foreground/40')}
                          style={{ width: `${a.confidence ?? 0}%` }}
                        />
                      </div>
                      {a.reason && (
                        <p className="mt-1 text-[10px] text-muted-foreground leading-snug">{a.reason}</p>
                      )}
                    </div>
                    <span className="text-[12px] font-bold text-foreground tabular-nums mt-0.5">
                      {a.confidence != null ? `${a.confidence}%` : '—'}
                    </span>
                  </li>

                ))}
              </ul>
            </Section>

            <Section n={nextSec()} title="ABCDE Analysis" icon={<Ruler className="w-3.5 h-3.5" />}>
              <div className="space-y-1.5">
                {abcdeItems.map((item) => (
                  <div key={item.key} className="grid grid-cols-[28px_100px_1fr] items-center gap-3 py-1.5 border-b border-border/40 last:border-0">
                    <span className="w-6 h-6 rounded-md bg-primary/10 text-primary text-[11px] font-bold flex items-center justify-center">
                      {item.key}
                    </span>
                    <span className="text-[11px] text-muted-foreground">{item.label}</span>
                    <span className="text-[12px] text-foreground font-medium break-words">{String(item.value)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-3 rounded-lg bg-scoring-excellent/8 border border-scoring-excellent/25 px-3 py-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  ABCDE Risk Score
                </span>
                <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
                  <div className="h-full bg-scoring-excellent" style={{ width: `${abcdeCount * 20}%` }} />
                </div>
                <span className="text-[13px] font-bold text-scoring-excellent tabular-nums">{abcdeCount * 2} / 10</span>
              </div>
            </Section>
          </div>

          {/* ============================================================ */}
          {/*  ROW — Features / Measurements                                */}
          {/* ============================================================ */}
          <div className="grid grid-cols-[1.3fr_1fr] gap-5">
            <Section
              n={nextSec()}
              title={isNonPolarised ? 'Surface Feature Detection (macro capture)' : 'Dermoscopic Feature Detection'}
              icon={<ScanLine className="w-3.5 h-3.5" />}
            >
              {isNonPolarised && (
                <p className="mb-2 text-[10.5px] italic text-foreground/75 leading-relaxed">
                  Capture is a non-polarised macro photograph — features below are inferred from surface morphology only
                  and are not validated dermoscopic criteria.
                </p>
              )}
              <div className="grid grid-cols-2 gap-x-6 gap-y-1.5">
                {featureList.map((f) => (
                  <div key={f.name} className="flex items-center justify-between text-[11.5px] py-1 border-b border-border/40 last:border-0">
                    <span className="text-foreground break-words">{f.name}</span>
                    <span className="flex items-center gap-2 shrink-0">
                      {f.present === true ? (
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-scoring-excellent">
                          <CheckCircle2 className="w-3 h-3" /> Present
                        </span>
                      ) : f.present === false ? (
                        <span className="text-[10.5px] text-muted-foreground">Absent</span>
                      ) : (
                        <span className="text-[10.5px] text-muted-foreground">—</span>
                      )}
                      <span className="text-[10.5px] text-muted-foreground tabular-nums w-8 text-right">
                        {f.confidence != null ? `${f.confidence}%` : ''}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </Section>

            <Section n={nextSec()} title="Lesion Measurements" icon={<Ruler className="w-3.5 h-3.5" />}>
              {noFocalLesion ? (
                <p className="text-[11.5px] text-foreground leading-relaxed">
                  No discrete focal lesion identified — lesion measurements are not applicable for this capture.
                </p>
              ) : (
                <div className="space-y-1">
                  {measurementRows.map(([k, v]) => (
                    <div key={k} className="flex justify-between items-center text-[11.5px] py-1.5 border-b border-border/40 last:border-0">
                      <span className="text-muted-foreground">{k}</span>
                      <span className="font-semibold text-foreground tabular-nums">{v}</span>
                    </div>
                  ))}
                </div>
              )}
            </Section>
          </div>

          {/* ============================================================ */}
          {/*  ROW — Lesion Characteristics / Image Quality Detail          */}
          {/* ============================================================ */}
          {(lesionCharRows.length > 0 || secondaryColors.length > 0 || imageQualityDetailRows.length > 0 || imgQRemarks) && (
            <div className="grid grid-cols-[1.2fr_1fr] gap-5">
              {(lesionCharRows.length > 0 || secondaryColors.length > 0) && (
                <Section n={nextSec()} title="Lesion Characteristics" icon={<Layers className="w-3.5 h-3.5" />}>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-1">
                    {lesionCharRows.map(([k, v]) => (
                      <div key={k} className="flex justify-between items-center text-[11.5px] py-1 border-b border-border/40 last:border-0">
                        <span className="text-muted-foreground">{k}</span>
                        <span className="font-semibold text-foreground text-right break-words ml-2">{v}</span>
                      </div>
                    ))}
                  </div>
                  {secondaryColors.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className="text-[10.5px] uppercase tracking-wider text-muted-foreground">Secondary colors</span>
                      {secondaryColors.map((c) => (
                        <span key={c} className="text-[10.5px] px-2 py-0.5 rounded-full bg-muted text-foreground border border-border/60">
                          {c}
                        </span>
                      ))}
                    </div>
                  )}
                </Section>
              )}
              {(imageQualityDetailRows.length > 0 || imgQRemarks) && (
                <Section n={nextSec()} title="Image Quality Detail" icon={<Camera className="w-3.5 h-3.5" />}>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-1">
                    {imageQualityDetailRows.map(([k, v]) => (
                      <div key={k} className="flex justify-between items-center text-[11.5px] py-1 border-b border-border/40 last:border-0">
                        <span className="text-muted-foreground">{k}</span>
                        <span className="font-semibold text-foreground text-right break-words ml-2">{v}</span>
                      </div>
                    ))}
                  </div>
                  {imgQRemarks && (
                    <p className="mt-2 text-[10.5px] italic text-foreground/75 leading-relaxed">{imgQRemarks}</p>
                  )}
                </Section>
              )}
            </div>
          )}



          {/* ============================================================ */}
          {/*  ROW — Explainable AI / Comparison                            */}
          {/* ============================================================ */}
          <div className={cn('grid gap-5', hasPreviousVisit ? 'grid-cols-2' : 'grid-cols-1')}>
            <Section n={nextSec()} clinicalOnly title="Explainable AI — Why This Result?" icon={<Sparkles className="w-3.5 h-3.5" />}>
              <div>
                <p className="text-[10.5px] uppercase tracking-wider text-muted-foreground mb-1.5">Rationale</p>
                <p className="text-[11.5px] text-foreground leading-relaxed whitespace-pre-wrap break-words">{explainableText}</p>
              </div>
            </Section>

            {hasPreviousVisit && (
              <Section n={nextSec()} title="Comparison With Previous Visit" icon={<Clock className="w-3.5 h-3.5" />}>
                <div className="overflow-hidden rounded-lg border border-border/50">
                  <div className="grid grid-cols-4 gap-x-2 px-3 py-1.5 bg-muted/40 text-[10.5px] uppercase tracking-wider text-muted-foreground font-semibold">
                    <span>Parameter</span>
                    <span>Previous</span>
                    <span>Current</span>
                    <span>Change</span>
                  </div>
                  {previousComparisonRows.map((row, i) => (
                    <div key={i} className="grid grid-cols-4 gap-x-2 px-3 py-1.5 text-[11.5px] border-t border-border/40">
                      <span className="text-muted-foreground">{row.parameter}</span>
                      <span className="text-foreground">{row.previous}</span>
                      <span className="text-foreground font-semibold break-words">{row.current}</span>
                      <span className="text-foreground">{row.change}</span>
                    </div>
                  ))}
                </div>
              </Section>
            )}
          </div>


          {/* ============================================================ */}
          {/*  ROW — Recommendations / Confidence / Notes                   */}
          {/* ============================================================ */}
          <div className="grid grid-cols-3 gap-5">
            <Section n={nextSec()} title="Clinical Recommendations" icon={<CheckCircle2 className="w-3.5 h-3.5" />}>
              <p className="mb-2 text-[11.5px] font-semibold text-foreground">
                Follow-up: {followUpInterval} · {urgency}
              </p>
              <ul className="space-y-2">
                {defaultRecommendations.map((r, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-[11.5px]">
                    <span
                      className={cn(
                        'w-4 h-4 rounded-sm border flex items-center justify-center shrink-0 mt-0.5',
                        r.checked ? 'bg-scoring-excellent border-scoring-excellent' : 'border-border',
                      )}
                    >
                      {r.checked && <CheckCircle2 className="w-3 h-3 text-primary-foreground" />}
                    </span>
                    <span className={cn(r.checked ? 'text-foreground font-medium' : 'text-muted-foreground')}>
                      {r.label}
                    </span>
                  </li>
                ))}
                {recommendedActions.slice(0, 3).map((a, i) => (
                  <li key={`extra-${i}`} className="flex items-start gap-2.5 text-[11.5px]">
                    <CheckCircle2 className="w-4 h-4 text-scoring-good shrink-0 mt-0.5" />
                    <span className="text-foreground">{a}</span>
                  </li>
                ))}
              </ul>
            </Section>

            <Section n={nextSec()} clinicalOnly title="AI Confidence & Limitations" icon={<ShieldCheck className="w-3.5 h-3.5" />}>
              <div className="space-y-2 text-[11.5px]">
                {[
                  ['Confidence band', confidence != null ? `${confCategory} (high ≥ 85%)` : '—', confidence != null && confidence >= 70],
                  ['Image Quality', imageQualityLabel, imageQualityLabel === 'Excellent' || imageQualityLabel === 'Good'],
                  ['Suitable for AI', suitableForAI ? 'Yes' : 'No', suitableForAI],
                  ['Doctor Verification', data.doctor_verified ? 'Verified' : 'Pending', !!data.doctor_verified],
                ].map((row, i) => (
                  <div key={i} className="flex items-center justify-between py-1 border-b border-border/40 last:border-0">
                    <span className="text-muted-foreground">{row[0] as string}</span>
                    <span className="flex items-center gap-2">
                      <span className="font-semibold text-foreground">{row[1] as string}</span>
                      <span className={cn('w-2 h-2 rounded-full', row[2] ? 'bg-scoring-excellent' : 'bg-scoring-poor')} />
                    </span>
                  </div>
                ))}
              </div>
            </Section>

            <Section n={nextSec()} title="Doctor's Notes & Signature" icon={<Stethoscope className="w-3.5 h-3.5" />}>

              <div className="text-[11.5px] space-y-2.5">
                <div>
                  <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Clinical Impression</p>
                  <p className="text-foreground italic leading-snug mt-0.5 min-h-[28px] border-b border-dashed border-border/60 pb-1">
                    {data.clinical_impression || data.patient_summary || ''}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Plan</p>
                  <p className="italic min-h-[28px] border-b border-dashed border-border/60 pb-1" />
                </div>
                <div>
                  <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Notes</p>
                  <p className="italic min-h-[28px] border-b border-dashed border-border/60 pb-1" />
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-border/60 flex items-end justify-between gap-2">
                <div className="text-[10px] text-muted-foreground">
                  {doctor?.full_name ? (
                    <>
                      <p className="font-semibold text-foreground text-[11px]">{doctor.full_name}</p>
                      {doctor.specialization && <p>{doctor.specialization}</p>}
                      {doctor.medical_license_number && (
                        <p className="font-mono text-[9px]">Reg: {doctor.medical_license_number}</p>
                      )}
                    </>
                  ) : (
                    <p className="italic">Signature: __________________</p>
                  )}
                </div>
                {doctor?.signature_image_url && (
                  <img
                    src={doctor.signature_image_url}
                    alt="Signature"
                    className="h-10 max-w-[110px] object-contain"
                  />
                )}
              </div>
            </Section>
          </div>

          {/* ============================================================ */}
          {/*  DISCLAIMER FOOTER                                            */}
          {/* ============================================================ */}
          <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 flex items-start gap-4">
            <span className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </span>
            <div className="flex-1">
              <p className="text-[10.5px] font-bold text-primary uppercase tracking-[0.15em]">
                {nextSec()} · Disclaimer
              </p>
              <p className="text-[11.5px] text-foreground mt-1 leading-relaxed">
                {providedDisclaimer ||
                  'This AI-generated report is intended to assist qualified healthcare professionals. It is not a standalone diagnosis and should be interpreted alongside clinical examination, patient history, and other relevant investigations.'}
              </p>
              <p className="text-[10.5px] text-muted-foreground mt-2 font-mono">
                {aiModelName}
                {promptVersion != null && ` · prompt v${promptVersion}`}
                {schemaVersion && ` · schema ${schemaVersion}`}
                {' · '}
                {formatReportDateTime(created)}
              </p>
              {(clinic?.name || clinic?.address || clinic?.phone || clinic?.email) && (
                <p className="text-[10.5px] text-foreground/80 mt-1.5 leading-relaxed">
                  {[clinic?.name, clinic?.address, clinic?.phone, clinic?.email].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0 pl-3 border-l border-primary/20">
              <img src={MEDIKNO_LOGO_URL} alt="Medikno" className="h-9 w-9 object-contain" />
              <div className="text-right">
                <p className="text-[12px] font-bold text-primary leading-none">Medikno</p>
                <p className="text-[10.5px] text-muted-foreground mt-1 uppercase tracking-wider">AI · Health</p>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
    {lightbox && (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={lightbox.label}
        onClick={() => setLightbox(null)}
        className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-sm flex items-center justify-center p-6 print:hidden"
      >
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); setLightbox(null); }}
          className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>
        <div className="absolute top-4 left-4 text-white/90 text-sm font-semibold uppercase tracking-wider">
          {lightbox.label}
        </div>
        <img
          src={lightbox.src}
          alt={lightbox.label}
          onClick={(e) => e.stopPropagation()}
          className="max-w-[95vw] max-h-[90vh] object-contain rounded-lg shadow-2xl"
        />
      </div>
    )}
    </>
  );
};

export default DesktopDermReport;
