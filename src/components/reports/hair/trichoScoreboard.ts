/**
 * Builds the Traya-style trichoscopy scoreboard for a comprehensive hair analysis.
 * Prefers the AI-provided `overall_analysis.trichoscopy_scoreboard`; for older
 * scans it derives scores from per-region fields and marks them `derived`.
 * Values that cannot be measured are returned as `insufficient` — never invented.
 */
export type ParamStatus = 'healthy' | 'attention' | 'priority' | 'insufficient';

export interface TrichoParam {
  key: string;
  label: string;
  score: number | null; // 0-10
  value?: string | null;
  status: ParamStatus;
  note?: string;
  regions: Record<string, number | null>; // per-region 0-10
}

export interface TrichoScoreboard {
  overall: number | null; // 0-10
  scalpType: string | null;
  vulnerableRegion: string | null;
  params: TrichoParam[];
  regionScores: Record<string, number | null>;
  source: 'ai' | 'derived';
}

export const REGION_KEYS = [
  { key: 'frontal', label: 'Frontal', field: 'frontal_analysis' },
  { key: 'crown', label: 'Crown', field: 'crown_analysis' },
  { key: 'left_side', label: 'Left', field: 'left_side_analysis' },
  { key: 'right_side', label: 'Right', field: 'right_side_analysis' },
  { key: 'back', label: 'Back', field: 'back_analysis' },
] as const;

const PARAMS: Array<{ key: string; label: string }> = [
  { key: 'hair_density', label: 'Hair Density' },
  { key: 'hairs_per_follicle', label: 'Hairs per Follicle' },
  { key: 'hair_thickness', label: 'Hair Thickness' },
  { key: 'miniaturization', label: 'Miniaturization' },
  { key: 'hair_volume', label: 'Hair Volume' },
  { key: 'scalp_sensitivity', label: 'Scalp Sensitivity' },
  { key: 'dandruff', label: 'Dandruff' },
  { key: 'sebum', label: 'Sebum / Oil' },
  { key: 'hydration', label: 'Scalp Hydration' },
  { key: 'breakage', label: 'Hair Breakage' },
];

const num = (v: any): number | null => {
  const n = typeof v === 'string' ? parseFloat(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
};
const to10 = (v: any): number | null => {
  const n = num(v);
  if (n == null) return null;
  const s = n > 10 ? n / 10 : n;
  return Math.max(0, Math.min(10, Math.round(s * 10) / 10));
};
export const statusFor = (s: number | null): ParamStatus =>
  s == null ? 'insufficient' : s >= 7 ? 'healthy' : s >= 4.5 ? 'attention' : 'priority';

const avg = (vals: Array<number | null>) => {
  const v = vals.filter((x): x is number => x != null);
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
};

/** Per-region derived score (0-10) for a parameter from legacy fields. */
function deriveRegion(key: string, r: any): number | null {
  if (!r) return null;
  const tf = r.trichoscopic_findings || {};
  switch (key) {
    case 'hair_density':
      return to10(r.hair_density?.density_score ?? r.density);
    case 'hairs_per_follicle': {
      const fu = num(tf.hairs_per_follicular_unit);
      return fu == null ? null : to10((Math.min(fu, 3) / 3) * 10);
    }
    case 'hair_thickness': {
      const um = num(r.hair_thickness?.average_thickness_microns);
      return um == null ? null : to10((Math.min(um, 80) / 80) * 10);
    }
    case 'miniaturization': {
      const m = num(tf.miniaturization_percentage ?? r.miniaturization);
      return m == null ? null : to10(10 - Math.min(m, 100) / 10);
    }
    case 'hair_volume':
      return to10(r.hair_shaft_quality);
    case 'scalp_sensitivity': {
      const s = num(r.scalp_sensitivity?.scalp_sensitivity_score);
      return s == null ? null : to10(s > 10 ? 100 - s : 10 - s);
    }
    case 'dandruff':
      if (r.scalp_health?.dandruff_flakes_present === undefined) return null;
      return r.scalp_health.dandruff_flakes_present ? 4 : 9;
    case 'sebum': {
      const s = num(r.oil_sebum?.sebum_level_score);
      return s == null ? null : to10(s);
    }
    case 'hydration':
      return to10(r.scalp_health?.hydration_score);
    case 'breakage': {
      const se = num(r.hair_breakage?.split_ends_ratio);
      if (se == null) return null;
      const pct = se <= 1 ? se * 100 : se;
      return to10(10 - pct / 10);
    }
  }
  return null;
}

export function buildTrichoScoreboard(analysis: any): TrichoScoreboard {
  const overallAnalysis = analysis?.overall_analysis || {};
  const ai = overallAnalysis.trichoscopy_scoreboard;

  if (ai && Array.isArray(ai.parameters) && ai.parameters.length) {
    const params: TrichoParam[] = ai.parameters.map((p: any) => {
      const regions: Record<string, number | null> = {};
      REGION_KEYS.forEach(({ key }) => {
        const v = p.regions?.[key];
        regions[key] = v === 'insufficient' ? null : to10(v);
      });
      const score = p.status === 'insufficient' ? null : to10(p.score);
      return {
        key: p.key || p.label,
        label: p.label || p.key,
        score,
        value: p.value ?? null,
        status: score == null ? 'insufficient' : statusFor(score),
        note: p.note,
        regions,
      };
    });
    const regionScores: Record<string, number | null> = {};
    REGION_KEYS.forEach(({ key }) => {
      regionScores[key] = to10(ai.region_scores?.[key]) ?? avg(params.map((p) => p.regions[key]));
    });
    return {
      overall: to10(ai.overall_scalp_score) ?? avg(params.map((p) => p.score)),
      scalpType: ai.scalp_type || null,
      vulnerableRegion: ai.most_vulnerable_region || null,
      params,
      regionScores,
      source: 'ai',
    };
  }

  const params: TrichoParam[] = PARAMS.map(({ key, label }) => {
    const regions: Record<string, number | null> = {};
    REGION_KEYS.forEach(({ key: rk, field }) => {
      regions[rk] = deriveRegion(key, analysis?.[field]);
    });
    const macro = deriveRegion(key, analysis?.macro_analysis);
    const score = avg([...Object.values(regions), macro]);
    return { key, label, score, status: statusFor(score), regions };
  });

  const regionScores: Record<string, number | null> = {};
  REGION_KEYS.forEach(({ key, field }) => {
    const r = analysis?.[field];
    regionScores[key] = to10(r?.region_health_score ?? r?.health_score);
  });

  const sebum = params.find((p) => p.key === 'sebum')?.score;
  const hyd = params.find((p) => p.key === 'hydration')?.score;
  let scalpType: string | null = null;
  if (sebum != null) scalpType = sebum < 4 ? 'Oily' : hyd != null && hyd < 4.5 ? 'Dry' : 'Normal';

  const worst = Object.entries(regionScores)
    .filter(([, v]) => v != null)
    .sort((a, b) => (a[1] as number) - (b[1] as number))[0];

  return {
    overall: to10(analysis?.overall_health_score) ?? avg(params.map((p) => p.score)),
    scalpType,
    vulnerableRegion: worst ? REGION_KEYS.find((r) => r.key === worst[0])?.label ?? null : null,
    params,
    regionScores,
    source: 'derived',
  };
}

export const STATUS_LABEL: Record<ParamStatus, string> = {
  healthy: 'Healthy',
  attention: 'Needs attention',
  priority: 'High priority',
  insufficient: 'Insufficient data',
};
