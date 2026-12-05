/**
 * Maps UI region / sub-category ids (body diagram + dermatoscope wizard) onto the
 * DB taxonomy keys in `public.scan_regions` / `public.scan_subcategories`.
 *
 * Without this mapping the layered prompt composer (Master + Universal + Organ +
 * Scan + Disease) never resolves the Organ/Scan layers, because diagram ids like
 * `scalp` or `chest` do not exist as `scan_regions.key` values.
 */

/** All valid `scan_regions.key` values. */
export const TAXONOMY_REGION_KEYS = [
  'face',
  'hair_scalp',
  'neck',
  'ear',
  'nose',
  'eye_eyelid',
  'oral_mucosa',
  'hands',
  'feet',
  'nails',
  'genital_mucosa',
  'perianal',
  'breast_nipple',
  'wound',
  'burn',
  'skin',
  'other',
] as const;

export type TaxonomyRegionKey = (typeof TAXONOMY_REGION_KEYS)[number];

const REGION_KEY_SET = new Set<string>(TAXONOMY_REGION_KEYS);

/** UI/diagram region id -> taxonomy region key. */
const REGION_ALIASES: Record<string, TaxonomyRegionKey> = {
  // head & neck
  scalp: 'hair_scalp',
  hair: 'hair_scalp',
  hair_scalp: 'hair_scalp',
  ears: 'ear',
  ear: 'ear',
  face: 'face',
  facial: 'face',
  nose: 'nose',
  eye: 'eye_eyelid',
  eyelid: 'eye_eyelid',
  eye_eyelid: 'eye_eyelid',
  oral: 'oral_mucosa',
  mouth: 'oral_mucosa',
  oral_mucosa: 'oral_mucosa',
  neck: 'neck',
  nape: 'neck',

  // extremities
  hands: 'hands',
  hand: 'hands',
  feet: 'feet',
  foot: 'feet',
  heel: 'feet',
  nails: 'nails',
  nail: 'nails',

  // trunk / generic skin
  chest: 'skin',
  abdomen: 'skin',
  back: 'skin',
  lower_back: 'skin',
  arms: 'skin',
  arm: 'skin',
  legs: 'skin',
  leg: 'skin',
  axilla: 'skin',
  trunk: 'skin',
  skin: 'skin',
  pediatric_skin: 'skin',
  autoimmune_skin: 'skin',
  infectious_skin: 'skin',

  // special sites
  inframammary: 'breast_nipple',
  breast: 'breast_nipple',
  breast_nipple: 'breast_nipple',
  groin: 'genital_mucosa',
  genital: 'genital_mucosa',
  genital_mucosa: 'genital_mucosa',
  perianal: 'perianal',

  // wounds / scars / burns
  scar_assessment: 'wound',
  scar: 'wound',
  ulcer: 'wound',
  wound: 'wound',
  burn: 'burn',
};

const normalize = (value?: string | null): string =>
  (value ?? '')
    .toString()
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');

/**
 * Resolves any UI region id to a taxonomy region key. Unknown values fall back to
 * `other`, which has its own organ prompt in the DB.
 */
export const toScanRegionKey = (regionId?: string | null): TaxonomyRegionKey => {
  const key = normalize(regionId);
  if (!key) return 'other';
  if (REGION_KEY_SET.has(key)) return key as TaxonomyRegionKey;
  return REGION_ALIASES[key] ?? 'other';
};

/**
 * Normalizes a sub-category label to the `scan_subcategories.key` convention
 * (snake_case). Returns null when nothing usable was supplied.
 */
export const toScanSubcategoryKey = (subcategoryId?: string | null): string | null => {
  const key = normalize(subcategoryId);
  return key ? key : null;
};

/** Human label used for region-specific report sections. */
export const REGION_KEY_LABELS: Record<TaxonomyRegionKey, string> = {
  face: 'Facial',
  hair_scalp: 'Scalp & hair',
  neck: 'Neck',
  ear: 'Ear',
  nose: 'Nose',
  eye_eyelid: 'Eye & eyelid',
  oral_mucosa: 'Oral mucosa',
  hands: 'Hand',
  feet: 'Foot',
  nails: 'Nail',
  genital_mucosa: 'Genital',
  perianal: 'Perianal',
  breast_nipple: 'Breast & nipple',
  wound: 'Wound & scar',
  burn: 'Burn',
  skin: 'Skin',
  other: 'Site',
};

export const regionKeyLabel = (regionId?: string | null): string =>
  REGION_KEY_LABELS[toScanRegionKey(regionId)];
