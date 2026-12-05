export interface ClinicBranchRef {
  id: string;
  branch_name: string;
  branch_code?: string | null;
}

export interface BranchResolutionResult {
  mode: 'all_branches' | 'selected_branches';
  branchIds: string[];
  unknownTokens: string[];
}

export const BRANCH_TEMPLATE_COLUMN = {
  templateColumn: 'Branches',
  required: false,
  description: '"ALL" (or blank) for all branches, or semicolon-separated branch names/codes (e.g. Andheri; Bandra)',
} as const;

/**
 * Resolves a spreadsheet `Branches` cell into `branch_availability_mode` and matched branch IDs.
 * Blank or "ALL" / "All branches" maps to `all_branches`.
 */
export function resolveProcedureBranches(
  rawBranches: unknown,
  branches: ClinicBranchRef[],
): BranchResolutionResult {
  const raw = String(rawBranches ?? '').trim();
  if (!raw || raw.toUpperCase() === 'ALL' || raw.toLowerCase() === 'all branches') {
    return { mode: 'all_branches', branchIds: [], unknownTokens: [] };
  }

  const tokens = raw
    .split(/[;,]/)
    .map((t) => t.trim())
    .filter(Boolean);

  if (tokens.length === 0 || tokens.some((t) => t.toUpperCase() === 'ALL' || t.toLowerCase() === 'all branches')) {
    return { mode: 'all_branches', branchIds: [], unknownTokens: [] };
  }

  const matchedIds: string[] = [];
  const seen = new Set<string>();
  const unknownTokens: string[] = [];

  for (const token of tokens) {
    const lower = token.toLowerCase();
    const match = branches.find(
      (b) =>
        b.id.toLowerCase() === lower ||
        (b.branch_code && b.branch_code.trim().toLowerCase() === lower) ||
        b.branch_name.trim().toLowerCase() === lower,
    );
    if (!match) {
      unknownTokens.push(token);
      continue;
    }
    if (!seen.has(match.id)) {
      seen.add(match.id);
      matchedIds.push(match.id);
    }
  }

  return {
    mode: matchedIds.length > 0 ? 'selected_branches' : 'all_branches',
    branchIds: matchedIds,
    unknownTokens,
  };
}

/**
 * Persists `clinic_procedure_branches` rows when a procedure is restricted to selected branches.
 */
export async function applyProcedureBranchAvailability(
  supabaseClient: any,
  clinicId: string,
  procedureId: string,
  mode: 'all_branches' | 'selected_branches',
  branchIds: string[],
): Promise<void> {
  if (mode !== 'selected_branches' || branchIds.length === 0) return;
  const rows = branchIds.map((branchId) => ({
    clinic_id: clinicId,
    procedure_id: procedureId,
    branch_id: branchId,
    is_active: true,
  }));
  const { error } = await supabaseClient
    .from('clinic_procedure_branches')
    .upsert(rows, { onConflict: 'procedure_id,branch_id' });
  if (error) throw error;
}
