import {
  CareRecommendation,
  ComprehensiveSkinScores,
  FacialZoneMap,
  SkinAnalysis,
} from '@/types/skin-analysis';

import type { SunDamageSign } from '@/types/skin-analysis';

export type ScoringTier = 'excellent' | 'good' | 'average' | 'poor' | 'critical' | 'neutral';

/**
 * Filter placeholder "no damage" entries and normalize severity to a 0–100 scale.
 *
 * The model occasionally returns a single entry like
 *   { description: "No visible signs of sun damage…", severity: 0 }
 * which must be hidden. Legacy rows also use a 0–10 severity scale; if every
 * remaining value is ≤ 10, we rescale to 0–100 so the bar renders correctly.
 *
 * Returns the cleaned signs array plus a flag indicating whether any
 * placeholder was filtered out (so the UI can show an affirmative
 * "No visible sun damage" chip instead of an empty section).
 */
export const normalizeSunDamageSigns = (
  raw?: SunDamageSign[] | null,
): { signs: SunDamageSign[]; hadPlaceholder: boolean } => {
  if (!raw || !Array.isArray(raw) || raw.length === 0) {
    return { signs: [], hadPlaceholder: false };
  }

  const placeholderRe = /^\s*no\s+(visible\s+|significant\s+|notable\s+)?(signs?|evidence|damage|photoaging)/i;
  const negativeRe = /\b(no|none|absent|not\s+visible|n\/a)\b/i;

  let hadPlaceholder = false;
  const cleaned = raw.filter((s) => {
    if (!s || typeof s !== 'object') {
      hadPlaceholder = true;
      return false;
    }
    const desc = (s.description ?? '').toString().trim();
    if (!desc) {
      hadPlaceholder = true;
      return false;
    }
    if (placeholderRe.test(desc)) {
      hadPlaceholder = true;
      return false;
    }
    if ((s.severity ?? 0) === 0 && negativeRe.test(desc)) {
      hadPlaceholder = true;
      return false;
    }
    return true;
  });

  if (cleaned.length === 0) {
    return { signs: [], hadPlaceholder };
  }

  // If every severity is ≤ 10, treat as legacy 0–10 scale and rescale.
  const maxSeverity = Math.max(...cleaned.map((s) => s.severity ?? 0));
  const scale = maxSeverity > 0 && maxSeverity <= 10 ? 10 : 1;
  const signs = cleaned.map((s) => ({
    ...s,
    severity: Math.min(100, Math.max(0, Math.round((s.severity ?? 0) * scale))),
  }));

  return { signs, hadPlaceholder };
};

/** Map a 0–100 score to one of the project's scoring tiers. */
export const getScoringTier = (score?: number | null): ScoringTier => {
  if (score === null || score === undefined || Number.isNaN(score)) return 'neutral';
  if (score >= 85) return 'excellent';
  if (score >= 70) return 'good';
  if (score >= 50) return 'average';
  if (score >= 30) return 'poor';
  return 'critical';
};

/**
 * Static class lookup for scoring tiers.
 * Tailwind never sees dynamic interpolation here — every utility is spelled out.
 */
export const tierClasses: Record<ScoringTier, { bg: string; ring: string; text: string; bar: string }> = {
  excellent: {
    bg: 'bg-scoring-excellent/15',
    ring: 'ring-scoring-excellent/50',
    text: 'text-scoring-excellent',
    bar: 'bg-scoring-excellent',
  },
  good: {
    bg: 'bg-scoring-good/15',
    ring: 'ring-scoring-good/50',
    text: 'text-scoring-good',
    bar: 'bg-scoring-good',
  },
  average: {
    bg: 'bg-scoring-average/15',
    ring: 'ring-scoring-average/50',
    text: 'text-scoring-average',
    bar: 'bg-scoring-average',
  },
  poor: {
    bg: 'bg-scoring-poor/15',
    ring: 'ring-scoring-poor/50',
    text: 'text-scoring-poor',
    bar: 'bg-scoring-poor',
  },
  critical: {
    bg: 'bg-scoring-critical/15',
    ring: 'ring-scoring-critical/50',
    text: 'text-scoring-critical',
    bar: 'bg-scoring-critical',
  },
  neutral: {
    bg: 'bg-muted',
    ring: 'ring-border',
    text: 'text-muted-foreground',
    bar: 'bg-muted-foreground/40',
  },
};

export const getScoreClasses = (score?: number | null) => tierClasses[getScoringTier(score)];

/** Human-readable tier label + numeric range, used by legends and info popovers. */
export const tierMeta: Record<ScoringTier, { label: string; range: string }> = {
  excellent: { label: 'Excellent', range: '85–100' },
  good:      { label: 'Good',      range: '70–84'  },
  average:   { label: 'Average',   range: '50–69'  },
  poor:      { label: 'Poor',      range: '30–49'  },
  critical:  { label: 'Critical',  range: '0–29'   },
  neutral:   { label: 'No score',  range: '—'      },
};

/** Ordered list of tiers for legend rendering (best → worst). */
export const TIER_ORDER: ScoringTier[] = ['excellent', 'good', 'average', 'poor', 'critical'];

/** Short description of what each top-level KPI measures. */
export const KPI_DESCRIPTIONS: Record<string, string> = {
  Overall: 'Composite score blending hydration, elasticity, pigment and barrier health.',
  Hydration: 'Estimated water content of the stratum corneum (higher = better hydrated).',
  Elasticity: 'Skin recoil and bounce — driven by collagen and elastin density.',
  Pigment: 'Evenness of melanin distribution. Higher = fewer dark spots / patches.',
  Collagen: 'Estimated collagen density supporting firmness and structure.',
  Barrier: 'Lipid barrier integrity — protects against irritants and water loss.',
  'UV sens.': 'Sensitivity to sun exposure (higher = better tolerance, lower risk).',
  'Bio age': 'Estimated biological skin age based on visible aging markers.',
};

/** Average confidence across all comprehensive scores (0–100). */
export const getAvgConfidence = (scores?: ComprehensiveSkinScores): number => {
  if (!scores) return 0;
  const values = Object.values(scores)
    .map((s) => (s?.confidence ?? 0))
    .filter((c) => c > 0);
  if (!values.length) return 0;
  return Math.round(values.reduce((a, b) => a + b, 0) / values.length);
};

const prettyKey = (key: string) =>
  key
    .replace(/_/g, ' ')
    .replace(/\bdroopy\s+/i, '')
    .replace(/\beyelid\b/i, 'eyelid')
    .trim();

export interface ComprehensiveTile {
  key: string;
  label: string;
  score: number;
  confidence: number;
  rationale: string;
}

export const buildComprehensiveTiles = (scores?: ComprehensiveSkinScores): ComprehensiveTile[] => {
  if (!scores) return [];
  return Object.entries(scores)
    .filter(([, v]) => v && typeof v.score === 'number')
    .map(([key, v]) => ({
      key,
      label: prettyKey(key),
      score: v.score,
      confidence: v.confidence ?? 0,
      rationale: (v as { rationale?: string }).rationale ?? '',
    }));
};

export interface ZoneTile {
  zone: string;
  topConcern: string;
  severity: number;
}

const ZONE_LABELS: Record<string, string> = {
  t_zone: 'T-zone',
  u_zone: 'U-zone',
  cheeks: 'Cheeks',
  jawline: 'Jawline',
  neck: 'Neck',
  periocular_area: 'Eye area',
};

export const buildZoneTiles = (zoneMap?: FacialZoneMap): ZoneTile[] => {
  if (!zoneMap) return [];
  const out: ZoneTile[] = [];
  Object.entries(zoneMap).forEach(([key, value]) => {
    if (key === 'priority_zones' || !value || typeof value !== 'object') return;
    const v = value as { concerns?: string[]; severity?: number };
    out.push({
      zone: ZONE_LABELS[key] ?? prettyKey(key),
      topConcern: v.concerns?.[0] ?? 'Healthy',
      severity: typeof v.severity === 'number' ? v.severity : 0,
    });
  });
  return out;
};

export interface RoutineBuckets {
  morning: string[];
  evening: string[];
  weekly: string[];
}

export const extractRoutines = (recommendations?: CareRecommendation[]): RoutineBuckets => {
  const morning: string[] = [];
  const evening: string[] = [];
  const weekly: string[] = [];

  (recommendations ?? []).forEach((rec) => {
    if (!rec?.recommendation) return;
    const text = rec.recommendation.toLowerCase();
    if (
      text.includes('morning') ||
      text.includes(' am ') ||
      text.includes('spf') ||
      text.includes('sunscreen') ||
      text.includes('vitamin c')
    ) {
      morning.push(rec.recommendation);
    } else if (
      text.includes('evening') ||
      text.includes('night') ||
      text.includes(' pm ') ||
      text.includes('retinol') ||
      text.includes('before bed')
    ) {
      evening.push(rec.recommendation);
    } else if (
      text.includes('weekly') ||
      text.includes('once a week') ||
      text.includes('mask') ||
      text.includes('exfoliat')
    ) {
      weekly.push(rec.recommendation);
    } else if (rec.priority >= 7) {
      morning.push(rec.recommendation);
    } else {
      evening.push(rec.recommendation);
    }
  });

  if (!morning.length) morning.push('Gentle cleanser', 'Moisturizer', 'SPF 30+');
  if (!evening.length) evening.push('Cleanse', 'Treatment serum', 'Night moisturizer');
  if (!weekly.length) weekly.push('Hydrating mask');

  return { morning, evening, weekly };
};

/** Derive a short meta string for the report header. */
export const buildSkinMeta = (analysis: SkinAnalysis): string => {
  const parts: string[] = [];
  if (analysis.skin_type) parts.push(analysis.skin_type.charAt(0).toUpperCase() + analysis.skin_type.slice(1));
  if (analysis.anti_aging_analysis?.biological_age) {
    parts.push(`Skin age ${analysis.anti_aging_analysis.biological_age}`);
  }
  return parts.join(' · ');
};
