import React, { useMemo, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTablePagination } from '@/hooks/useTablePagination';

export interface FilterOption { value: string; label: string; }

interface UseOpts<T> {
  getSearchText: (item: T) => string;
  getStatus?: (item: T) => string | null | undefined;
  pageSize?: number;
}

/** Shared client-side search + status filter + pagination for patient hub tabs. */
export function useTabListControls<T>(items: T[] | undefined, opts: UseOpts<T>) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (items || []).filter((it) => {
      if (status !== 'all' && opts.getStatus && (opts.getStatus(it) || '') !== status) return false;
      if (q && !opts.getSearchText(it).toLowerCase().includes(q)) return false;
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, search, status]);
  const pg = useTablePagination(filtered, opts.pageSize ?? 10);
  return { search, setSearch, status, setStatus, filtered, ...pg };
}

interface BarProps {
  search: string;
  onSearch: (v: string) => void;
  placeholder?: string;
  status?: string;
  onStatus?: (v: string) => void;
  statusOptions?: FilterOption[];
  counts?: Record<string, number>;
}

export const TabFilterBar: React.FC<BarProps> = ({ search, onSearch, placeholder = 'Search…', status, onStatus, statusOptions, counts }) => (
  <div className="flex flex-wrap items-center gap-2">
    <div className="relative w-full sm:w-64">
      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      <Input value={search} onChange={(e) => onSearch(e.target.value)} placeholder={placeholder} className="h-9 pl-8 pr-8" />
      {search && (
        <button type="button" aria-label="Clear search" onClick={() => onSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
    {statusOptions && onStatus && (
      <div className="flex flex-wrap gap-1">
        {[{ value: 'all', label: 'All' }, ...statusOptions].map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => onStatus(o.value)}
            className={`rounded-full px-3 py-1 text-xs border transition-colors ${status === o.value ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:text-foreground hover:bg-muted'}`}
          >
            {o.label}{counts?.[o.value] != null ? ` (${counts[o.value]})` : ''}
          </button>
        ))}
      </div>
    )}
  </div>
);

interface PagerProps { currentPage: number; pageSize: number; totalItems: number; onPageChange: (p: number) => void; }

/** Auto-hides when everything fits on one page. */
export const TabPager: React.FC<PagerProps> = ({ currentPage, pageSize, totalItems, onPageChange }) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems <= pageSize) return null;
  const start = (currentPage - 1) * pageSize + 1;
  const end = Math.min(currentPage * pageSize, totalItems);
  return (
    <div className="flex items-center justify-between pt-2 text-sm text-muted-foreground">
      <span>Showing {start}–{end} of {totalItems}</span>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" disabled={currentPage <= 1} onClick={() => onPageChange(currentPage - 1)}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span>Page {currentPage} / {totalPages}</span>
        <Button variant="outline" size="sm" disabled={currentPage >= totalPages} onClick={() => onPageChange(currentPage + 1)}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
};

export function countBy<T>(items: T[] | undefined, get: (i: T) => string | null | undefined) {
  const c: Record<string, number> = { all: items?.length || 0 };
  (items || []).forEach((i) => { const k = get(i) || ''; c[k] = (c[k] || 0) + 1; });
  return c;
}
