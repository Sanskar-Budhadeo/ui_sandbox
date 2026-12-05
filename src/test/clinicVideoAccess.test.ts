import { describe, it, expect } from 'vitest';
import { videoAccess, validVideoSecret } from '../../supabase/functions/clinic-video/policy';
import { consumerVoiceLanguage, reportVoiceSummary } from '@/lib/consumerVoice';

describe('paid clinic video access', () => {
  it('locks an unconfigured clinic by default', () => { expect(videoAccess(null)).toContain('locked'); });
  it('keeps disabled clinics locked even with credits', () => { expect(videoAccess({ enabled: false, credits: 100 })).toContain('locked'); });
  it('blocks enabled clinics once video credits run out', () => { expect(videoAccess({ enabled: true, credits: 0 })).toBe('Out of video credits. Reach out to admin.'); });
  it('allows enabled clinics with at least one video credit', () => { expect(videoAccess({ enabled: true, credits: 1 })).toBeNull(); });
  it('preserves a terminal provider block until admin recovery', () => { expect(videoAccess({ enabled: true, credits: 4, paused_reason: 'Access denied' })).toBe('Access denied'); });
  it('does not permit referencing unrelated secrets', () => { expect(validVideoSecret('SUPABASE_SERVICE_ROLE_KEY')).toBe(false); expect(validVideoSecret('VIDEO_CLINIC_A')).toBe(true); });
});
describe('consumer report voice', () => {
  it('uses Hindi for a Hindi report preference', () => { expect(consumerVoiceLanguage('hi')).toBe('hi-IN'); });
  it('uses the saved score without inventing findings', () => { expect(reportVoiceSummary('skin', { overall_health_score: 73 })).toContain('73 out of 100'); expect(reportVoiceSummary('skin', {})).not.toContain('out of 100'); });
});