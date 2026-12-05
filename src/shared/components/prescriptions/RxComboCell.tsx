import React, { useId, useMemo, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { ChevronDown, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Opt { value: string; label?: string }

/** Text box with a real visible dropdown: pick from the clinic list or type a custom value. */
export function RxComboCell({ value, options, onChange, placeholder, onKeyDown, id, className, onAddNew, addLabel }: {
  value: string; options: Opt[]; onChange: (v: string, opt?: Opt) => void; placeholder?: string;
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>; id?: string; className?: string;
  /** Shown when the typed text isn't in the list — e.g. save it to the clinic masters. */
  onAddNew?: (v: string) => void; addLabel?: string;
}) {
  const typed = (value || '').trim();
  const q = typed.toLowerCase();
  const [showAllOptions, setShowAllOptions] = useState(false);

  const shown = useMemo(() => {
    if (showAllOptions || !q) return options;
    const starts = options.filter((o) => o.value.toLowerCase().startsWith(q));
    const startsSet = new Set(starts.map((o) => o.value));
    const contains = options.filter((o) => !startsSet.has(o.value) && (
      o.value.toLowerCase().includes(q) || (o.label && o.label.toLowerCase().includes(q))
    ));
    return [...starts, ...contains];
  }, [options, q, showAllOptions]);

  const canAdd = !!onAddNew && !!typed && !options.some((o) => o.value.toLowerCase() === q);
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const [container, setContainer] = useState<HTMLElement | undefined>();
  const anchorRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const openList = (forceAll = false) => {
    setContainer(anchorRef.current?.closest<HTMLElement>('[role="dialog"]') || undefined);
    if (forceAll) {
      setShowAllOptions(true);
      const selIdx = options.findIndex((o) => o.value.trim().toLowerCase() === q);
      setHighlighted(selIdx >= 0 ? selIdx : -1);
      if (selIdx >= 0) {
        requestAnimationFrame(() => document.getElementById(`${listId}-${selIdx}`)?.scrollIntoView?.({ block: 'nearest' }));
      }
    } else {
      setHighlighted(-1);
    }
    setOpen(true);
  };

  const pick = (index: number) => {
    const opt = shown[index];
    if (opt) onChange(opt.value, opt);
    else if (index === shown.length && canAdd) onAddNew?.(typed);
    setOpen(false);
    setShowAllOptions(false);
  };

  const handleKeyDown: React.KeyboardEventHandler<HTMLInputElement> = (event) => {
    const count = shown.length + (canAdd ? 1 : 0);
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && !event.shiftKey) {
      event.preventDefault();
      if (!open) {
        openList(true);
        return;
      }
      const next = event.key === 'ArrowDown'
        ? Math.min(highlighted + 1, count - 1)
        : Math.max(highlighted - 1, 0);
      setHighlighted(count ? next : -1);
      requestAnimationFrame(() => document.getElementById(`${listId}-${next}`)?.scrollIntoView?.({ block: 'nearest' }));
      return;
    }
    if (open && (event.key === 'Enter' || event.key === 'Tab') && highlighted >= 0) {
      if (event.key === 'Enter') event.preventDefault();
      pick(highlighted);
      return;
    }
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      setShowAllOptions(false);
      return;
    }
    if (event.key === 'Tab') {
      setOpen(false);
      setShowAllOptions(false);
    }
    onKeyDown?.(event);
  };

  return (
    <Popover open={open} onOpenChange={(next) => {
      setOpen(next);
      if (!next) setShowAllOptions(false);
    }}>
      <PopoverAnchor asChild><div ref={anchorRef} className={cn('relative flex items-center', className)}>
        <Input
          ref={inputRef}
          id={id}
          role="combobox"
          aria-label={placeholder}
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={open && highlighted >= 0 ? `${listId}-${highlighted}` : undefined}
          value={value}
          placeholder={placeholder}
          onKeyDown={handleKeyDown}
          className="h-9 pr-7 text-sm"
          onFocus={() => { if (!open) openList(true); }}
          onClick={() => { if (!open) openList(true); }}
          onChange={(e) => {
            const next = e.target.value;
            setShowAllOptions(false);
            onChange(next, options.find((o) => o.value.toLowerCase() === next.toLowerCase()));
            openList(false);
          }}
        />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            tabIndex={-1}
            aria-label="Show options"
            className="absolute right-1 h-7 w-6 inline-flex items-center justify-center rounded text-muted-foreground hover:bg-muted"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (open && showAllOptions) {
                setOpen(false);
                setShowAllOptions(false);
              } else {
                inputRef.current?.focus();
                openList(true);
              }
            }}
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </Button>
      </div></PopoverAnchor>
      <PopoverContent
        container={container}
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
        onInteractOutside={(e) => {
          if (e.target instanceof Node && anchorRef.current?.contains(e.target)) e.preventDefault();
        }}
        id={listId} role="listbox" aria-label={placeholder || 'Options'}
        align="start" collisionPadding={8}
        className="z-[250] min-w-[max(14rem,var(--radix-popover-trigger-width))] max-w-[calc(100vw-1rem)] p-1 max-h-[min(18rem,var(--radix-popover-content-available-height))] overflow-auto pointer-events-auto">
        {shown.length === 0 && !canAdd && <p className="px-2 py-1.5 text-xs text-muted-foreground">No options found</p>}
        {shown.map((o, index) => {
          const isSelected = value.trim().toLowerCase() === o.value.trim().toLowerCase();
          return (
            <Button
              key={o.value}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={isSelected}
              variant="ghost"
              tabIndex={-1}
              type="button"
              className={cn('h-auto w-full justify-start whitespace-normal flex items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent', highlighted === index && 'bg-accent')}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(index)}
            >
              <Check className={cn('h-3.5 w-3.5', isSelected ? 'opacity-100 text-primary' : 'opacity-0')} />
              <span className="flex-1">{o.value}</span>
              {o.label && o.label !== o.value && <span className="text-[11px] text-muted-foreground">{o.label}</span>}
            </Button>
          );
        })}
        {canAdd && (
          <Button
            id={`${listId}-${shown.length}`}
            role="option"
            aria-selected={false}
            variant="ghost"
            tabIndex={-1}
            type="button"
            className={cn('h-auto w-full justify-start whitespace-normal rounded px-2 py-1.5 text-left text-sm text-primary hover:bg-accent border-t mt-1', highlighted === shown.length && 'bg-accent')}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(shown.length)}
          >
            + {addLabel || 'Add'} "{typed}"
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}
