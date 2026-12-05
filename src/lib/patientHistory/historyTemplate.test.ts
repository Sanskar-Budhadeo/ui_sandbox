import { describe, it, expect } from 'vitest';
import { resolveHistoryTemplate } from './historyTemplate';

describe('resolveHistoryTemplate', () => {
  it('defaults to all 7 columns when clinic has no template', () => {
    expect(resolveHistoryTemplate(null).columns).toEqual(
      ['timeline', 'complaints', 'medicines', 'remarks', 'treatment', 'plan', 'financial'],
    );
  });
  it('uses the clinic order chosen by super admin', () => {
    expect(resolveHistoryTemplate({ columns: ['financial', 'medicines'] }).columns).toEqual(['financial', 'medicines']);
  });
  it('drops unknown columns', () => {
    expect(resolveHistoryTemplate({ columns: ['bogus', 'plan'] }).columns).toEqual(['plan']);
  });
});
