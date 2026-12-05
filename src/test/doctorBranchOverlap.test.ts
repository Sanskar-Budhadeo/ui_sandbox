import { describe, expect, it } from 'vitest';
import { permitsDoctorBranchOverlap } from '../../supabase/functions/_shared/doctor-branch-overlap';

describe('clinic-controlled doctor branch overlap', () => {
  it('allows simultaneous different-branch bookings when enabled', () => {
    expect(permitsDoctorBranchOverlap(true, 'clinic-a', 'branch-1', { clinic_id: 'clinic-a', branch_id: 'branch-2' })).toBe(true);
  });
  it('retains restrictions by default', () => {
    expect(permitsDoctorBranchOverlap(false, 'clinic-a', 'branch-1', { clinic_id: 'clinic-a', branch_id: 'branch-2' })).toBe(false);
  });
  it('never exempts another clinic', () => {
    expect(permitsDoctorBranchOverlap(true, 'clinic-a', 'branch-1', { clinic_id: 'clinic-b', branch_id: 'branch-2' })).toBe(false);
  });
  it('retains same-branch and unknown-branch restrictions', () => {
    expect(permitsDoctorBranchOverlap(true, 'clinic-a', 'branch-1', { clinic_id: 'clinic-a', branch_id: 'branch-1' })).toBe(false);
    expect(permitsDoctorBranchOverlap(true, 'clinic-a', 'branch-1', { clinic_id: 'clinic-a', branch_id: null })).toBe(false);
  });
});