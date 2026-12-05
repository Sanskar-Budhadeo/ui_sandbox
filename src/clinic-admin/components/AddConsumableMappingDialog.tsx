import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useClinic } from '@/hooks/useClinic';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Check, ChevronsUpDown, Package, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface InventoryItem {
  id: string;
  item_name: string;
  unit_of_measure: string;
  selling_price: number;
  current_stock: number;
}

export interface EditableConsumableMapping {
  id: string;
  inventory_item_id: string;
  default_quantity: number;
  is_required: boolean;
  notes: string | null;
  inventory_items?: { item_name: string; unit_of_measure: string } | null;
}

interface AddConsumableMappingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  procedure: {
    id: string;
    procedure_name: string;
  } | null;
  onSuccess: () => void;
  mapping?: EditableConsumableMapping | null;
}

export const AddConsumableMappingDialog: React.FC<AddConsumableMappingDialogProps> = ({
  open,
  onOpenChange,
  procedure,
  onSuccess,
  mapping = null
}) => {
  const { toast } = useToast();
  const { clinic } = useClinic();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [comboboxOpen, setComboboxOpen] = useState(false);
  const [dialogContainer, setDialogContainer] = useState<HTMLDivElement | null>(null);
  
  // Form state
  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [isRequired, setIsRequired] = useState<boolean>(true);
  const [notes, setNotes] = useState<string>('');

  const selectedItem = inventoryItems.find(i => i.id === selectedItemId);

  // Fetch inventory items
  useEffect(() => {
    const fetchInventory = async () => {
      if (!open || !clinic?.id) return;
      
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('inventory_items')
          .select('id, item_name, unit_of_measure, selling_price, current_stock')
          .eq('clinic_id', clinic.id)
          .eq('is_active', true)
          .order('item_name');

        if (error) throw error;
        setInventoryItems(data || []);
      } catch (error) {
        console.error('Error fetching inventory:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchInventory();
  }, [open, clinic?.id]);

  // Reset form when dialog opens/closes
  useEffect(() => {
    setSelectedItemId(mapping?.inventory_item_id || '');
    setQuantity(mapping?.default_quantity ?? 1);
    setIsRequired(mapping?.is_required ?? true);
    setNotes(mapping?.notes || '');
  }, [open, mapping]);

  const handleSubmit = async () => {
    if (!procedure?.id || !selectedItemId) return;
    if (!Number.isFinite(quantity) || quantity <= 0) {
      toast({ title: 'Enter a quantity greater than zero', variant: 'destructive' });
      return;
    }

    setSaving(true);
    try {
      const values = {
          procedure_id: procedure.id,
          inventory_item_id: selectedItemId,
          default_quantity: quantity,
          is_required: isRequired,
          notes: notes || null
      };
      const query = mapping
        ? supabase.from('procedure_consumables_map').update(values).eq('id', mapping.id).eq('procedure_id', procedure.id)
        : supabase.from('procedure_consumables_map').insert(values);
      const { error } = await query.select('id').single();

      if (error) {
        if (error.code === '23505') {
          toast({
            title: 'Already mapped',
            description: 'This product is already mapped to this procedure',
            variant: 'destructive'
          });
          return;
        }
        throw error;
      }

      toast({ title: mapping ? 'Consumable updated' : 'Consumable added successfully' });
      onSuccess();
    } catch (error: any) {
      toast({
        title: mapping ? 'Failed to update consumable' : 'Failed to add consumable',
        description: error.message,
        variant: 'destructive'
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent ref={setDialogContainer} className="sm:max-w-md overflow-hidden">
        <div className="min-h-0 overflow-y-auto space-y-4">
        <DialogHeader>
          <DialogTitle>{mapping ? 'Edit Consumable' : 'Add Consumable'}</DialogTitle>
          <DialogDescription>
            {procedure?.procedure_name}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Product Selector */}
          <div className="space-y-2">
            <Label>Product *</Label>
            <Popover open={comboboxOpen} onOpenChange={setComboboxOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={comboboxOpen}
                  className="w-full justify-between"
                  disabled={loading || !!mapping}
                >
                  {loading ? (
                    <span className="text-muted-foreground">Loading...</span>
                  ) : selectedItem ? (
                    <span className="flex min-w-0 items-center gap-2">
                      <Package className="h-4 w-4 shrink-0" />
                      <span className="truncate">{selectedItem.item_name}</span>
                    </span>
                  ) : mapping?.inventory_items ? (
                    <span className="truncate">{mapping.inventory_items.item_name}</span>
                  ) : (
                    <span className="text-muted-foreground">Select product...</span>
                  )}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent container={dialogContainer} className="z-[250] w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-1rem)] p-0" align="start" collisionPadding={8} onOpenAutoFocus={event => event.preventDefault()}>
                <Command>
                  <CommandInput placeholder="Search products..." />
                  <CommandList className="max-h-[min(16rem,var(--radix-popover-content-available-height))] overflow-auto">
                    <CommandEmpty>No products found.</CommandEmpty>
                    <CommandGroup>
                      {inventoryItems.map((item) => (
                        <CommandItem
                          key={item.id}
                          value={item.item_name}
                          onSelect={() => {
                            setSelectedItemId(item.id);
                            setComboboxOpen(false);
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              selectedItemId === item.id ? "opacity-100" : "opacity-0"
                            )}
                          />
                          <div className="flex-1">
                            <div>{item.item_name}</div>
                            <div className="text-xs text-muted-foreground">
                              Stock: {item.current_stock} {item.unit_of_measure} • ₹{item.selling_price}
                            </div>
                          </div>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          {/* Quantity */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="quantity">Default Quantity *</Label>
              <Input
                id="quantity"
                type="number"
                min={0.01}
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
              />
            </div>
            <div className="space-y-2">
              <Label>Unit</Label>
              <Input 
                value={selectedItem?.unit_of_measure || mapping?.inventory_items?.unit_of_measure || '-'} 
                disabled 
                className="bg-muted"
              />
            </div>
          </div>

          {/* Mandatory vs Optional Choice */}
          <div className="space-y-2">
            <Label>Requirement Type *</Label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setIsRequired(true)}
                className={cn(
                  "flex flex-col items-start p-3 rounded-lg border text-left transition-all",
                  isRequired
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "border-border hover:bg-muted/50"
                )}
              >
                <div className="flex items-center gap-1.5 font-medium text-sm">
                  <span className={cn("h-2 w-2 rounded-full", isRequired ? "bg-primary" : "bg-muted-foreground")} />
                  Mandatory
                </div>
                <span className="text-xs text-muted-foreground mt-1">
                  Always deducted upon procedure completion
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsRequired(false)}
                className={cn(
                  "flex flex-col items-start p-3 rounded-lg border text-left transition-all",
                  !isRequired
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "border-border hover:bg-muted/50"
                )}
              >
                <div className="flex items-center gap-1.5 font-medium text-sm">
                  <span className={cn("h-2 w-2 rounded-full", !isRequired ? "bg-primary" : "bg-muted-foreground")} />
                  Optional
                </div>
                <span className="text-xs text-muted-foreground mt-1">
                  Elective item; can be skipped if not used
                </span>
              </button>
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Textarea
              id="notes"
              placeholder="Any special instructions..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!selectedItemId || saving || !Number.isFinite(quantity) || quantity <= 0}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {mapping ? 'Save Changes' : 'Add Consumable'}
          </Button>
        </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
};
