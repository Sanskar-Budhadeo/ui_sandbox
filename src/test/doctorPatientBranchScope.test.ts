import { describe, expect, it } from 'vitest';
import { scopeDoctorPatientRelationships } from '@/lib/doctorPatientBranchScope';

describe('doctor patient branch scope', () => {
  const direct = [{ patient: { id: 'other-branch' } }];
  const selected = [{ patient: { id: 'selected-branch' } }];
  it('does not leak unscoped doctor patients into a selected branch', () => {
    expect(scopeDoctorPatientRelationships(direct, selected, 'branch-A')).toEqual(selected);
  });
  it('keeps independent doctor patients in All branches', () => {
    expect(scopeDoctorPatientRelationships(direct, selected, 'all')).toEqual([...direct, ...selected]);
  });
});