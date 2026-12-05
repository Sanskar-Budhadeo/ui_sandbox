// Single source of truth for "which body region should the targeted skin scan
// use?". Consumed by TargetedSkinScanInterface so the body diagram is only shown
// when the site genuinely cannot be derived (the "Auto" fallback).

import { getRegion, inferRegion } from './scanTaxonomy';
import type { ScanType } from './inferScanType';

/** Region ids understood by EnhancedBodyRegionSelector / analyze-targeted-skin. */
export const ANALYSIS_REGIONS = [
  'face',
  'scalp',
  'neck',
  'ears',
  'chest',
  'back',
  'abdomen',
  'arms',
  'hands',
  'legs',
  'feet',
  'groin',
  'axilla',
  'inframammary',
  'scar_assessment',
  'pediatric_skin',
  'autoimmune_skin',
  'infectious_skin',
] as const;

export type AnalysisRegion = (typeof ANALYSIS_REGIONS)[number];

const ANALYSIS_REGION_SET = new Set<string>(ANALYSIS_REGIONS);

/** Taxonomy region -> analysis region. Regions with no anatomical site are omitted. */
export const TAXONOMY_REGION_MAP: Record<string, AnalysisRegion> = {
  face: 'face',
  hair_scalp: 'scalp',
  neck: 'neck',
  ear: 'ears',
  nose: 'face',
  eye_eyelid: 'face',
  hands: 'hands',
  feet: 'feet',
  nails: 'hands',
  oral_mucosa: 'face',
  genital_mucosa: 'groin',
  perianal: 'groin',
  breast_nipple: 'inframammary',
  wound: 'scar_assessment',
  burn: 'scar_assessment',
};

/** Taxonomy regions that are deliberately non-anatomical — always need a diagram pick. */
export const GENERIC_TAXONOMY_REGIONS = ['skin', 'other'] as const;

/** Sub-category -> analysis region, used when the parent region is generic. */
const SUBCATEGORY_REGION_MAP: Record<string, AnalysisRegion> = {
  acne: 'face',
  pigmentation: 'face',
  'vascular lesion': 'face',
  'cosmetic assessment': 'face',
  'hair loss': 'scalp',
  'scalp lesion': 'scalp',
  'hair shaft': 'scalp',
  follicle: 'scalp',
  'pigmented nail': 'hands',
  'nail dystrophy': 'hands',
  'fungal nail': 'hands',
  'nail fold': 'hands',
  'nail tumor': 'hands',
  scar: 'scar_assessment',
  ulcer: 'scar_assessment',
  wound: 'scar_assessment',
  burn: 'scar_assessment',
  infection: 'infectious_skin',

};

/** Scan type -> analysis region. Only unambiguous types map. */
const SCAN_TYPE_REGION_MAP: Record<string, AnalysisRegion> = {
  facial: 'face',
  face: 'face',
  hair: 'scalp',
  scalp: 'scalp',
};

export type RegionSource =
  | 'explicit'
  | 'taxonomy'
  | 'subcategory'
  | 'context'
  | 'scan_type'
  | null;

export interface ResolveScanRegionInput {
  /** Region from the wizard/URL — taxonomy id or already-resolved analysis region. */
  region?: string | null;
  /** Sub-category label from the wizard/URL. */
  subcategory?: string | null;
  /** Selected scan type (skin | facial | hair | prediction | ...). */
  scanType?: ScanType | string | null;
  /** Free text: appointment reason, service name, session notes. */
  contextText?: string | null;
}

export interface ResolvedScanRegion {
  region: AnalysisRegion | null;
  source: RegionSource;
  /** True when the body diagram must be shown (region could not be derived). */
  needsDiagram: boolean;
}

const norm = (v?: string | null) => (v ? v.trim().toLowerCase() : '');

const isGenericTaxonomyRegion = (region: string) =>
  (GENERIC_TAXONOMY_REGIONS as readonly string[]).includes(region);

/**
 * Resolution order (first hit wins):
 *  1. explicit  — value is already a valid analysis region id (e.g. "back")
 *  2. taxonomy  — mappable taxonomy region (e.g. "hair_scalp" -> "scalp")
 *  3. subcategory — e.g. "Fungal nail" -> "hands"
 *  4. context   — keyword inference over appointment/service/notes text
 *  5. scan_type — facial -> face, hair -> scalp
 * Anything else returns null and the diagram is shown.
 */
export const resolveScanRegion = ({
  region,
  subcategory,
  scanType,
  contextText,
}: ResolveScanRegionInput = {}): ResolvedScanRegion => {
  const done = (r: AnalysisRegion | null, source: RegionSource): ResolvedScanRegion => ({
    region: r,
    source: r ? source : null,
    needsDiagram: !r,
  });

  const rawRegion = norm(region);

  // 1. already an analysis region id
  if (rawRegion && ANALYSIS_REGION_SET.has(rawRegion)) {
    return done(rawRegion as AnalysisRegion, 'explicit');
  }

  // 2. taxonomy region (generic ones fall through to the smarter signals)
  if (rawRegion && !isGenericTaxonomyRegion(rawRegion)) {
    const mapped = TAXONOMY_REGION_MAP[rawRegion];
    if (mapped) return done(mapped, 'taxonomy');
  }

  // 3. sub-category label
  const sub = norm(subcategory);
  if (sub && SUBCATEGORY_REGION_MAP[sub]) {
    return done(SUBCATEGORY_REGION_MAP[sub], 'subcategory');
  }

  // 4. free-text context (appointment reason / service / notes)
  const text = norm(contextText);
  if (text) {
    const hit = inferRegion(text);
    if (hit.region && !isGenericTaxonomyRegion(hit.region)) {
      const mapped = TAXONOMY_REGION_MAP[hit.region];
      if (mapped) return done(mapped, 'context');
    }
    if (hit.subcategory && SUBCATEGORY_REGION_MAP[norm(hit.subcategory)]) {
      return done(SUBCATEGORY_REGION_MAP[norm(hit.subcategory)], 'context');
    }
  }

  // 5. scan type
  const st = norm(typeof scanType === 'string' ? scanType : '');
  if (st && SCAN_TYPE_REGION_MAP[st]) {
    return done(SCAN_TYPE_REGION_MAP[st], 'scan_type');
  }

  return done(null, null);
};

/** Human-readable label for the resolved region, for UI badges. */
export const analysisRegionLabel = (region: string): string => {
  const taxonomyEntry = Object.entries(TAXONOMY_REGION_MAP).find(([, v]) => v === region);
  const taxonomyLabel = taxonomyEntry ? getRegion(taxonomyEntry[0])?.label : undefined;
  if (region === 'scar_assessment') return 'Scar / Wound';
  return (
    taxonomyLabel ??
    region.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  );
};
