import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ChevronDown, Plus, Check, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface MasterSearchItem {
  id?: string;
  name: string;
  category?: string;
  badge?: string;
  detail?: string;
  sessions?: number | null;
  value?: string;
  label?: string;
  [key: string]: any;
}

interface MasterSearchInputProps {
  value: string;
  placeholder?: string;
  items: MasterSearchItem[];
  onChange: (value: string) => void;
  onPick: (item: MasterSearchItem) => void;
  onAddNew?: (value: string) => void;
  addLabel?: string;
  emptyLabel?: string;
  loading?: boolean;
  className?: string;
  id?: string;
}

export const MasterSearchInput: React.FC<MasterSearchInputProps> = ({
  value,
  placeholder,
  items,
  onChange,
  onPick,
  onAddNew,
  addLabel,
  emptyLabel,
  loading = false,
  className,
  id,
}) => {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const anchorRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLElement | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null);

  // Position the floating dropdown under the input, or above it when the popup has no room below.
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const el = anchorRef.current;
      const r = el?.getBoundingClientRect();
      if (!el || !r) return;
      const host = (el.closest('[role="dialog"]') as HTMLElement) || document.body;
      hostRef.current = host;
      const hr = host === document.body
        ? { top: 0, left: 0, bottom: window.innerHeight }
        : host.getBoundingClientRect();
      const bottomLimit = Math.min(hr.bottom, window.innerHeight) - 8;
      const topLimit = Math.max(hr.top, 0) + 8;
      const below = bottomLimit - (r.bottom + 4);
      const above = (r.top - 4) - topLimit;
      const openUp = below < 180 && above > below;
      const maxHeight = Math.max(120, Math.min(288, openUp ? above : below));
      const top = openUp ? r.top - 4 - maxHeight : r.bottom + 4;
      setPos({ top: top - hr.top, left: r.left - hr.left, width: Math.max(r.width, 320), maxHeight });
    };
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [open, value]);

  // Filter items based on typed text (instant single-letter search)
  const filteredList = useMemo(() => {
    const q = (value || '').trim().toLowerCase();
    if (!q) {
      return items.slice(0, 30);
    }
    const prefixMatches = items.filter((item) =>
      item.name.toLowerCase().startsWith(q)
    );
    const prefixIds = new Set(prefixMatches.map((m) => m.id || m.name));
    const containsMatches = items.filter(
      (item) =>
        !prefixIds.has(item.id || item.name) &&
        (item.name.toLowerCase().includes(q) ||
          (item.category || '').toLowerCase().includes(q) ||
          (item.detail || '').toLowerCase().includes(q))
    );
    return [...prefixMatches, ...containsMatches].slice(0, 30);
  }, [items, value]);

  const canAdd = Boolean(
    onAddNew &&
      value?.trim() &&
      !items.some((i) => i.name.toLowerCase() === value.trim().toLowerCase())
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setHighlightedIndex((prev) => Math.min(prev + 1, filteredList.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      if (open && highlightedIndex >= 0 && filteredList[highlightedIndex]) {
        e.preventDefault();
        onPick(filteredList[highlightedIndex]);
        setOpen(false);
      } else if (open && canAdd && onAddNew) {
        e.preventDefault();
        onAddNew(value.trim());
        setOpen(false);
      }
    } else if (e.key === 'Tab') {
      if (open && highlightedIndex >= 0 && filteredList[highlightedIndex]) {
        onPick(filteredList[highlightedIndex]);
        setOpen(false);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className={cn('relative', className)}>
      <div ref={anchorRef} className="relative flex items-center">
        <Input
          id={id}
          value={value}
          placeholder={placeholder}
          className="h-9 pr-7 text-sm"
          onChange={(e) => {
            onChange(e.target.value);
            setHighlightedIndex(-1);
            setOpen(true);
          }}
          onFocus={() => {
            setHighlightedIndex(-1);
            setOpen(true);
          }}
          onClick={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          onBlur={() => setTimeout(() => setOpen(false), 200)}
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label="Toggle options"
          className="absolute right-1 h-7 w-6 inline-flex items-center justify-center rounded text-muted-foreground hover:bg-muted"
          onMouseDown={(e) => {
            e.preventDefault();
            setOpen((prev) => !prev);
          }}
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
      </div>

      {open && pos && (filteredList.length > 0 || canAdd || loading || (value || '').trim().length >= 1) &&
        createPortal(
          <div
            style={{ position: 'fixed', top: pos.top, left: pos.left, width: pos.width, maxHeight: pos.maxHeight }}
            className="z-[250] overflow-auto rounded-md border border-border bg-popover shadow-lg pointer-events-auto divide-y divide-border/40"
          >
            {loading && filteredList.length === 0 && (
              <div className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin" /> Searching catalog…
              </div>
            )}

            {!loading && filteredList.length === 0 && !canAdd && (
              <div className="px-3 py-2.5 text-xs text-muted-foreground">
                {emptyLabel || 'No matching items in clinic catalog'}
              </div>
            )}

            {filteredList.map((item, idx) => {
              const isSelected = item.name.toLowerCase() === (value || '').trim().toLowerCase();
              const isHighlighted = idx === highlightedIndex;
              const badgeText = item.badge || item.category;

              return (
                <button
                  key={`${item.id || item.name}-${idx}`}
                  type="button"
                  className={cn(
                    'w-full px-3 py-2 text-left hover:bg-accent focus:bg-accent focus:outline-none transition-colors flex items-center justify-between gap-2',
                    isHighlighted && 'bg-accent/80',
                    isSelected && 'bg-primary/5'
                  )}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onPick(item);
                    setOpen(false);
                  }}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      {isSelected && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                      <span className="text-sm font-medium truncate text-foreground">
                        {item.name}
                      </span>
                    </div>
                    {item.detail ? (
                      <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                        {item.detail}
                      </p>
                    ) : item.sessions ? (
                      <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                        {item.sessions} sessions recommended
                      </p>
                    ) : null}
                  </div>

                  {badgeText && (
                    <Badge variant="outline" className="text-[10px] font-normal shrink-0">
                      {badgeText}
                    </Badge>
                  )}
                </button>
              );
            })}

            {canAdd && (
              <button
                type="button"
                className="w-full px-3 py-2 text-left text-sm text-primary hover:bg-accent focus:bg-accent focus:outline-none transition-colors flex items-center gap-1.5 font-medium border-t border-border/40"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onAddNew!(value.trim());
                  setOpen(false);
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                {addLabel || 'Add'} "{value.trim()}"
              </button>
            )}
          </div>,
          hostRef.current || document.body
        )}
    </div>
  );
};
