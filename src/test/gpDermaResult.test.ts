import { describe, it, expect } from 'vitest';
import { normalizeGpDermaResult, biopsyVerdict } from '@/gp-derma/utils/gpDermaResult';

describe('GP-Derma result normalizer', () => {
  it('always gives an explicit biopsy verdict', () => {
    expect(biopsyVerdict(normalizeGpDermaResult({})).label).toBe('BIOPSY NOT REQUIRED');
    const r = normalizeGpDermaResult({ biopsy: { recommended: 'yes', urgency: 'urgent' } } as any);
    expect(biopsyVerdict(r).label).toBe('BIOPSY RECOMMENDED — urgent');
  });
  it('fills first-line treatment and barrier repair from alternate keys', () => {
    const r = normalizeGpDermaResult({ treatment_recommendations: ['Mometasone 0.1% BD x 2 wks', 'Antihistamine'], barrier_repair_regimen: ['Ceramide emollient BD'] } as any);
    expect(r.allopathy_treatment?.first_line).toBe('Mometasone 0.1% BD x 2 wks');
    expect(r.barrier_repair).toEqual(['Ceramide emollient BD']);
  });
});
