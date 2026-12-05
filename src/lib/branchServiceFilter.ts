import { supabase } from '@/integrations/supabase/client';

/**
 * Removes services that are restricted to other branches.
 * No branch (or "all") → everything is shown (staff can browse the full catalogue).
 */
export async function filterProceduresForBranch<T extends { id: string }>(procs: T[], branchId?: string | null): Promise<T[]> {
  if (!branchId || branchId === 'all' || procs.length === 0) return procs;
  const ids = procs.map((p) => p.id);
  const [{ data: modes }, { data: maps }] = await Promise.all([
    supabase.from('clinic_procedures').select('id, branch_availability_mode').in('id', ids),
    (supabase as any).from('clinic_procedure_branches').select('procedure_id').eq('branch_id', branchId).eq('is_active', true).in('procedure_id', ids),
  ]);
  const restricted = new Set((modes || []).filter((m: any) => m.branch_availability_mode === 'selected_branches').map((m: any) => m.id));
  const allowed = new Set((maps || []).map((m: any) => m.procedure_id));
  return procs.filter((p) => !restricted.has(p.id) || allowed.has(p.id));
}

/** Branches a service is limited to (empty = offered everywhere). Used to auto-switch the branch. */
export async function getExclusiveBranches(procedureId: string): Promise<string[]> {
  const { data: p } = await supabase.from('clinic_procedures').select('branch_availability_mode').eq('id', procedureId).maybeSingle();
  if ((p as any)?.branch_availability_mode !== 'selected_branches') return [];
  const { data } = await (supabase as any).from('clinic_procedure_branches').select('branch_id').eq('procedure_id', procedureId).eq('is_active', true);
  return (data || []).map((r: any) => r.branch_id);
}

/**
 * KAN-168: decide which branch a booking should use after a service is picked.
 * Returns null when no switch is needed.
 */
export function pickBranchForService(allowed: string[], current?: string | null): string | null {
  if (!allowed.length) return null; // offered everywhere
  if (current && current !== 'all' && allowed.includes(current)) return null; // current branch is fine
  return allowed[0];
}

/** Branch price override if set, else null. */
export async function getBranchPrice(procedureId: string, branchId?: string | null): Promise<number | null> {
  if (!branchId || branchId === 'all') return null;
  const { data } = await supabase.from('branch_price_overrides').select('override_price').eq('procedure_id', procedureId).eq('branch_id', branchId).eq('is_active', true).maybeSingle();
  return data ? Number((data as any).override_price) : null;
}
