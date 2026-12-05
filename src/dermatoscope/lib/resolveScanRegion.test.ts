import { describe, it, expect } from 'vitest';
import {
  resolveScanRegion,
  TAXONOMY_REGION_MAP,
  GENERIC_TAXONOMY_REGIONS,
  ANALYSIS_REGIONS,
  analysisRegionLabel,
} from './resolveScanRegion';
import { SCAN_TAXONOMY } from './scanTaxonomy';

describe('resolveScanRegion — explicit region', () => {
  it('passes through an already-valid analysis region id', () => {
    const r = resolveScanRegion({ region: 'back' });
    expect(r).toEqual({ region: 'back', source: 'explicit', needsDiagram: false });
  });

  it('is case/whitespace insensitive', () => {
    expect(resolveScanRegion({ region: '  BACK ' }).region).toBe('back');
  });

  it('maps every mappable taxonomy region to a valid analysis region', () => {
    for (const [taxonomy, mapped] of Object.entries(TAXONOMY_REGION_MAP)) {
      const r = resolveScanRegion({ region: taxonomy });
      expect(r.region).toBe(mapped);
      expect(['taxonomy', 'explicit']).toContain(r.source);
      expect(r.needsDiagram).toBe(false);
      expect(ANALYSIS_REGIONS as readonly string[]).toContain(mapped);
    }
  });

  it('covers every non-generic taxonomy region in the map', () => {
    const uncovered = SCAN_TAXONOMY.map((r) => r.region)
      .filter((r) => !(GENERIC_TAXONOMY_REGIONS as readonly string[]).includes(r))
      .filter((r) => !TAXONOMY_REGION_MAP[r]);
    expect(uncovered).toEqual([]);
  });
});

describe('resolveScanRegion — Auto (no explicit region)', () => {
  it('needs the diagram with no signals at all', () => {
    expect(resolveScanRegion()).toEqual({ region: null, source: null, needsDiagram: true });
    expect(resolveScanRegion({ region: null, scanType: null }).needsDiagram).toBe(true);
  });

  it('derives the region from the scan type', () => {
    expect(resolveScanRegion({ scanType: 'facial' })).toEqual({
      region: 'face',
      source: 'scan_type',
      needsDiagram: false,
    });
    expect(resolveScanRegion({ scanType: 'hair' }).region).toBe('scalp');
  });

  it('keeps generic scan types ambiguous', () => {
    for (const t of ['skin', 'prediction', 'cancer', 'unknown']) {
      expect(resolveScanRegion({ scanType: t }).needsDiagram).toBe(true);
    }
  });

  it('derives the region from appointment context text', () => {
    const r = resolveScanRegion({ scanType: 'skin', contextText: 'Fungal nail follow-up' });
    expect(r.region).toBe('hands');
    expect(r.source).toBe('context');
  });

  it('derives from context for anatomical keywords', () => {
    expect(resolveScanRegion({ contextText: 'left foot ulcer review' }).region).toBe(
      'scar_assessment'
    );
    expect(resolveScanRegion({ contextText: 'nipple discharge check' }).region).toBe(
      'inframammary'
    );
    expect(resolveScanRegion({ contextText: 'perianal itching' }).region).toBe('groin');
  });

  it('leaves non-anatomical context ambiguous', () => {
    expect(resolveScanRegion({ contextText: 'general skin rash all over' }).needsDiagram).toBe(
      true
    );
    expect(resolveScanRegion({ contextText: 'routine review' }).needsDiagram).toBe(true);
  });
});

describe('resolveScanRegion — precedence', () => {
  it('explicit region beats scan type and context', () => {
    const r = resolveScanRegion({
      region: 'back',
      scanType: 'facial',
      contextText: 'fungal nail',
    });
    expect(r).toEqual({ region: 'back', source: 'explicit', needsDiagram: false });
  });

  it('taxonomy region beats sub-category, context and scan type', () => {
    const r = resolveScanRegion({
      region: 'feet',
      subcategory: 'Acne',
      scanType: 'facial',
      contextText: 'scalp lesion',
    });
    expect(r.region).toBe('feet');
    expect(['taxonomy', 'explicit']).toContain(r.source);
  });

  it('generic region falls through to the sub-category', () => {
    const r = resolveScanRegion({ region: 'skin', subcategory: 'Fungal nail' });
    expect(r).toEqual({ region: 'hands', source: 'subcategory', needsDiagram: false });
  });

  it('generic region falls through to context, then scan type', () => {
    expect(resolveScanRegion({ region: 'other', contextText: 'melasma on cheeks' }).region).toBe(
      'face'
    );
    expect(resolveScanRegion({ region: 'skin', scanType: 'hair' })).toEqual({
      region: 'scalp',
      source: 'scan_type',
      needsDiagram: false,
    });
  });

  it('generic region with no other signal still needs the diagram', () => {
    for (const g of GENERIC_TAXONOMY_REGIONS) {
      expect(resolveScanRegion({ region: g, scanType: 'skin' }).needsDiagram).toBe(true);
    }
  });

  it('unknown region strings are ignored, not trusted', () => {
    const r = resolveScanRegion({ region: 'left_elbow_ish', scanType: 'facial' });
    expect(r.region).toBe('face');
    expect(r.source).toBe('scan_type');
    expect(resolveScanRegion({ region: 'left_elbow_ish' }).needsDiagram).toBe(true);
  });

  it('is idempotent — feeding a resolved region back in is stable', () => {
    const once = resolveScanRegion({ region: 'hair_scalp' });
    const twice = resolveScanRegion({ region: once.region });
    expect(twice.region).toBe(once.region);
  });

  it('never returns a region outside the analysis region set', () => {
    const cases = [
      { region: 'nails' },
      { subcategory: 'Hair loss' },
      { contextText: 'burn scar' },
      { scanType: 'facial' },
    ];
    for (const c of cases) {
      const r = resolveScanRegion(c);
      if (r.region) expect(ANALYSIS_REGIONS as readonly string[]).toContain(r.region);
    }
  });

  it('sub-category matching ignores casing and padding', () => {
    expect(resolveScanRegion({ region: 'skin', subcategory: '  hair LOSS ' }).region).toBe('scalp');
  });
});

describe('analysisRegionLabel', () => {
  it('labels known and unknown regions readably', () => {
    expect(analysisRegionLabel('scar_assessment')).toBe('Scar / Wound');
    expect(analysisRegionLabel('face')).toBe('Face');
    expect(analysisRegionLabel('pediatric_skin')).toBe('Pediatric Skin');
  });
});
