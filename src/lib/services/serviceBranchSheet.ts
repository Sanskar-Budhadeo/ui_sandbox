/** Parses the service→branch mapping sheet. One row per service+branch; blank Branch ID or "ALL" = all branches. */
export type MappingRow = { 'Service ID'?: any; 'Service Name'?: any; 'Branch ID'?: any; 'Branch Name'?: any };
export type ServicePlan = { procedureId: string; mode: 'all_branches' | 'selected_branches'; branchIds: string[] };

export function planServiceBranchMapping(rows: MappingRow[], serviceIds: Set<string>, branchIds: Set<string>) {
  const errors: string[] = [];
  const map = new Map<string, { all: boolean; ids: Set<string> }>();
  rows.forEach((r, i) => {
    const line = i + 2;
    const sid = String(r['Service ID'] ?? '').trim();
    const bid = String(r['Branch ID'] ?? '').trim();
    if (!sid) { errors.push(`Row ${line}: Service ID missing`); return; }
    if (!serviceIds.has(sid)) { errors.push(`Row ${line}: Service ID not found in this clinic`); return; }
    const e = map.get(sid) || { all: false, ids: new Set<string>() };
    if (!bid || bid.toUpperCase() === 'ALL') e.all = true;
    else if (!branchIds.has(bid)) { errors.push(`Row ${line}: Branch ID not found in this clinic`); return; }
    else e.ids.add(bid);
    map.set(sid, e);
  });
  const plans: ServicePlan[] = [...map].map(([procedureId, e]) =>
    e.all || e.ids.size === 0 ? { procedureId, mode: 'all_branches', branchIds: [] } : { procedureId, mode: 'selected_branches', branchIds: [...e.ids] });
  return { plans, errors };
}
