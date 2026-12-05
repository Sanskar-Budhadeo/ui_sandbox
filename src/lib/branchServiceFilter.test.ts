import { describe, it, expect, vi } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
import { pickBranchForService } from './branchServiceFilter';

describe('pickBranchForService (KAN-168)', () => {
  it('switches to the only branch offering the service', () => {
    expect(pickBranchForService(['B'], 'A')).toBe('B');
  });
  it('keeps the current branch when it offers the service', () => {
    expect(pickBranchForService(['A', 'B'], 'A')).toBeNull();
  });
  it('picks the first allowed branch when current is not allowed', () => {
    expect(pickBranchForService(['B', 'C'], 'A')).toBe('B');
  });
  it('does not switch for services offered everywhere', () => {
    expect(pickBranchForService([], 'A')).toBeNull();
  });
  it('chooses a branch when none is selected yet', () => {
    expect(pickBranchForService(['B'], 'all')).toBe('B');
  });
});
