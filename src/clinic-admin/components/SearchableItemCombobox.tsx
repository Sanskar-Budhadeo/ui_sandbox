import React, { useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Button } from '@/components/ui/button';
import { ChevronsUpDown, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ItemOption {
  id: string;
  label: string;
  detail: string;
}

interface SearchableItemComboboxProps {
  options: ItemOption[];
  value?: string;
  onSelect: (id: string) => void;
  placeholder?: string;
  emptyText?: string;
  className?: string;
}

export const SearchableItemCombobox: React.FC<SearchableItemComboboxProps> = ({
  options,
  value,
  onSelect,
  placeholder = 'Select',
  emptyText = 'No items found',
  className,
}) => {
  const [open, setOpen] = useState(false);
  const selectedLabel = options.find(o => o.id === value)?.label;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn('justify-between font-normal truncate', className)}
        >
          <span className="truncate text-xs">
            {selectedLabel || placeholder}
          </span>
          <ChevronsUpDown className="ml-1 h-3 w-3 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[280px] p-0" align="start">
        <Command>
          <CommandInput placeholder="Search items..." className="h-8 text-xs" />
          <CommandList>
            <CommandEmpty className="text-xs py-3">{emptyText}</CommandEmpty>
            <CommandGroup>
              {options.map(opt => (
                <CommandItem
                  key={opt.id}
                  value={`${opt.label} ${opt.detail}`}
                  onSelect={() => {
                    onSelect(opt.id);
                    setOpen(false);
                  }}
                  className="text-xs"
                >
                  <Check className={cn('mr-1 h-3 w-3', value === opt.id ? 'opacity-100' : 'opacity-0')} />
                  <span className="truncate">{opt.label}</span>
                  <span className="ml-auto text-muted-foreground text-[10px]">{opt.detail}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};
