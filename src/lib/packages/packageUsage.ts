export interface PackageIncludedProcedure {
  id?: string;
  procedure_id?: string | null;
  sessions?: number | null;
  procedure_name?: string | null;
  clinic_procedures?: {
    id?: string | null;
    name?: string | null;
  } | null;
}

export interface PackageUsageRecord {
  procedure_id?: string | null;
  procedure_name?: string | null;
}

/**
 * Counts consumed sessions per procedure_id.
 * Legacy/unscoped rows with procedure_id = null are matched by procedure_name,
 * or attributed to the sole included procedure when a package only has one.
 */
export function computeProcedureUsageCounts(
  items: PackageIncludedProcedure[],
  usageRows: PackageUsageRecord[],
): Map<string, number> {
  const counts = new Map<string, number>();
  const nameToId = new Map<string, string>();

  items.forEach((it) => {
    const id = it.procedure_id || undefined;
    const name = (it.clinic_procedures?.name || it.procedure_name || '').trim().toLowerCase();
    if (id && name) nameToId.set(name, id);
  });

  const singleProcId = items.length === 1 ? (items[0].procedure_id || undefined) : undefined;

  usageRows.forEach((row) => {
    let targetId = row.procedure_id || undefined;
    if (!targetId && row.procedure_name) {
      targetId = nameToId.get(row.procedure_name.trim().toLowerCase());
    }
    if (!targetId && singleProcId) {
      targetId = singleProcId;
    }
    if (targetId) {
      counts.set(targetId, (counts.get(targetId) || 0) + 1);
    }
  });

  return counts;
}

export type FastRedeemResolution =
  | { kind: 'unscoped' }
  | { kind: 'exhausted' }
  | { kind: 'choose' }
  | { kind: 'single'; procedureId: string; procedureName: string };

/**
 * Resolves which included procedure Fast Redeem should record so per-service counters stay accurate.
 */
export function resolveFastRedeemProcedure(
  includedProcedures: PackageIncludedProcedure[],
  usageRows: PackageUsageRecord[],
): FastRedeemResolution {
  if (!includedProcedures || includedProcedures.length === 0) {
    return { kind: 'unscoped' };
  }

  const usedCounts = computeProcedureUsageCounts(includedProcedures, usageRows);
  const remaining = includedProcedures.filter((it) => {
    const id = it.procedure_id || '';
    const cap = Number(it.sessions) || 1;
    return id && (usedCounts.get(id) || 0) < cap;
  });

  if (remaining.length === 0) return { kind: 'exhausted' };
  if (remaining.length === 1) {
    const only = remaining[0];
    return {
      kind: 'single',
      procedureId: only.procedure_id!,
      procedureName: (only.clinic_procedures?.name || only.procedure_name || 'Package Procedure').trim(),
    };
  }
  return { kind: 'choose' };
}
