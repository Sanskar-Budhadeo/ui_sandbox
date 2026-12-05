// Source of truth for dermatology anatomical taxonomy.
// 17 regions, 31 sub-categories, 48 leaf nodes.
// Each region collapses onto one of the existing 5 scan types so no new
// report renderers are needed downstream.

import type { ScanType } from './inferScanType';

export interface TaxonomyRegion {
  region: string;
  label: string;
  scanType: ScanType;
  /** Sub-category display labels. Empty array = region has no sub-selection. */
  subs: readonly string[];
}

export const SCAN_TAXONOMY: readonly TaxonomyRegion[] = [
  { region: 'skin', label: 'Skin', scanType: 'skin', subs: ['Pigmented lesion','Non-pigmented lesion','Rash','Plaque','Nodule','Ulcer','Cyst','Infection','Birthmark','Scar'] },
  { region: 'hair_scalp', label: 'Hair & Scalp', scanType: 'hair', subs: ['Hair loss','Scalp lesion','Hair shaft','Follicle','Infection'] },
  { region: 'nails', label: 'Nails', scanType: 'skin', subs: ['Pigmented nail','Nail dystrophy','Fungal nail','Nail fold','Nail tumor'] },
  { region: 'oral_mucosa', label: 'Oral Mucosa', scanType: 'skin', subs: ['Tongue','Buccal mucosa','Gingiva','Palate','Floor of mouth','Lip mucosa'] },
  { region: 'face', label: 'Face', scanType: 'facial', subs: ['Acne','Pigmentation','Mole','Vascular lesion','Cosmetic assessment'] },
  { region: 'eye_eyelid', label: 'Eye / Eyelid', scanType: 'skin', subs: [] },
  { region: 'ear', label: 'Ear', scanType: 'skin', subs: [] },
  { region: 'nose', label: 'Nose', scanType: 'skin', subs: [] },
  { region: 'neck', label: 'Neck', scanType: 'skin', subs: [] },
  { region: 'genital_mucosa', label: 'Genital Mucosa', scanType: 'skin', subs: [] },
  { region: 'perianal', label: 'Perianal Region', scanType: 'skin', subs: [] },
  { region: 'breast_nipple', label: 'Breast / Nipple', scanType: 'skin', subs: [] },
  { region: 'hands', label: 'Hands', scanType: 'skin', subs: [] },
  { region: 'feet', label: 'Feet', scanType: 'skin', subs: [] },
  { region: 'wound', label: 'Wound', scanType: 'skin', subs: [] },
  { region: 'burn', label: 'Burn', scanType: 'skin', subs: [] },
  { region: 'other', label: 'Other', scanType: 'skin', subs: [] },
] as const;

export const TAXONOMY_TOTALS = {
  regions: SCAN_TAXONOMY.length,
  subcategories: SCAN_TAXONOMY.reduce((n, r) => n + r.subs.length, 0),
  leaves: SCAN_TAXONOMY.reduce((n, r) => n + r.subs.length, 0) + SCAN_TAXONOMY.filter((r) => r.subs.length === 0).length,
} as const;

export const getRegion = (value: string): TaxonomyRegion | undefined =>
  SCAN_TAXONOMY.find((r) => r.region === value);

export const getSubcategories = (region: string): readonly string[] =>
  getRegion(region)?.subs ?? [];

export const regionToScanType = (region: string): ScanType =>
  getRegion(region)?.scanType ?? 'skin';

export const allRegionOptions = () =>
  SCAN_TAXONOMY.map((r) => ({ value: r.region, label: r.label, scanType: r.scanType }));

/**
 * Anatomical-region inference from free-text (appointment notes, procedure name).
 * Returns the region + optional sub-category with the highest keyword score.
 * Keyword scoring mirrors inferScanType — longer, more specific phrases win.
 */
interface RegionRule {
  region: string;
  subcategory?: string;
  kw: string;
  score: number;
}

const REGION_RULES: RegionRule[] = [
  // Nails
  { region: 'nails', subcategory: 'Fungal nail', kw: 'fungal nail', score: 100 },
  { region: 'nails', subcategory: 'Fungal nail', kw: 'onychomycosis', score: 100 },
  { region: 'nails', subcategory: 'Pigmented nail', kw: 'pigmented nail', score: 95 },
  { region: 'nails', subcategory: 'Pigmented nail', kw: 'melanonychia', score: 95 },
  { region: 'nails', subcategory: 'Nail dystrophy', kw: 'nail dystrophy', score: 95 },
  { region: 'nails', subcategory: 'Nail fold', kw: 'paronychia', score: 90 },
  { region: 'nails', kw: 'nail', score: 60 },
  // Oral mucosa
  { region: 'oral_mucosa', subcategory: 'Tongue', kw: 'tongue', score: 90 },
  { region: 'oral_mucosa', subcategory: 'Buccal mucosa', kw: 'buccal', score: 90 },
  { region: 'oral_mucosa', subcategory: 'Gingiva', kw: 'gingiva', score: 90 },
  { region: 'oral_mucosa', subcategory: 'Palate', kw: 'palate', score: 90 },
  { region: 'oral_mucosa', subcategory: 'Lip mucosa', kw: 'lip mucosa', score: 90 },
  { region: 'oral_mucosa', kw: 'oral', score: 60 },
  { region: 'oral_mucosa', kw: 'mouth', score: 55 },
  // Hair & scalp
  { region: 'hair_scalp', subcategory: 'Hair loss', kw: 'hair loss', score: 95 },
  { region: 'hair_scalp', subcategory: 'Hair loss', kw: 'alopecia', score: 95 },
  { region: 'hair_scalp', subcategory: 'Scalp lesion', kw: 'scalp lesion', score: 95 },
  { region: 'hair_scalp', kw: 'trichoscop', score: 90 },
  { region: 'hair_scalp', kw: 'scalp', score: 65 },
  { region: 'hair_scalp', kw: 'hair', score: 55 },
  // Face
  { region: 'face', subcategory: 'Acne', kw: 'acne', score: 90 },
  { region: 'face', subcategory: 'Pigmentation', kw: 'melasma', score: 90 },
  { region: 'face', subcategory: 'Pigmentation', kw: 'pigmentation', score: 80 },
  { region: 'face', subcategory: 'Mole', kw: 'mole', score: 75 },
  { region: 'face', subcategory: 'Vascular lesion', kw: 'telangiectasia', score: 85 },
  { region: 'face', subcategory: 'Cosmetic assessment', kw: 'cosmetic', score: 70 },
  { region: 'face', kw: 'facial', score: 65 },
  { region: 'face', kw: 'face', score: 55 },
  // Other named regions
  { region: 'eye_eyelid', kw: 'eyelid', score: 90 },
  { region: 'eye_eyelid', kw: 'periocular', score: 90 },
  { region: 'ear', kw: 'ear', score: 65 },
  { region: 'nose', kw: 'nose', score: 65 },
  { region: 'nose', kw: 'nasal', score: 65 },
  { region: 'neck', kw: 'neck', score: 65 },
  { region: 'genital_mucosa', kw: 'genital', score: 90 },
  { region: 'perianal', kw: 'perianal', score: 95 },
  { region: 'perianal', kw: 'anal', score: 60 },
  { region: 'breast_nipple', kw: 'breast', score: 85 },
  { region: 'breast_nipple', kw: 'nipple', score: 90 },
  { region: 'hands', kw: 'hand', score: 65 },
  { region: 'hands', kw: 'palm', score: 60 },
  { region: 'feet', kw: 'foot', score: 65 },
  { region: 'feet', kw: 'feet', score: 65 },
  { region: 'feet', kw: 'sole', score: 55 },
  { region: 'wound', kw: 'wound', score: 90 },
  { region: 'wound', kw: 'ulcer', score: 80 },
  { region: 'burn', kw: 'burn', score: 90 },
  // Generic skin sub-category hints (region stays 'skin')
  { region: 'skin', subcategory: 'Pigmented lesion', kw: 'pigmented lesion', score: 90 },
  { region: 'skin', subcategory: 'Non-pigmented lesion', kw: 'non-pigmented', score: 85 },
  { region: 'skin', subcategory: 'Plaque', kw: 'plaque', score: 75 },
  { region: 'skin', subcategory: 'Nodule', kw: 'nodule', score: 75 },
  { region: 'skin', subcategory: 'Cyst', kw: 'cyst', score: 75 },
  { region: 'skin', subcategory: 'Rash', kw: 'rash', score: 65 },
  { region: 'skin', subcategory: 'Birthmark', kw: 'birthmark', score: 85 },
  { region: 'skin', subcategory: 'Scar', kw: 'scar', score: 60 },
  { region: 'skin', subcategory: 'Infection', kw: 'infection', score: 60 },
];

export interface RegionInference {
  region: string | null;
  subcategory: string | null;
  matched: string | null;
  score: number;
}

export const inferRegion = (
  ...texts: (string | null | undefined)[]
): RegionInference => {
  const blob = texts.filter(Boolean).join(' ').toLowerCase();
  if (!blob) return { region: null, subcategory: null, matched: null, score: 0 };
  let best: RegionRule | null = null;
  for (const r of REGION_RULES) {
    if (blob.includes(r.kw) && (!best || r.score > best.score)) best = r;
  }
  if (!best) return { region: null, subcategory: null, matched: null, score: 0 };
  return {
    region: best.region,
    subcategory: best.subcategory ?? null,
    matched: best.kw,
    score: best.score,
  };
};
