import { describe, it, expect } from 'vitest';
import { moveItem, splitInstructionPresets, groupByCategory } from '@/lib/prescriptions/rxMedicineOrder';
import { resolveRxWorkspacePrefs } from '@/lib/prescriptions/rxWorkspacePrefs';

describe('prescription medicine order', () => {
  it('moves a medicine to any position', () => {
    expect(moveItem(['a', 'b', 'c', 'd'], 3, 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
  });
  it('keeps acne medicines before hair medicines once grouped', () => {
    const meds = [
      { n: 'Clindamycin', c: 'Acne' }, { n: 'Minoxidil', c: 'Hair' }, { n: 'Doxy', c: 'acne' }, { n: 'Sunscreen', c: '' },
    ];
    expect(groupByCategory(meds, (m) => m.c).map((m) => m.n)).toEqual(['Clindamycin', 'Doxy', 'Minoxidil', 'Sunscreen']);
  });
  it('reads several instructions saved for one medicine', () => {
    expect(splitInstructionPresets('1. Apply thin film\n2. Night only | Night only\n- Avoid eyes')).toEqual(['Apply thin film', 'Night only', 'Avoid eyes']);
  });
});

describe('prescription page style setting', () => {
  it('defaults to step by step', () => {
    expect(resolveRxWorkspacePrefs(null, null)).toMatchObject({ mode: 'steps', grouping: false });
  });
  it('uses the doctor choice when the clinic allows it', () => {
    expect(resolveRxWorkspacePrefs({ mode: 'single' }, { workspace_mode: 'steps', allow_doctor_override: true }).mode).toBe('single');
  });
  it('uses the clinic choice when the clinic has locked it', () => {
    expect(resolveRxWorkspacePrefs({ mode: 'single', grouping: false }, { workspace_mode: 'steps', group_by_category: true, allow_doctor_override: false }))
      .toMatchObject({ mode: 'steps', grouping: true, locked: true });
  });
});
