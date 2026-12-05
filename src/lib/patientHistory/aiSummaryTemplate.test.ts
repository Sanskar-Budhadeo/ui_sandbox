import { describe, it, expect } from 'vitest';
import { resolveAiSummaryTemplate, AI_SUMMARY_SECTIONS } from './aiSummaryTemplate';

describe('resolveAiSummaryTemplate', () => {
  it('uses the full default including lab tests and progress when the clinic has none', () => {
    const t = resolveAiSummaryTemplate(null);
    expect(t.sections).toEqual(AI_SUMMARY_SECTIONS.map((s) => s.key));
    expect(t.sections).toContain('labs');
    expect(t.sections).toContain('progress');
    expect(t.sections).toContain('ai_reports');
  });
  it('keeps the clinic order and drops unknown sections', () => {
    expect(resolveAiSummaryTemplate({ sections: ['labs', 'bogus', 'vitals'] }).sections).toEqual(['labs', 'vitals']);
  });
});
