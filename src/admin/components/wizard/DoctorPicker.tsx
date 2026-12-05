import React, { useMemo, useState } from 'react';
import { Check, ChevronsUpDown, Loader2, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export interface DoctorPickerOption {
  user_id: string;
  is_verified?: boolean | null;
  specialization?: string[] | null;
  profile?: { full_name?: string | null; email?: string | null } | null;
  profiles?: { full_name?: string | null; email?: string | null } | null;
}

interface DoctorPickerProps {
  doctors: DoctorPickerOption[] | undefined;
  value: string;
  onChange: (userId: string) => void;
  loading?: boolean;
  placeholder?: string;
  className?: string;
}

const nameOf = (doctor: DoctorPickerOption) => {
  const p = doctor.profile || doctor.profiles;
  return p?.full_name || p?.email || 'Unknown';
};

const emailOf = (doctor: DoctorPickerOption) => {
  const p = doctor.profile || doctor.profiles;
  return p?.email || '';
};

/**
 * Searchable doctor selector. The plain dropdown made long rosters unusable —
 * doctors could not be found without scrolling the whole list.
 */
export const DoctorPicker: React.FC<DoctorPickerProps> = ({
  doctors,
  value,
  onChange,
  loading = false,
  placeholder = 'Select a doctor',
  className,
}) => {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState('');

  const list = doctors || [];
  const selected = list.find((d) => d.user_id === value);

  const filtered = useMemo(() => {
    const q = term.trim().toLowerCase();
    if (!q) return list;
    return list.filter((d) => {
      const haystack = [
        nameOf(d),
        emailOf(d),
        ...(d.specialization || []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [list, term]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn('w-full justify-between font-normal', className)}
        >
          {loading ? (
            <span className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading doctors...
            </span>
          ) : selected ? (
            <span className="truncate">
              {nameOf(selected)}
              {selected.is_verified === false ? ' (pending verification)' : ''}
            </span>
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
          <ChevronsUpDown className="h-4 w-4 opacity-50 shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <div className="relative border-b p-2">
          <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search by name, email or specialisation"
            className="h-9 pl-8"
          />
        </div>
        <div className="border-b px-3 py-1.5 text-xs text-muted-foreground">
          {filtered.length} of {list.length} {list.length === 1 ? 'doctor' : 'doctors'}
        </div>
        <ScrollArea className="h-[248px]">
          <div className="p-1">
            <button
              type="button"
              className="flex w-full items-center rounded-sm px-2 py-2 text-sm hover:bg-accent"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
            >
              <span className="text-muted-foreground">No doctor selected</span>
            </button>
            {filtered.length === 0 ? (
              <p className="px-2 py-4 text-center text-sm text-muted-foreground">
                No doctors match this search.
              </p>
            ) : (
              filtered.map((doctor) => (
                <button
                  key={doctor.user_id}
                  type="button"
                  className="flex w-full items-start gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-accent"
                  onClick={() => {
                    onChange(doctor.user_id);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      'mt-0.5 h-4 w-4 shrink-0',
                      doctor.user_id === value ? 'opacity-100 text-primary' : 'opacity-0'
                    )}
                  />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">
                      {nameOf(doctor)}
                      {doctor.is_verified === false ? (
                        <span className="ml-1 text-xs font-normal text-muted-foreground">
                          (pending verification)
                        </span>
                      ) : null}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {[emailOf(doctor), (doctor.specialization || []).slice(0, 2).join(', ')]
                        .filter(Boolean)
                        .join(' • ')}
                    </span>
                  </span>
                </button>
              ))
            )}
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
};
