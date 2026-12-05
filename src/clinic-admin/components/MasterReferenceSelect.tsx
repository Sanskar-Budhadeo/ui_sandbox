/**
 * Searchable dropdown for a checklist field that points at another master.
 * When the source master is empty it refuses to accept a value and offers to
 * open that master's setup dialog first, so no orphan rows can be created.
 */
import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronsUpDown, Loader2, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import {
  MASTER_REFERENCE_SOURCES,
  type ReferenceOption,
} from '../lib/masterReferenceSources';

interface MasterReferenceSelectProps {
  reference: string;
  clinicId: string | null;
  value: string;
  onChange: (value: string) => void;
  allowBlank?: boolean;
  blankLabel?: string;
  /** Called when the officer chooses to set up the missing dependency first. */
  onOpenDependency?: (itemId: string) => void;
  /** Reports whether the source has options, so the form can block saving. */
  onAvailabilityChange?: (available: boolean) => void;
}

export function MasterReferenceSelect({
  reference,
  clinicId,
  value,
  onChange,
  allowBlank,
  blankLabel = 'Not applicable',
  onOpenDependency,
  onAvailabilityChange,
}: MasterReferenceSelectProps) {
  const source = MASTER_REFERENCE_SOURCES[reference];
  const [options, setOptions] = useState<ReferenceOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!source) {
      setLoading(false);
      return;
    }
    setLoading(true);
    source
      .load(clinicId)
      .then((rows) => {
        if (cancelled) return;
        setOptions(rows);
        onAvailabilityChange?.(rows.length > 0 || !!allowBlank);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reference, clinicId]);

  const selectedLabel = useMemo(
    () => options.find((o) => o.value === value)?.label ?? value,
    [options, value]
  );

  if (!source) return null;

  if (loading) {
    return (
      <div className="flex h-10 items-center gap-2 rounded-md border border-border px-3 text-sm text-muted-foreground">
        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading {source.label.toLowerCase()}…
      </div>
    );
  }

  if (!options.length) {
    return (
      <div className="rounded-md border border-dashed border-border bg-muted/40 p-3">
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
          No {source.label.toLowerCase()} yet for this clinic. Add {source.label.toLowerCase()}{' '}
          first.
        </p>
        {source.dependsOnItemId && onOpenDependency ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="mt-2"
            onClick={() => onOpenDependency(source.dependsOnItemId!)}
          >
            Set up {source.label}
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          className="h-10 w-full justify-between font-normal"
        >
          <span className={cn('truncate', !value && 'text-muted-foreground')}>
            {value ? selectedLabel : `Select ${source.label.toLowerCase()}`}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command>
          <CommandInput placeholder={`Search ${source.label.toLowerCase()}…`} />
          <CommandList>
            <CommandEmpty>No match.</CommandEmpty>
            <CommandGroup>
              {allowBlank ? (
                <CommandItem
                  value={blankLabel}
                  onSelect={() => {
                    onChange('');
                    setOpen(false);
                  }}
                >
                  <Check className={cn('mr-2 h-4 w-4', value ? 'opacity-0' : 'opacity-100')} />
                  {blankLabel}
                </CommandItem>
              ) : null}
              {options.map((o) => (
                <CommandItem
                  key={o.value}
                  value={o.label}
                  onSelect={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      'mr-2 h-4 w-4',
                      value === o.value ? 'opacity-100' : 'opacity-0'
                    )}
                  />
                  {o.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
