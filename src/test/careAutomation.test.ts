import { describe, expect, it } from 'vitest';
import { feedbackDueAt, feedbackEligible, followupDueAt } from '../../supabase/functions/clinic-bot-notifications/eligibility';
describe('clinical care timing', () => {
  it('sends feedback 24 hours after completion, never before', () => {
    const s = { status: 'completed', session_number: 1, completed_at: '2026-10-31T10:00:00Z' };
    expect(feedbackDueAt(s.completed_at).toISOString()).toBe('2026-11-01T10:00:00.000Z');
    expect(feedbackEligible(s, new Date('2026-11-01T09:59:59Z'))).toBe(false);
    expect(feedbackEligible(s, new Date('2026-11-01T10:00:00Z'))).toBe(true);
  });
  it('only first completed session receives feedback', () => {
    expect(feedbackEligible({ status: 'completed', session_number: 2, completed_at: '2026-10-30T10:00:00Z' }, new Date('2026-11-01'))).toBe(false);
    expect(feedbackEligible({ status: 'cancelled', session_number: 1, completed_at: '2026-10-30T10:00:00Z' }, new Date('2026-11-01'))).toBe(false);
  });
  it('follow-up reminder is two days before at 9am India time', () => {
    expect(followupDueAt('2026-11-03').toISOString()).toBe('2026-11-01T03:30:00.000Z');
  });
});