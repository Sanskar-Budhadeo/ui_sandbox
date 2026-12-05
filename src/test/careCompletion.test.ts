import { describe, it, expect } from 'vitest';
import { summarizeNps } from '@/lib/clinical/careFeedback';
import { reusableCommonConsent } from '@/lib/consent/commonCareConsent';
describe('care completion rules', () => {
  it('counts 9–10 as promoters, 7–8 as passive, and 0–6 as detractors', () => {
    expect(summarizeNps([0, 6, 7, 8, 9, 10])).toEqual({ nps: 0, promoters: 2, passives: 2, detractors: 2, npsCount: 6 });
    expect(summarizeNps([9, 10, 8, 6]).nps).toBe(25);
  });
  it('excludes missing or invalid ratings rather than treating them as zero', () => {
    expect(summarizeNps([null, undefined, -1, 11, 9]).npsCount).toBe(1);
  });
  const signed = { template_id: 'common', consent_status: 'signed', signature_data: 'patient', provider_signature_data: 'doctor', signature_timestamp: '2026-10-01T00:00:00Z', expires_at: '2027-04-01T00:00:00Z' };
  const now = Date.parse('2026-11-01T00:00:00Z');
  it('reuses common consent only within configured validity', () => {
    expect(reusableCommonConsent(signed, 'common', 180, now)).toBe(true);
    expect(reusableCommonConsent(signed, 'common', 30, now)).toBe(false);
  });
  it('never substitutes common consent for a procedure-specific template', () => {
    expect(reusableCommonConsent(signed, 'procedure', 180, now)).toBe(false);
  });
  it('requires patient and doctor signatures, and rejects revoked or expired consent', () => {
    expect(reusableCommonConsent({ ...signed, provider_signature_data: '' }, 'common', 180, now)).toBe(false);
    expect(reusableCommonConsent({ ...signed, withdrawn_at: '2026-10-31' }, 'common', 180, now)).toBe(false);
    expect(reusableCommonConsent({ ...signed, expires_at: '2026-10-31' }, 'common', 180, now)).toBe(false);
  });
});