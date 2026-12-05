import { describe, expect, it } from 'vitest';
import { computeProcedureUsageCounts, resolveFastRedeemProcedure } from '@/lib/packages/packageUsage';

describe('packageUsage', () => {
  it('counts procedure usage by procedure_id', () => {
    const items = [
      { procedure_id: 'proc-1', sessions: 2, clinic_procedures: { name: 'Acne Peel Face' } },
      { procedure_id: 'proc-2', sessions: 1, clinic_procedures: { name: 'Lactic Peel' } },
    ];
    const usage = [{ procedure_id: 'proc-1', procedure_name: 'Acne Peel Face' }];
    const counts = computeProcedureUsageCounts(items, usage);
    expect(counts.get('proc-1')).toBe(1);
    expect(counts.get('proc-2')).toBeUndefined();
  });

  it('attributes unscoped null procedure_id rows to a single included procedure', () => {
    const items = [
      { procedure_id: 'proc-1', sessions: 2, clinic_procedures: { name: 'Acne Peel Face' } },
    ];
    const usage = [{ procedure_id: null, procedure_name: 'Acne Peel Package' }];
    const counts = computeProcedureUsageCounts(items, usage);
    expect(counts.get('proc-1')).toBe(1);
  });

  it('resolves Fast Redeem to the single remaining procedure', () => {
    const items = [
      { procedure_id: 'proc-1', sessions: 2, procedure_name: 'Acne Peel Face' },
    ];
    const res = resolveFastRedeemProcedure(items, []);
    expect(res).toEqual({
      kind: 'single',
      procedureId: 'proc-1',
      procedureName: 'Acne Peel Face',
    });
  });

  it('prompts user to choose when multiple included procedures have remaining sessions', () => {
    const items = [
      { procedure_id: 'proc-1', sessions: 1, procedure_name: 'Lactic Peel' },
      { procedure_id: 'proc-2', sessions: 23, procedure_name: 'Acne Peel Face' },
    ];
    expect(resolveFastRedeemProcedure(items, [])).toEqual({ kind: 'choose' });
  });

  it('returns exhausted when all included procedures are fully used', () => {
    const items = [
      { procedure_id: 'proc-1', sessions: 1, procedure_name: 'Lactic Peel' },
    ];
    expect(resolveFastRedeemProcedure(items, [{ procedure_id: 'proc-1' }])).toEqual({
      kind: 'exhausted',
    });
  });
});
