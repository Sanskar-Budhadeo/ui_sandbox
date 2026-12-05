/**
 * StaffPicker — searchable combobox over the unified clinic staff directory.
 * Used for Sold-By, Performed-By, Doctor and Therapist selectors.
 */
import React, { useState } from 'react';
import { Check, ChevronsUpDown, Loader2, User as UserIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from '@/components/ui/command';
import {
  Popover, PopoverContent, PopoverTrigger,
} from '@/components/ui/popover';
import { Badge } from '@/components/ui/badge';
import { useClinicSellableStaff } from '@/hooks/useClinicSellableStaff';

export type StaffPickerFilter = 'doctor' | 'therapist' | 'all';

interface Props {
  clinicId: string;
  value: string | null;
  onChange: (userId: string | null) => void;
  filter?: StaffPickerFilter;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  /** Hide selections matching these user_ids (e.g., to prevent picking same person twice). */
  excludeIds?: string[];
}

export const StaffPicker: React.FC<Props> = ({
  clinicId, value, onChange, filter = 'all', placeholder = 'Select staff…',
  disabled, className, excludeIds = [],
}) => {
  const [open, setOpen] = useState(false);
  const { data: staff = [], isLoading } = useClinicSellableStaff(clinicId);

  const filtered = staff.filter((s) => {
    if (excludeIds.includes(s.user_id)) return false;
    if (filter === 'doctor') return s.is_doctor;
    if (filter === 'therapist') return s.is_therapist && !s.is_doctor; // strict: therapists only
    return true;
  });

  const selected = staff.find((s) => s.user_id === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn('w-full justify-between font-normal', className)}
        >
          <span className="flex items-center gap-2 truncate">
            <UserIcon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            {isLoading ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : selected ? (
              <>
                <span className="truncate">{selected.name}</span>
                <Badge variant="outline" className="text-[10px] py-0 h-4 capitalize">
                  {selected.role}
                </Badge>
              </>
            ) : (
              <span className="text-muted-foreground">{placeholder}</span>
            )}
          </span>
          <ChevronsUpDown className="h-3.5 w-3.5 opacity-50 shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command>
          <CommandInput placeholder="Search staff…" />
          <CommandList>
            <CommandEmpty>No staff found.</CommandEmpty>
            <CommandGroup>
              {filtered.map((s) => (
                <CommandItem
                  key={s.user_id}
                  value={`${s.name} ${s.role} ${s.email || ''}`}
                  onSelect={() => {
                    onChange(s.user_id === value ? null : s.user_id);
                    setOpen(false);
                  }}
                >
                  <Check className={cn('mr-2 h-4 w-4', value === s.user_id ? 'opacity-100' : 'opacity-0')} />
                  <div className="flex items-center justify-between gap-2 flex-1 min-w-0">
                    <span className="truncate">{s.name}</span>
                    <Badge variant="outline" className="text-[10px] py-0 h-4 capitalize">{s.role}</Badge>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};
