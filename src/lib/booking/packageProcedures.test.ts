import { describe, expect, it } from 'vitest';
import { selectPackageProcedures } from './packageProcedures';

describe('sold-package procedure selection', () => {
  it('keeps an inactive sold service available from its snapshot', () => {
    expect(selectPackageProcedures([{ id: 'other', is_active: true }], ['sold'], [{ id: 'sold', is_active: false }]))
      .toEqual([{ id: 'sold', is_active: false }]);
  });
  it('never falls back to unrelated or exhausted services', () => {
    expect(selectPackageProcedures([{ id: 'other' }], [], [{ id: 'exhausted' }])).toEqual([]);
    expect(selectPackageProcedures([{ id: 'other' }], ['sold'], [{ id: 'sold' }, { id: 'exhausted' }])).toEqual([{ id: 'sold' }]);
  });
});