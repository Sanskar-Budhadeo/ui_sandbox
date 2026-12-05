/**
 * Normalizes raw Gemini hair analysis region data to the structure expected by UI components.
 * The Gemini comprehensive_hair_synthesis prompt returns fields like `trichoscopic_findings`,
 * `inflammation_assessment`, `norwood_hamilton_assessment`, etc., but the UI components
 * expect `scalp_health`, `hair_density`, `follicular_health`, `hair_thickness`.
 * 
 * This normalizer bridges that gap so the report displays real clinical data.
 */

interface NormalizedRegion {
  region_health_score: number;
  hair_density: {
    follicles_per_cm2: number;
    density_score: number;
  };
  hair_thickness: {
    average_thickness_microns: number;
  };
  scalp_health: {
    hydration_score: number;
  };
  follicular_health: {
    visible_follicles_per_cm2: number;
    miniaturized_hairs_count: number;
  };
  summary: string;
  trichoscopic_findings?: any;
  inflammation_assessment?: any;
  norwood_hamilton_assessment?: any;
}

/**
 * Normalize a single region analysis from Gemini output to UI-expected format.
 */
export function normalizeRegion(raw: any): NormalizedRegion | null {
  if (!raw) return null;

  const trich = raw.trichoscopic_findings || {};
  const inflam = raw.inflammation_assessment || {};

  const fuPerCm2 = trich.follicular_units_per_cm2 ?? raw.hair_density?.follicles_per_cm2 ?? 45;
  const miniPct = trich.miniaturization_percentage ?? 0;
  const regionScore = raw.region_health_score ?? raw.health_score ?? 70;

  // Estimate density score from FU/cm2 (normal ~60-100, so map 20-80 range to 0-100)
  const densityScore = raw.hair_density?.density_score ?? Math.min(100, Math.max(0, ((fuPerCm2 - 20) / 60) * 100));

  // Estimate hydration from inflammation (low erythema = better hydration)
  const erythemaGrade = inflam.erythema_grade ?? 1;
  const hydrationScore = raw.scalp_health?.hydration_score ?? Math.max(30, 90 - (erythemaGrade * 15));

  // Estimate thickness from hair_diameter_diversity_percent (higher diversity = lower avg thickness in affected areas)
  const diameterDiversity = trich.hair_diameter_diversity_percent ?? 20;
  const avgThickness = raw.hair_thickness?.average_thickness_microns ?? Math.max(30, 80 - (diameterDiversity * 0.5));

  // For miniaturized count, derive from percentage and FU count
  const miniaturizedCount = raw.follicular_health?.miniaturized_hairs_count ?? Math.round((miniPct / 100) * fuPerCm2);

  // Summary: prefer clinical_rationale over summary
  const summary = raw.summary || raw.clinical_rationale || '';

  return {
    region_health_score: regionScore,
    hair_density: {
      follicles_per_cm2: fuPerCm2,
      density_score: Math.round(densityScore),
    },
    hair_thickness: {
      average_thickness_microns: Math.round(avgThickness),
    },
    scalp_health: {
      hydration_score: Math.round(hydrationScore),
    },
    follicular_health: {
      visible_follicles_per_cm2: fuPerCm2,
      miniaturized_hairs_count: miniaturizedCount,
    },
    summary,
    trichoscopic_findings: trich,
    inflammation_assessment: inflam,
    norwood_hamilton_assessment: raw.norwood_hamilton_assessment,
  };
}

/**
 * Normalize all regions from a comprehensive hair analysis.
 */
export function normalizeAllRegions(analysis: any) {
  return {
    frontal: normalizeRegion(analysis.frontal_analysis),
    crown: normalizeRegion(analysis.crown_analysis),
    left: normalizeRegion(analysis.left_side_analysis),
    right: normalizeRegion(analysis.right_side_analysis),
    back: normalizeRegion(analysis.back_analysis),
    macro: normalizeRegion(analysis.macro_analysis),
  };
}

/**
 * Get normalized regions as an array (excluding nulls).
 */
export function getNormalizedRegionArray(analysis: any) {
  const all = normalizeAllRegions(analysis);
  return [all.frontal, all.crown, all.left, all.right, all.back].filter(Boolean) as NormalizedRegion[];
}

/**
 * Extract terminal:vellus ratio string from trichoscopic data.
 */
export function getTerminalVellusRatio(analysis: any): string {
  const macro = analysis.macro_analysis as any;
  const tvRatio = macro?.trichoscopic_findings?.terminal_vellus_ratio;
  if (typeof tvRatio === 'number' && tvRatio > 0) {
    // tvRatio is like 0.25 meaning 1:4 vellus dominant, or 4.0 meaning 4:1 terminal dominant
    if (tvRatio >= 1) return `${tvRatio.toFixed(1)}:1`;
    return `1:${(1 / tvRatio).toFixed(1)}`;
  }
  
  // Try overall analysis
  const overall = analysis.overall_analysis as any;
  return overall?.terminal_vellus_ratio || "N/A";
}
