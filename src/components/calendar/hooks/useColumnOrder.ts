import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Resource, ViewMode } from '../types';

const STORAGE_KEY = 'calendar.columnOrder.v2';
const LEGACY_KEY = 'calendar.columnOrder';
const NONE = '__none__';

type ViewMap = Partial<Record<ViewMode, string[]>>;
type BranchMap = Record<string, ViewMap>;
type StoredOrder = Record<string, BranchMap>;

interface ScopeOptions {
  clinicId?: string | null;
  branchId?: string | null;
}

function migrateLegacy(): StoredOrder {
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return {};
    const v = JSON.parse(raw) as ViewMap | null;
    localStorage.removeItem(LEGACY_KEY);
    if (!v || typeof v !== 'object') return {};
    return { [NONE]: { [NONE]: v } };
  } catch {
    return {};
  }
}

function readStored(): StoredOrder {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const migrated = migrateLegacy();
      if (Object.keys(migrated).length) {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated)); } catch { /* noop */ }
      }
      return migrated;
    }
    const v = JSON.parse(raw);
    return v && typeof v === 'object' ? (v as StoredOrder) : {};
  } catch {
    return {};
  }
}

function writeStored(next: StoredOrder) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* noop */ }
}

function keyOf(id?: string | null): string {
  return id && id.length > 0 ? id : NONE;
}

/**
 * Per-user (localStorage) column order, scoped by clinic + branch + viewMode.
 * Returns sortedResources, reorder(srcId,destId), and reset().
 */
export function useColumnOrder(
  viewMode: ViewMode,
  resources: Resource[],
  scope: ScopeOptions = {}
) {
  const clinicKey = keyOf(scope.clinicId);
  const branchKey = keyOf(scope.branchId);

  const [order, setOrder] = useState<string[]>(
    () => readStored()[clinicKey]?.[branchKey]?.[viewMode] ?? []
  );

  // Re-read when scope (clinic/branch/viewMode) changes
  useEffect(() => {
    setOrder(readStored()[clinicKey]?.[branchKey]?.[viewMode] ?? []);
  }, [clinicKey, branchKey, viewMode]);

  // Persist
  useEffect(() => {
    const all = readStored();
    const branchMap: BranchMap = all[clinicKey] ?? {};
    const viewMap: ViewMap = branchMap[branchKey] ?? {};

    if (order.length === 0) {
      delete viewMap[viewMode];
    } else {
      viewMap[viewMode] = order;
    }

    if (Object.keys(viewMap).length === 0) {
      delete branchMap[branchKey];
    } else {
      branchMap[branchKey] = viewMap;
    }

    if (Object.keys(branchMap).length === 0) {
      delete all[clinicKey];
    } else {
      all[clinicKey] = branchMap;
    }

    writeStored(all);
  }, [order, viewMode, clinicKey, branchKey]);

  const sortedResources = useMemo(() => {
    if (!order.length) return resources;
    const map = new Map(resources.map(r => [r.id, r]));
    const out: Resource[] = [];
    order.forEach(id => {
      const r = map.get(id);
      if (r) { out.push(r); map.delete(id); }
    });
    // Append any new resources at the end
    map.forEach(r => out.push(r));
    return out;
  }, [resources, order]);

  const reorder = useCallback((sourceId: string, targetId: string, position: 'before' | 'after' = 'before') => {
    if (sourceId === targetId) return;
    const ids = sortedResources.map(r => r.id);
    const from = ids.indexOf(sourceId);
    let to = ids.indexOf(targetId);
    if (from < 0 || to < 0) return;
    if (position === 'after') to += 1;
    // Remove source first, then adjust target index if needed
    const [moved] = ids.splice(from, 1);
    if (from < to) to -= 1;
    ids.splice(to, 0, moved);
    setOrder(ids);
  }, [sortedResources]);

  const reset = useCallback(() => setOrder([]), []);

  const isCustomized = order.length > 0;

  return { sortedResources, reorder, reset, isCustomized };
}
