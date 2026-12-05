/** Only remaining sold-package procedures are redeemable, even if inactive in masters. */
export function selectPackageProcedures<T extends { id: string }>(catalog: T[], remainingIds: string[], snapshots: T[] = []): T[] {
  const remaining = new Set(remainingIds);
  const byId = new Map<string, T>();
  for (const procedure of [...catalog, ...snapshots]) {
    if (remaining.has(procedure.id) && !byId.has(procedure.id)) byId.set(procedure.id, procedure);
  }
  return [...byId.values()];
}