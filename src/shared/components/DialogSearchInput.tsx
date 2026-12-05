import { useId, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';

export interface DialogSearchItem { id: string; name: string; detail?: string }

/** Search results stay in the active dialog and outside its scrolling form. */
export function DialogSearchInput({ value, onChange, items, onPick, placeholder, loading = false, error = false }: {
  value: string; onChange: (value: string) => void; items: DialogSearchItem[];
  onPick: (item: DialogSearchItem) => void; placeholder: string; loading?: boolean; error?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const [container, setContainer] = useState<HTMLElement | undefined>();
  const anchor = useRef<HTMLDivElement>(null);
  const listId = useId();
  const show = () => {
    setContainer(anchor.current?.closest<HTMLElement>('[role="dialog"]') || undefined);
    setOpen(true);
  };
  const pick = (item: DialogSearchItem) => { onPick(item); setOpen(false); setHighlighted(-1); };
  return <Popover open={open && value.trim().length >= 2} onOpenChange={setOpen}>
    <PopoverAnchor asChild><div ref={anchor}>
      <Input role="combobox" aria-label={placeholder} placeholder={placeholder} value={value}
        aria-expanded={open && value.trim().length >= 2} aria-controls={listId} aria-autocomplete="list"
        aria-activedescendant={open && highlighted >= 0 ? `${listId}-${highlighted}` : undefined}
        onFocus={show} onClick={show}
        onChange={e => { onChange(e.target.value); setHighlighted(-1); show(); }}
        onKeyDown={e => {
          if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
          else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault(); show();
            const next = e.key === 'ArrowDown' ? Math.min(highlighted + 1, items.length - 1) : Math.max(highlighted - 1, 0);
            setHighlighted(items.length ? next : -1);
            requestAnimationFrame(() => document.getElementById(`${listId}-${next}`)?.scrollIntoView?.({ block: 'nearest' }));
          } else if ((e.key === 'Enter' || e.key === 'Tab') && open && items[highlighted]) {
            if (e.key === 'Enter') e.preventDefault();
            pick(items[highlighted]);
          } else if (e.key === 'Tab') setOpen(false);
        }} />
    </div></PopoverAnchor>
    <PopoverContent container={container} align="start" collisionPadding={8}
      className="z-[250] w-[var(--radix-popover-trigger-width)] min-w-56 max-w-[calc(100vw-1rem)] max-h-[min(16rem,var(--radix-popover-content-available-height))] overflow-auto p-1"
      onOpenAutoFocus={e => e.preventDefault()} onCloseAutoFocus={e => e.preventDefault()}
      onInteractOutside={e => { if (e.target instanceof Node && anchor.current?.contains(e.target)) e.preventDefault(); }}>
      <div id={listId} role="listbox" aria-label={placeholder}>
        {error ? <p role="alert" className="px-2 py-2 text-sm text-destructive">Could not load options. Please try again.</p>
          : loading ? <p role="status" className="px-2 py-2 text-sm text-muted-foreground">Searching…</p>
          : items.length === 0 ? <p className="px-2 py-2 text-sm text-muted-foreground">No matches found</p>
          : items.map((item, index) => <Button key={item.id} id={`${listId}-${index}`} role="option"
            aria-selected={highlighted === index} type="button" variant="ghost" tabIndex={-1}
            className={`h-auto w-full justify-start whitespace-normal px-2 py-2 text-left ${highlighted === index ? 'bg-accent' : ''}`}
            onMouseDown={e => e.preventDefault()} onClick={() => pick(item)}>
            <span className="min-w-0 break-words">{item.name}{item.detail && <span className="ml-2 text-muted-foreground">{item.detail}</span>}</span>
          </Button>)}
      </div>
    </PopoverContent>
  </Popover>;
}