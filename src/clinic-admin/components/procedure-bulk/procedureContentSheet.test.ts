import { describe, it, expect } from 'vitest';
import { parseSheet, parseDays, columnsFor } from './procedureContentSheet';
const procs = [{ id: 'a', procedure_name: 'HydraFacial', procedure_category: 'Skin' }, { id: 'b', procedure_name: 'Peel', procedure_category: 'Skin' }];
const H = columnsFor(['intake', 'consent', 'pre', 'post']);
describe('procedure content sheet', () => {
  it('matches by ID, then exact name', () => {
    const r = parseSheet([H, ['a', '', '', 'Q?'], ['', '', ' peel ', '', 'text']], procs);
    expect(r.map(x => x.procedure_id)).toEqual(['a', 'b']);
  });
  it('skips other-clinic or unknown procedures', () => {
    expect(parseSheet([H, ['zzz', '', 'Botox', 'Q?']], procs)[0].issue).toBe('Procedure not found in this clinic');
  });
  it('flags duplicate rows for the same procedure', () => {
    expect(parseSheet([H, ['a', '', '', 'Q?'], ['a', '', '', 'Q2?']], procs)[1].procedure_id).toBeNull();
  });
  it('blank days default to 1 day before and same day after', () => {
    const r = parseSheet([H, ['a', '', '', '', '', '', 'Avoid sun', '', 'Apply cream']], procs)[0];
    expect(r.days).toEqual({ pre: [1], post: [0] });
  });
  it('reads given days for a care-only sheet', () => {
    const C = columnsFor(['pre', 'post']);
    const r = parseSheet([C, ['a', '', '', '2,1', 'Avoid sun', '0,3', 'Apply cream']], procs, ['pre', 'post'])[0];
    expect(r.days).toEqual({ pre: [2, 1], post: [0, 3] });
    expect(r.texts.post).toBe('Apply cream');
  });
  it('parses day lists', () => { expect(parseDays('', 1)).toEqual([1]); expect(parseDays('-2, 1', 1)).toEqual([2, 1]); });
});
