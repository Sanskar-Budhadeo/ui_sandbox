import { useState, useMemo, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Trash2, Search, Loader2, Package, Info, AlertTriangle, AlertCircle, Link, Check, Pencil } from 'lucide-react';
import { useAppointmentConsumables, getStockStatus, StockStatus } from './hooks/useAppointmentConsumables';
import { SchedulerAppointment } from './types';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';

const UOM_OPTIONS = ['ml', 'grams', 'pieces'] as const;
type Uom = typeof UOM_OPTIONS[number];
const normalizeUom = (u?: string | null): Uom => {
  const v = (u || '').toLowerCase();
  if (v.startsWith('ml') || v === 'millilitre' || v === 'milliliter') return 'ml';
  if (v.startsWith('g') || v === 'gram' || v === 'grams') return 'grams';
  return 'pieces';
};

interface MappedConsumable {
  id: string;
  inventory_item_id: string;
  default_quantity: number;
  is_required: boolean;
  quantity: number;
  chargedPrice: number;
  uom: Uom;
  selected: boolean;
  isAlreadyAdded: boolean;
  inventory_item: {
    id: string;
    item_name: string;
    selling_price: number;
    mrp?: number;
    unit_of_measure: string;
    current_stock: number;
  };
}

interface AddConsumablesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointment: SchedulerAppointment;
  branchId?: string;
  readOnly?: boolean;
  onChanged?: () => void;
}

export function AddConsumablesDialog({
  open,
  onOpenChange,
  appointment,
  branchId,
  readOnly = false,
  onChanged,
}: AddConsumablesDialogProps) {
  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [chargedPrice, setChargedPrice] = useState<number>(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [mappedConsumables, setMappedConsumables] = useState<MappedConsumable[]>([]);
  const [loadingMapped, setLoadingMapped] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editQuantityValue, setEditQuantityValue] = useState<number>(1);
  const [editChargedPriceValue, setEditChargedPriceValue] = useState<number>(0);
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [dialogContainer, setDialogContainer] = useState<HTMLDivElement | null>(null);

  const {
    loading,
    saving,
    inventoryItems,
    usedConsumables,
    totalConsumablesCost,
    addConsumable,
    removeConsumable,
    updateConsumable,
  } = useAppointmentConsumables({
    appointmentId: appointment.id,
    branchId,
  });

  // Fetch procedure-linked consumables when dialog opens
  useEffect(() => {
    if (open && appointment.id) {
      fetchMappedConsumables();
    }
  }, [open, appointment.id, usedConsumables]);

  const fetchMappedConsumables = async () => {
    setLoadingMapped(true);
    try {
      // Get procedure_ids from appointment_services
      const { data: services } = await supabase
        .from('appointment_services')
        .select('procedure_id')
        .eq('appointment_id', appointment.id);

      const procedureIds = services?.map(s => s.procedure_id).filter(Boolean) as string[];
      if (!procedureIds?.length) {
        setMappedConsumables([]);
        return;
      }

      // Get consumables mapped to those procedures
      const { data: mappings } = await supabase
        .from('procedure_consumables_map')
        .select(`
          id,
          inventory_item_id,
          default_quantity,
          is_required,
          inventory_items (id, item_name, selling_price, mrp, unit_of_measure, current_stock)
        `)
        .in('procedure_id', procedureIds);

      // Check which are already added
      const existingItemIds = new Set(usedConsumables.map(c => c.inventory_item_id));

      // Check for unpriced items and lookup in medications
      const unpricedIds = (mappings || [])
        .filter(m => !(Number((m.inventory_items as any)?.selling_price) > 0))
        .map(m => m.inventory_item_id);

      let medPrices: Record<string, number> = {};
      if (unpricedIds.length > 0) {
        const { data: meds } = await supabase
          .from('medications')
          .select('inventory_item_id, selling_price, mrp')
          .in('inventory_item_id', unpricedIds);
        (meds || []).forEach(md => {
          if (md.inventory_item_id) {
            medPrices[md.inventory_item_id] = Number(md.selling_price || md.mrp || 0);
          }
        });
      }

      const mapped: MappedConsumable[] = (mappings || []).map(m => {
        const invItem = m.inventory_items as any;
        const alreadyAdded = existingItemIds.has(m.inventory_item_id);
        const resolvedPrice = Number(invItem?.selling_price) || medPrices[m.inventory_item_id] || Number(invItem?.mrp) || 0;
        return {
          id: m.id,
          inventory_item_id: m.inventory_item_id,
          default_quantity: m.default_quantity,
          is_required: m.is_required,
          quantity: m.default_quantity,
          chargedPrice: resolvedPrice,
          uom: normalizeUom(invItem?.unit_of_measure),
          selected: !alreadyAdded && !!m.is_required,
          isAlreadyAdded: alreadyAdded,
          inventory_item: invItem,
        };
      });

      setMappedConsumables(mapped);
    } catch (error) {
      console.error('Error fetching mapped consumables:', error);
    } finally {
      setLoadingMapped(false);
    }
  };

  const updateMappedQuantity = (id: string, qty: number) => {
    setMappedConsumables(prev => 
      prev.map(m => m.id === id ? { ...m, quantity: Math.max(1, qty) } : m)
    );
  };

  const updateMappedChargedPrice = (id: string, price: number) => {
    setMappedConsumables(prev => 
      prev.map(m => m.id === id ? { ...m, chargedPrice: Math.max(0, price) } : m)
    );
  };

  const addMappedConsumable = async (item: MappedConsumable) => {
    const success = await addConsumable(item.inventory_item_id, item.quantity, item.chargedPrice);
    if (success) {
      setMappedConsumables(prev => 
        prev.map(m => m.id === item.id ? { ...m, isAlreadyAdded: true } : m)
      );
      onChanged?.();
    }
  };

  const addAllMappedConsumables = async () => {
    const toAdd = mappedConsumables.filter(m => !m.isAlreadyAdded);
    for (const item of toAdd) {
      await addConsumable(item.inventory_item_id, item.quantity, item.chargedPrice);
    }
    fetchMappedConsumables();
    onChanged?.();
  };


  const handleStartEdit = (consumableId: string, currentQty: number, currentPrice: number) => {
    setEditingId(consumableId);
    setEditQuantityValue(currentQty);
    setEditChargedPriceValue(currentPrice);
  };

  const handleSaveEdit = async (consumableId: string) => {
    if (editQuantityValue > 0 && editChargedPriceValue >= 0) {
      await updateConsumable(consumableId, editQuantityValue, editChargedPriceValue);
      onChanged?.();
    }
    setEditingId(null);
  };

  const filteredItems = useMemo(() => {
    if (!searchTerm) return inventoryItems;
    const lowerSearch = searchTerm.toLowerCase();
    return inventoryItems.filter(
      (item) =>
        item.item_name.toLowerCase().includes(lowerSearch) ||
        item.item_category?.toLowerCase().includes(lowerSearch)
    );
  }, [inventoryItems, searchTerm]);

  const handleAdd = async () => {
    if (!selectedItemId || quantity <= 0) return;
    const success = await addConsumable(selectedItemId, quantity, chargedPrice > 0 ? chargedPrice : undefined);
    if (success) {
      setSelectedItemId('');
      setQuantity(1);
      setChargedPrice(0);
      setSearchTerm('');
      onChanged?.();
    }
  };

  const selectedItem = inventoryItems.find((i) => i.id === selectedItemId);

  // Update charged price when item is selected
  useEffect(() => {
    if (selectedItem) {
      setChargedPrice(selectedItem.selling_price);
    }
  }, [selectedItem]);

  // Get low stock items for warning banner
  const lowStockItems = useMemo(() => {
    return inventoryItems.filter(item => {
      const status = getStockStatus(item);
      return status === 'low' || status === 'critical';
    }).slice(0, 3);
  }, [inventoryItems]);

  const getStockBadge = (status: StockStatus, stock: number, unit: string) => {
    switch (status) {
      case 'out':
        return (
          <Badge variant="destructive" className="text-[10px] px-1.5 py-0">
            Out of stock
          </Badge>
        );
      case 'critical':
        return (
          <Badge className="text-[10px] px-1.5 py-0 bg-red-100 text-red-700 hover:bg-red-100">
            {stock} {unit} left!
          </Badge>
        );
      case 'low':
        return (
          <Badge className="text-[10px] px-1.5 py-0 bg-amber-100 text-amber-700 hover:bg-amber-100">
            Low: {stock} {unit}
          </Badge>
        );
      default:
        return (
          <span className="text-xs text-muted-foreground">
            {stock} {unit}
          </span>
        );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent ref={setDialogContainer} elevated className="max-w-xl max-h-[85vh] overflow-hidden z-popup" overlayClassName="z-popup">
        <div className="min-h-0 overflow-y-auto space-y-4">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            {readOnly ? 'View Product Consumption' : 'Add Product Consumption'}
          </DialogTitle>
        </DialogHeader>

        {/* Read-only banner */}
        {readOnly && (
          <div className="flex items-start gap-2 p-3 bg-muted rounded-lg border text-sm">
            <Info className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
            <span className="text-muted-foreground">
              This appointment is completed. Unlock the appointment to edit consumables.
            </span>
          </div>
        )}

{/* Service & Guest Info */}
<div className="bg-muted/50 rounded-lg p-3 space-y-1 text-sm">
  <div className="flex justify-between">
    <span className="text-muted-foreground">Service:</span>
    <span className="font-medium">{appointment.serviceName}</span>
  </div>
  <div className="flex justify-between">
    <span className="text-muted-foreground">Guest:</span>
    <span className="font-medium">{appointment.patientName}</span>
  </div>
  <div className="flex justify-between">
    <span className="text-muted-foreground">Service Provider:</span>
    <span className="font-medium">{appointment.providerName || 'Not assigned'}</span>
  </div>
  {appointment.resourceName && (
    <div className="flex justify-between">
      <span className="text-muted-foreground">Consultation Room:</span>
      <span className="font-medium">{appointment.resourceName}</span>
    </div>
  )}
</div>

        {/* Low Stock Warning Banner */}
        {lowStockItems.length > 0 && (
          <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-950/30 rounded-lg border border-amber-200">
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-amber-600" />
            <div className="text-sm">
              <div className="font-medium text-amber-800 dark:text-amber-200">
                Low Stock Alert
              </div>
              <ul className="mt-1 text-xs text-amber-700 dark:text-amber-300 space-y-0.5">
                {lowStockItems.map(item => (
                  <li key={item.id}>
                    • {item.item_name}: {item.current_stock} {item.unit_of_measure} remaining
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Procedure-Linked Products Section */}
        {!readOnly && mappedConsumables.length > 0 && (
          <div className="space-y-3 border-b pb-4">
            <h4 className="font-medium text-sm flex items-center gap-2">
              <Link className="h-4 w-4" />
              Linked to this service
            </h4>
            <p className="text-xs text-muted-foreground">
              Tick the products used, adjust quantity / unit / charged price, then add them all at once.
            </p>

            {loadingMapped ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <div className="space-y-2">
                {mappedConsumables.map(item => {
                  const disabled = item.isAlreadyAdded;
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        'flex items-start gap-3 p-3 rounded-lg border bg-card',
                        disabled && 'opacity-60'
                      )}
                    >
                      <Checkbox
                        checked={disabled ? true : item.selected}
                        disabled={disabled}
                        onCheckedChange={(c) =>
                          setMappedConsumables(prev =>
                            prev.map(m => m.id === item.id ? { ...m, selected: !!c } : m)
                          )
                        }
                        className="mt-1"
                      />
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium">{item.inventory_item?.item_name}</span>
                          {item.is_required && (
                            <Badge variant="outline" className="text-[10px]">Required</Badge>
                          )}
                          {disabled && (
                            <Badge className="bg-green-100 text-green-700 hover:bg-green-100">
                              <Check className="h-3 w-3 mr-1" /> Added
                            </Badge>
                          )}
                        </div>
                        {!disabled && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            <div>
                              <span className="text-[10px] text-muted-foreground block mb-0.5">Qty</span>
                              <Input
                                type="number"
                                min={1}
                                value={item.quantity}
                                onChange={(e) => updateMappedQuantity(item.id, Number(e.target.value))}
                                className="h-8"
                              />
                            </div>
                            <div>
                              <span className="text-[10px] text-muted-foreground block mb-0.5">Unit</span>
                              <Select
                                value={item.uom}
                                onValueChange={(v) =>
                                  setMappedConsumables(prev =>
                                    prev.map(m => m.id === item.id ? { ...m, uom: v as Uom } : m)
                                  )
                                }
                              >
                                <SelectTrigger className="h-8">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent container={dialogContainer} className="z-[250]" collisionPadding={8}>
                                  {UOM_OPTIONS.map(u => (
                                    <SelectItem key={u} value={u}>{u}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <span className="text-[10px] text-muted-foreground block mb-0.5">Charged ₹</span>
                              <Input
                                type="number"
                                min={0}
                                step="0.01"
                                value={item.chargedPrice}
                                onChange={(e) => updateMappedChargedPrice(item.id, Number(e.target.value))}
                                className="h-8"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {mappedConsumables.some(m => !m.isAlreadyAdded) && (
                  <Button
                    variant="default"
                    size="sm"
                    className="w-full mt-2"
                    onClick={async () => {
                      const toAdd = mappedConsumables.filter(m => !m.isAlreadyAdded && m.selected);
                      for (const it of toAdd) {
                        await addConsumable(it.inventory_item_id, it.quantity, it.chargedPrice);
                      }
                      fetchMappedConsumables();
                      onChanged?.();
                    }}
                    disabled={saving || !mappedConsumables.some(m => !m.isAlreadyAdded && m.selected)}
                  >
                    {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    Add Selected
                  </Button>
                )}
              </div>
            )}
          </div>
        )}



        {/* Add Products Section - only show if not read-only */}
        {!readOnly && (
          <div className="space-y-3">
            <h4 className="font-medium text-sm">Add products used</h4>

            <div className="flex flex-wrap gap-2 items-end">
              <div className="flex-1 min-w-0 basis-40">
                <label className="text-xs text-muted-foreground mb-1 block">
                  Product
                </label>
                <Popover open={productPickerOpen} onOpenChange={setProductPickerOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={productPickerOpen}
                      className="w-full justify-between h-9 font-normal"
                    >
                      {selectedItem ? (
                        <span className="truncate">{selectedItem.item_name}</span>
                      ) : (
                        <span className="text-muted-foreground">Search products...</span>
                      )}
                      <Search className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent container={dialogContainer} className="z-[250] w-[var(--radix-popover-trigger-width)] min-w-56 max-w-[calc(100vw-1rem)] p-0" align="start" collisionPadding={8} onOpenAutoFocus={event => event.preventDefault()}>
                    <Command>
                      <CommandInput 
                        placeholder="Search products..." 
                        value={searchTerm}
                        onValueChange={setSearchTerm}
                      />
                      <CommandList className="max-h-[min(16rem,var(--radix-popover-content-available-height))] overflow-auto">
                        {loading ? (
                          <div className="p-4 text-center text-muted-foreground">
                            <Loader2 className="h-4 w-4 animate-spin mx-auto" />
                          </div>
                        ) : (
                          <>
                            <CommandEmpty>No products found</CommandEmpty>
                            <CommandGroup>
                              {filteredItems.map((item) => {
                                const status = getStockStatus(item);
                                const isOutOfStock = status === 'out';
                                
                                return (
                                  <CommandItem
                                    key={item.id}
                                    value={item.item_name}
                                    disabled={isOutOfStock}
                                    onSelect={() => {
                                      if (!isOutOfStock) {
                                        setSelectedItemId(item.id);
                                        setProductPickerOpen(false);
                                        setSearchTerm('');
                                      }
                                    }}
                                    className={cn(
                                      "flex items-center justify-between",
                                      isOutOfStock && 'opacity-50 cursor-not-allowed'
                                    )}
                                  >
                                    <span className={cn(
                                      status === 'critical' && 'text-red-600',
                                      status === 'low' && 'text-amber-600',
                                      isOutOfStock && 'line-through'
                                    )}>
                                      {item.item_name}
                                    </span>
                                    {getStockBadge(status, item.current_stock, item.unit_of_measure)}
                                  </CommandItem>
                                );
                              })}
                            </CommandGroup>
                          </>
                        )}
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>

              <div className="w-24">
                <label className="text-xs text-muted-foreground mb-1 block">
                  Quantity
                </label>
                <Input
                  type="number"
                  min={1}
                  max={selectedItem?.current_stock || 999}
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                />
              </div>

              

              <Button 
                onClick={handleAdd} 
                disabled={!selectedItemId || saving || (selectedItem && getStockStatus(selectedItem) === 'out')}
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Add'}
              </Button>
            </div>

            {/* Stock warning for selected item */}
            {selectedItem && getStockStatus(selectedItem) === 'critical' && (
              <div className="flex items-center gap-2 text-xs text-red-600">
                <AlertCircle className="h-3.5 w-3.5" />
                Warning: Only {selectedItem.current_stock} {selectedItem.unit_of_measure} remaining!
              </div>
            )}
          </div>
        )}

        {/* Automatically Tracked Products */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <h4 className="font-medium text-sm">Automatically Tracked Products</h4>
          </div>

          <div className="flex items-start gap-2 p-2 bg-blue-50 dark:bg-blue-950/30 rounded text-xs text-muted-foreground">
            <Info className="h-4 w-4 mt-0.5 shrink-0 text-blue-500" />
            <span>
              These products will be deducted from the inventory only after the
              invoice is closed
            </span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : usedConsumables.length === 0 ? (
            <div className="text-center py-6 text-muted-foreground text-sm">
              No products added yet
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>PRODUCT NAME</TableHead>
                  <TableHead className="text-right">QTY</TableHead>
                  {!readOnly && <TableHead className="w-20"></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {usedConsumables.map((item) => {
                  const isEditing = editingId === item.id;
                  
                  return (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">
                        {item.item_name}
                      </TableCell>
                      <TableCell className="text-right">
                        {isEditing ? (
                          <Input
                            type="number"
                            min={1}
                            value={editQuantityValue}
                            onChange={(e) => setEditQuantityValue(Number(e.target.value))}
                            className="h-7 w-16 text-right"
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveEdit(item.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                          />
                        ) : (
                          <span 
                            className={cn(!readOnly && "cursor-pointer hover:underline")}
                            onClick={() => !readOnly && handleStartEdit(item.id, item.quantity_used, item.charged_price)}
                          >
                            {item.quantity_used}
                          </span>
                        )}
                      </TableCell>
                      {!readOnly && (
                        <TableCell>
                          <div className="flex gap-1">
                            {isEditing ? (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-green-600 hover:text-green-700"
                                onClick={() => handleSaveEdit(item.id)}
                                disabled={saving}
                              >
                                <Check className="h-4 w-4" />
                              </Button>
                            ) : (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                onClick={() => handleStartEdit(item.id, item.quantity_used, item.charged_price)}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-destructive hover:text-destructive"
                              onClick={async () => { await removeConsumable(item.id); onChanged?.(); }}
                              disabled={saving}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}

          {/* Total */}
          {usedConsumables.length > 0 && (
            <div className="flex justify-between items-center pt-2 border-t">
              <span className="text-sm text-muted-foreground">
                Total Consumables Cost
              </span>
              <span className="font-semibold">₹{totalConsumablesCost.toFixed(2)}</span>
            </div>
          )}
        </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
