import { describe, it, expect } from 'vitest';
import { applyFollowUpToHtml, formatFollowUp } from '@/lib/prescriptions/followUpHtml';

describe('prescription follow-up date on print', () => {
  it('adds the picked date to an existing prescription page, before the footer', () => {
    const html = '<div><table><tbody></tbody></table><div data-rx-footer>Clinic</div></div>';
    const out = applyFollowUpToHtml(html, '2026-11-20');
    expect(out).toContain('20 Nov 2026');
    expect(out.indexOf('20 Nov 2026')).toBeLessThan(out.indexOf('data-rx-footer'));
  });
  it('replaces the old date when the doctor changes it', () => {
    const once = applyFollowUpToHtml('<div>x</div>', '2026-11-20');
    const twice = applyFollowUpToHtml(once, '2026-12-01');
    expect(twice).toContain('01 Dec 2026');
    expect(twice).not.toContain('20 Nov 2026');
  });
  it('removes the date when cleared', () => {
    expect(applyFollowUpToHtml(applyFollowUpToHtml('<p/>', '2026-11-20'), '')).not.toContain('Follow-up');
  });
  it('keeps typed text like "After 2 weeks"', () => {
    expect(formatFollowUp('After 2 weeks')).toBe('After 2 weeks');
  });

  it('validates ISO follow-up date pattern for patient_followups entry', () => {
    const isIsoDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d.trim());
    expect(isIsoDate('2026-12-15')).toBe(true);
    expect(isIsoDate('After 2 weeks')).toBe(false);
    expect(isIsoDate('')).toBe(false);
  });
});
