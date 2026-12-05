import { describe, it, expect } from 'vitest';

import {
  TAXONOMY_REGION_KEYS,
  toScanRegionKey,
  toScanSubcategoryKey,
  regionKeyLabel,
} from './regionToTaxonomy';

describe('toScanRegionKey', () => {
  it('passes through every taxonomy key unchanged', () => {
    for (const key of TAXONOMY_REGION_KEYS) {
      expect(toScanRegionKey(key)).toBe(key);
    }
  });

  it('maps body-diagram ids to taxonomy keys', () => {
    const cases: Record<string, string> = {
      scalp: 'hair_scalp',
      ears: 'ear',
      face: 'face',
      neck: 'neck',
      nape: 'neck',
      chest: 'skin',
      abdomen: 'skin',
      back: 'skin',
      lower_back: 'skin',
      arms: 'skin',
      legs: 'skin',
      axilla: 'skin',
      hands: 'hands',
      feet: 'feet',
      heel: 'feet',
      inframammary: 'breast_nipple',
      groin: 'genital_mucosa',
      perianal: 'perianal',
      scar_assessment: 'wound',
      ulcer: 'wound',
      burn: 'burn',
      pediatric_skin: 'skin',
      autoimmune_skin: 'skin',
      infectious_skin: 'skin',
    };
    for (const [input, expected] of Object.entries(cases)) {
      expect(toScanRegionKey(input)).toBe(expected);
    }
  });

  it('is tolerant of casing, spaces and hyphens', () => {
    expect(toScanRegionKey('Lower Back')).toBe('skin');
    expect(toScanRegionKey('EYE-EYELID')).toBe('eye_eyelid');
    expect(toScanRegionKey('  Hair  ')).toBe('hair_scalp');
  });

  it('falls back to other for unknown or empty values', () => {
    expect(toScanRegionKey(null)).toBe('other');
    expect(toScanRegionKey(undefined)).toBe('other');
    expect(toScanRegionKey('')).toBe('other');
    expect(toScanRegionKey('spleen')).toBe('other');
  });
});

describe('toScanSubcategoryKey', () => {
  it('normalizes labels to snake_case keys', () => {
    expect(toScanSubcategoryKey('Pigmented Lesion')).toBe('pigmented_lesion');
    expect(toScanSubcategoryKey('vascular-lesion')).toBe('vascular_lesion');
    expect(toScanSubcategoryKey('acne')).toBe('acne');
  });

  it('returns null for empty input', () => {
    expect(toScanSubcategoryKey(null)).toBeNull();
    expect(toScanSubcategoryKey('  ')).toBeNull();
  });
});

describe('regionKeyLabel', () => {
  it('labels every taxonomy key', () => {
    for (const key of TAXONOMY_REGION_KEYS) {
      expect(regionKeyLabel(key).length).toBeGreaterThan(0);
    }
    expect(regionKeyLabel('scalp')).toBe('Scalp & hair');
  });
});
