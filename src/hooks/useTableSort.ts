import { useState, useMemo, useCallback } from 'react';

export type SortDirection = 'asc' | 'desc';

export interface SortState {
  column: string | null;
  direction: SortDirection;
}

export function useTableSort<T>(data: T[], defaultColumn?: string, defaultDirection: SortDirection = 'asc') {
  const [sortState, setSortState] = useState<SortState>({
    column: defaultColumn || null,
    direction: defaultDirection,
  });

  const handleSort = useCallback((column: string) => {
    setSortState(prev => {
      if (prev.column === column) {
        if (prev.direction === 'asc') return { column, direction: 'desc' as SortDirection };
        // Reset sort on third click
        return { column: null, direction: 'asc' as SortDirection };
      }
      return { column, direction: 'asc' as SortDirection };
    });
  }, []);

  const sortedData = useMemo(() => {
    if (!sortState.column) return data;

    const col = sortState.column;
    const dir = sortState.direction === 'asc' ? 1 : -1;

    return [...data].sort((a, b) => {
      const aVal = (a as any)[col];
      const bVal = (b as any)[col];

      // Nulls last
      if (aVal == null && bVal == null) return 0;
      if (aVal == null) return 1;
      if (bVal == null) return -1;

      // Booleans
      if (typeof aVal === 'boolean') return (aVal === bVal ? 0 : aVal ? -1 : 1) * dir;

      // Numbers
      if (typeof aVal === 'number' && typeof bVal === 'number') return (aVal - bVal) * dir;

      // Dates
      const aDate = Date.parse(String(aVal));
      const bDate = Date.parse(String(bVal));
      if (!isNaN(aDate) && !isNaN(bDate) && String(aVal).length > 8) return (aDate - bDate) * dir;

      // Strings
      return String(aVal).localeCompare(String(bVal), undefined, { numeric: true, sensitivity: 'base' }) * dir;
    });
  }, [data, sortState.column, sortState.direction]);

  return {
    sortedData,
    sortColumn: sortState.column,
    sortDirection: sortState.direction,
    handleSort,
  };
}
