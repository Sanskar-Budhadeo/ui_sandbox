import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Star, Package, Loader2, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { MedicationSuggestion } from '@/doctor/hooks/useMedicationSuggestions';

interface Props {
  value: string;
  strength?: string;
  placeholder?: string;
  suggestions: {
    favorites: MedicationSuggestion[];
    saved?: MedicationSuggestion[];
    results: MedicationSuggestion[];
    loading: boolean;
    search: (q: string) => void;
    toggleFavorite: (m: MedicationSuggestion) => Promise<void>;
    isFavorite: (name: string, strength?: string | null) => MedicationSuggestion | undefined;
    bumpUsage: (id?: string) => Promise<void>;
    resolveShortcut: (code: string) => MedicationSuggestion | undefined;
  };
  onChange: (value: string) => void;
  onPick: (suggestion: MedicationSuggestion) => void;
  /** Opens the add-to-masters popup with the typed name. */
  onAddNew?: (name: string) => void;
}

const sourceLabel: Record<string, string> = {
  favorite: 'Favourite',
  inventory: 'In clinic',
  brand: 'Brand',
  generic: 'Generic',
  master: 'Clinic master',
};

export const MedicineNameInput: React.FC<Props> = ({
  value,
  strength,
  placeholder,
  suggestions,
  onChange,
  onPick,
  onAddNew,
}) => {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLElement | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);
  // The list floats above everything (portal), so tables / scroll boxes can't clip it.
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const el = anchorRef.current;
      const r = el?.getBoundingClientRect();
      if (!el || !r) return;
      // Inside a popup window, attach to it (clicks stay "inside" and its transform is accounted for).
      const host = (el.closest('[role="dialog"]') as HTMLElement) || document.body;
      hostRef.current = host;
      const h = host === document.body ? { top: 0, left: 0 } : host.getBoundingClientRect();
      setPos({ top: r.bottom + 4 - h.top, left: r.left - h.left, width: Math.max(r.width, 320) });
    };
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => { window.removeEventListener('scroll', place, true); window.removeEventListener('resize', place); };
  }, [open, value]);
  const { favorites, saved = [], results, loading, search, toggleFavorite, isFavorite, bumpUsage, resolveShortcut } = suggestions;

  const list = useMemo(() => {
    const q = (value || '').trim().toLowerCase();
    const favMatches = q
      ? favorites.filter(
          (f) =>
            f.brand_name.toLowerCase().includes(q) ||
            (f.generic_name || '').toLowerCase().includes(q) ||
            (f.shortcut_code || '').toLowerCase() === q
        )
      : favorites.slice(0, 8);
    const key = (m: MedicationSuggestion) => `${(m.brand_name || '').toLowerCase()}|${m.strength || ''}`;
    const seen = new Set(favMatches.map(key));
    const savedMatches = (q
      ? saved.filter((f) => f.brand_name.toLowerCase().includes(q) || (f.generic_name || '').toLowerCase().includes(q))
      : []).filter((f) => !seen.has(key(f)))
      .sort((a, b) => a.brand_name.localeCompare(b.brand_name));
    savedMatches.forEach((f) => seen.add(key(f)));
    const rest = results.filter((r) => !seen.has(key(r)));
    return [...favMatches, ...savedMatches, ...rest];
  }, [favorites, saved, results, value]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab' || e.key === 'Enter') {
      const match = resolveShortcut(value);
      if (match) {
        e.preventDefault();
        onPick(match);
        void bumpUsage(match.favoriteId);
        setOpen(false);
      }
    }
  };

  const favorited = isFavorite(value, strength);

  return (
    <div className="relative">
      <div ref={anchorRef} className="flex items-center gap-1">
        <Input
          value={value}
          placeholder={placeholder || 'Start typing brand, generic, or shortcut code…'}
          onChange={(e) => {
            onChange(e.target.value);
            search(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
        />
        {value?.trim() ? (
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="shrink-0"
            title={favorited ? 'Remove from favourites' : 'Save as favourite brand'}
            onClick={() =>
              void toggleFavorite({
                source: 'favorite',
                ref_id: null,
                brand_name: value.trim(),
                strength: strength || null,
              })
            }
          >
            <Star
              className={cn('h-4 w-4', favorited ? 'fill-primary text-primary' : 'text-muted-foreground')}
            />
          </Button>
        ) : null}
      </div>

      {open && pos && (list.length > 0 || loading || (value || '').trim().length >= 1) && createPortal(
        <div style={{ position: 'fixed', top: pos.top, left: pos.left, width: pos.width }}
          className="z-[200] max-h-72 overflow-auto rounded-md border border-border bg-popover shadow-lg pointer-events-auto">
          {loading && list.length === 0 && (
            <div className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" /> Searching…
            </div>
          )}
          {!loading && list.length === 0 && (value || '').trim().length >= 1 && (
            <div className="px-3 py-2.5 space-y-1">
              <p className="text-xs font-medium text-foreground">No matching medicines in clinic masters</p>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                You can type any custom brand name, or add it as a new medicine below.
              </p>
            </div>
          )}

          {list.map((s, i) => (
            <button
              key={`${s.source}-${s.ref_id || s.brand_name}-${i}`}
              type="button"
              className="w-full px-3 py-2 text-left hover:bg-accent focus:bg-accent focus:outline-none"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onPick(s);
                void bumpUsage(s.favoriteId);
                setOpen(false);
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium truncate">
                  {s.brand_name}
                  {s.strength ? <span className="text-muted-foreground"> · {s.strength}</span> : null}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {s.shortcut_code && (
                    <Badge variant="secondary" className="text-[10px] font-mono">
                      {s.shortcut_code}
                    </Badge>
                  )}
                  {(() => {
                    const fav = s.source === 'favorite' || !!isFavorite(s.brand_name, s.strength);
                    return (
                      <span
                        role="button"
                        tabIndex={-1}
                        title={fav ? 'Unfavourite' : 'Mark as favourite'}
                        className="p-1 rounded hover:bg-muted"
                        onClick={(e) => { e.stopPropagation(); void toggleFavorite(s); }}
                      >
                        <Star className={cn('h-3.5 w-3.5', fav ? 'fill-primary text-primary' : 'text-muted-foreground')} />
                      </span>
                    );
                  })()}
                  <Badge variant="outline" className="text-[10px]">
                    {sourceLabel[s.source] || s.source}
                  </Badge>
                </div>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground truncate">
                {s.generic_name ? <span className="truncate">{s.generic_name}</span> : null}
                {s.dosage_form ? <span>· {s.dosage_form}</span> : null}
                {typeof s.current_stock === 'number' && (
                  <span className="flex items-center gap-1">
                    <Package className="h-3 w-3" />
                    {s.current_stock > 0 ? `${s.current_stock} in stock` : 'Out of stock'}
                  </span>
                )}
              </div>
            </button>
          ))}
          {onAddNew && (value || '').trim() && !list.some((s) => s.brand_name.trim().toLowerCase() === value.trim().toLowerCase()) && (
            <button type="button" className="sticky bottom-0 flex w-full items-center gap-2 border-t border-border bg-popover px-3 py-2 text-left text-sm font-medium text-primary hover:bg-accent"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => { setOpen(false); onAddNew(value.trim()); }}>
              <Plus className="h-4 w-4" /> Add "{value.trim()}" as new medicine
            </button>
          )}
        </div>,
        hostRef.current || document.body,
      )}
    </div>
  );
};
