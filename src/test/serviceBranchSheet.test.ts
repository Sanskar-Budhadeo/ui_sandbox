import { describe, it, expect } from 'vitest';
import { planServiceBranchMapping } from '@/lib/services/serviceBranchSheet';
const S = new Set(['s1', 's2']); const B = new Set(['b1', 'b2']);
describe('service branch mapping sheet', () => {
  it('multiple rows for same service map to multiple branches', () => {
    const { plans } = planServiceBranchMapping([{ 'Service ID': 's1', 'Branch ID': 'b1' }, { 'Service ID': 's1', 'Branch ID': 'b2' }], S, B);
    expect(plans).toEqual([{ procedureId: 's1', mode: 'selected_branches', branchIds: ['b1', 'b2'] }]);
  });
  it('ALL or blank branch means all branches', () => {
    const { plans } = planServiceBranchMapping([{ 'Service ID': 's2', 'Branch ID': 'ALL' }, { 'Service ID': 's2', 'Branch ID': 'b1' }], S, B);
    expect(plans[0].mode).toBe('all_branches');
  });
  it('rejects other-clinic service and branch IDs', () => {
    const { plans, errors } = planServiceBranchMapping([{ 'Service ID': 'x', 'Branch ID': 'b1' }, { 'Service ID': 's1', 'Branch ID': 'zz' }], S, B);
    expect(errors).toHaveLength(2); expect(plans).toHaveLength(0);
  });
});
