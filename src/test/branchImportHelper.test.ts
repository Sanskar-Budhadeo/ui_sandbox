import { describe, it, expect } from 'vitest';
import { resolveProcedureBranches, type ClinicBranchRef } from '@/lib/services/branchImportHelper';

const BRANCHES: ClinicBranchRef[] = [
  { id: 'b-1', branch_name: 'Andheri West', branch_code: 'AND' },
  { id: 'b-2', branch_name: 'Bandra', branch_code: 'BND' },
  { id: 'b-3', branch_name: 'Juhu', branch_code: 'JUH' },
];

describe('resolveProcedureBranches', () => {
  it('returns all_branches for blank or ALL values', () => {
    expect(resolveProcedureBranches('', BRANCHES)).toEqual({ mode: 'all_branches', branchIds: [], unknownTokens: [] });
    expect(resolveProcedureBranches(undefined, BRANCHES)).toEqual({ mode: 'all_branches', branchIds: [], unknownTokens: [] });
    expect(resolveProcedureBranches('ALL', BRANCHES)).toEqual({ mode: 'all_branches', branchIds: [], unknownTokens: [] });
    expect(resolveProcedureBranches('All branches', BRANCHES)).toEqual({ mode: 'all_branches', branchIds: [], unknownTokens: [] });
  });

  it('matches by branch name, code, or id (case-insensitive, deduplicated)', () => {
    expect(resolveProcedureBranches('andheri west; BND; b-1', BRANCHES)).toEqual({
      mode: 'selected_branches',
      branchIds: ['b-1', 'b-2'],
      unknownTokens: [],
    });
    expect(resolveProcedureBranches('Andheri West, Juhu', BRANCHES)).toEqual({
      mode: 'selected_branches',
      branchIds: ['b-1', 'b-3'],
      unknownTokens: [],
    });
  });

  it('reports unknown branch tokens', () => {
    expect(resolveProcedureBranches('Andheri West; UnknownBranch', BRANCHES)).toEqual({
      mode: 'selected_branches',
      branchIds: ['b-1'],
      unknownTokens: ['UnknownBranch'],
    });
  });
});
