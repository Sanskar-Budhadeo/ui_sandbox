/**
 * Unified Item Picker
 * Single search across all catalog types (procedures, products, lab tests, services, medicines).
 * Also supports treatment packages as a separate group.
 */
import React, { useState, useMemo, useRef } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Plus, Package } from 'lucide-react';
import { BillingItemType, CatalogOption } from './types';

export interface UnifiedCatalogItem {
  id: string;
  label: string;
  detail: string;
  type: BillingItemType;
  codes?: string[];
}

export interface PackageOption {
  id: string;
  package_name: string;
  selling_price: number;
  total_sessions: number;
}

interface UnifiedItemPickerProps {
  /** Function that returns options for each type */
  getItemOptions: (type: string) => CatalogOption[];
  /** Called when user picks an item */
  onItemSelected: (refId: string, type: BillingItemType) => void;
  /** Called when user picks a package */
  onPackageSelected?: (packageId: string) => void;
  /** Available packages */
  packages?: PackageOption[];
  /** Types to include (default: all) */
  allowedTypes?: BillingItemType[];
  className?: string;
  triggerLabel?: string;
}

const TYPE_CONFIG: { value: BillingItemType; label: string; color: string }[] = [
  { value: 'consultation', label: 'Consult', color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' },
  { value: 'procedure', label: 'Procedure', color: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300' },
  { value: 'lab_test', label: 'Lab', color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' },
  { value: 'service', label: 'Service', color: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' },
  { value: 'product', label: 'Product', color: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300' },
  { value: 'medicine', label: 'Medicine', color: 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300' },
  { value: 'voucher', label: 'Voucher', color: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300' },
];

export const UnifiedItemPicker: React.FC<UnifiedItemPickerProps> = ({
  getItemOptions,
  onItemSelected,
  onPackageSelected,
  packages = [],
  allowedTypes,
  className,
  triggerLabel = 'Add item / Scan',
}) => {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [container, setContainer] = useState<HTMLElement | undefined>();
  const [open, setOpen] = useState(false);

  const allItems: UnifiedCatalogItem[] = useMemo(() => {
    const types = allowedTypes || TYPE_CONFIG.map(t => t.value);
    const items: UnifiedCatalogItem[] = [];
    types.forEach(type => {
      const options = getItemOptions(type);
      options.forEach(opt => {
        items.push({ ...opt, type });
      });
    });
    return items;
  }, [getItemOptions, allowedTypes]);

  const getTypeBadge = (type: BillingItemType) => {
    const config = TYPE_CONFIG.find(t => t.value === type);
    if (!config) return null;
    return (
      <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-medium ${config.color}`}>
        {config.label}
      </span>
    );
  };

  // Group items by type for better organization
  const groupedItems = useMemo(() => {
    const groups: Record<string, UnifiedCatalogItem[]> = {};
    allItems.forEach(item => {
      if (!groups[item.type]) groups[item.type] = [];
      groups[item.type].push(item);
    });
    return groups;
  }, [allItems]);

  const [search, setSearch] = useState('');

  // Auto-select on Enter when exactly one item matches (enables barcode scan)
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter' || !search.trim()) return;
    const q = search.toLowerCase().trim();
    // Exact code (barcode/SKU) match wins outright
    const codeHit = allItems.find(i => (i.codes || []).some(c => c?.toLowerCase() === q));
    const matches = codeHit ? [codeHit] : allItems.filter(i =>
      i.label.toLowerCase().includes(q) ||
      i.detail.toLowerCase().includes(q) ||
      (i.codes || []).some(c => c?.toLowerCase().includes(q))
    );
    if (matches.length === 1) {
      e.preventDefault();
      onItemSelected(matches[0].id, matches[0].type);
      setSearch('');
      setOpen(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={(v) => { if (v) setContainer(triggerRef.current?.closest<HTMLElement>('[role="dialog"]') || undefined); setOpen(v); if (!v) setSearch(''); }}>
      <PopoverTrigger asChild>
        <Button ref={triggerRef} type="button" variant="outline" size="sm" className={`w-full gap-1.5 text-muted-foreground ${className}`}>
          <Plus className="h-3.5 w-3.5" />
          {triggerLabel}
        </Button>
      </PopoverTrigger>
      <PopoverContent container={container} className="w-[340px] max-w-[calc(100vw-2rem)] p-0" align="start">
        <Command>
          <CommandInput
            placeholder="Search or scan barcode, then press Enter..."
            className="h-9 text-sm"
            value={search}
            onValueChange={setSearch}
            onKeyDown={handleKeyDown}
          />
          <CommandList
            className="max-h-[400px] overflow-y-auto overscroll-contain"
            onWheel={(e) => e.stopPropagation()}
          >
            <CommandEmpty className="text-xs py-4 text-center">No items found in catalog</CommandEmpty>
            
            {/* Packages group */}
            {packages.length > 0 && onPackageSelected && (
              <CommandGroup heading="Packages">
                {packages.map(pkg => (
                  <CommandItem
                    key={`pkg-${pkg.id}`}
                    value={`${pkg.package_name} package`}
                    onSelect={() => {
                      onPackageSelected(pkg.id);
                      setSearch('');
                      setOpen(false);
                    }}
                    className="text-sm py-1.5"
                  >
                    <div className="flex items-center gap-2 w-full min-w-0">
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full font-medium bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300 flex items-center gap-0.5">
                        <Package className="h-2.5 w-2.5" />
                        Pkg
                      </span>
                      <span className="truncate flex-1">{pkg.package_name}</span>
                      <span className="text-xs text-muted-foreground shrink-0">
                        ₹{pkg.selling_price} · {pkg.total_sessions} sessions
                      </span>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {Object.entries(groupedItems).map(([type, items]) => {
              const config = TYPE_CONFIG.find(t => t.value === type);
              return (
                <CommandGroup key={type} heading={config?.label || type}>
                  {items.map(item => (
                    <CommandItem
                      key={`${item.type}-${item.id}`}
                      value={`${item.label} ${item.type} ${item.detail} ${(item.codes || []).join(' ')}`}
                      onSelect={() => {
                        onItemSelected(item.id, item.type);
                        setSearch('');
                        setOpen(false);
                      }}
                      className="text-sm py-1.5"
                    >
                      <div className="flex items-center gap-2 w-full min-w-0">
                        {getTypeBadge(item.type as BillingItemType)}
                        <span className="truncate flex-1">{item.label}</span>
                        <span className="text-xs text-muted-foreground shrink-0">{item.detail}</span>
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
              );
            })}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};
