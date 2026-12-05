import { useContext } from 'react';
import { CalendarClinicContext } from './CalendarClinicContext';
import { useClinic } from '@/hooks/useClinic';
import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Trash2, Plus, Loader2, Save, Pencil, X, Search, Check } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useClinicSettings, CLINIC_DEFAULTS } from '@/hooks/useClinicSettings';
import { useBillingSettings } from '@/components/billing/nonGst/useBillingSettings';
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

interface ClinicProcedure {
  id: string;
  procedure_name: string;
}

interface InventoryItemOption {
  id: string;
  item_name: string;
  selling_price: number;
}

interface InvoiceItem {
  id?: string;
  item_type: 'service' | 'consumable';
  item_name: string;
  quantity: number;
  unit_price: number;
  tax_percent?: number;
  tax_amount?: number;
  total_amount: number;
  discount_percent?: number;
  discount_amount?: number;
  ref_id?: string | null;
  inventory_item_id?: string | null;
  hsn_code?: string | null;
  sold_by?: string | null;
}

interface InvoiceData {
  id: string;
  invoice_number: string;
  subtotal: number;
  discount_amount?: number;
  discount_percent?: number;
  tax_amount: number;
  total_amount: number;
  paid_amount?: number;
  items: InvoiceItem[];
}

interface InvoiceEditDialogProps {
  open: boolean;
  onClose: () => void;
  invoice: InvoiceData;
  onSaved: () => void;
}

export function InvoiceEditDialog({
  open,
  onClose,
  invoice,
  onSaved,
}: InvoiceEditDialogProps) {
  const calendarClinicId = useContext(CalendarClinicContext);
  const { clinic } = useClinic();
  const activeClinicId = calendarClinicId ?? clinic?.id;
  const { taxPercent, isNoGst } = useBillingSettings();
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [isSaving, setIsSaving] = useState(false);
  
  // New item form state
  const [showAddItem, setShowAddItem] = useState(false);
  const [newItemType, setNewItemType] = useState<'service' | 'consumable'>('service');
  const [newItemName, setNewItemName] = useState('');
  const [newItemQuantity, setNewItemQuantity] = useState(1);
  const [newItemRate, setNewItemRate] = useState(0);
  const [showItemPicker, setShowItemPicker] = useState(false);
  const [itemSearchTerm, setItemSearchTerm] = useState('');
  const [dialogContainer, setDialogContainer] = useState<HTMLDivElement | null>(null);
  
  // Data for searchable dropdowns
  const [procedures, setProcedures] = useState<ClinicProcedure[]>([]);
  const [inventoryOptions, setInventoryOptions] = useState<InventoryItemOption[]>([]);

  useEffect(() => {
    if (invoice?.items) {
      setItems([...invoice.items]);
      setDiscountPercent(invoice.discount_percent || 0);
    }
  }, [invoice]);

  // Fetch procedures and inventory for dropdown
  useEffect(() => {
    if (open) {
      fetchProcedures();
      fetchInventoryItems();
    }
  }, [open, invoice.id, activeClinicId]);

  // Clinic of this invoice — every picker list is scoped to it.
  const resolveClinicId = async (): Promise<string | null> => {
    if (!activeClinicId) return null;
    const { data } = await supabase.from('invoices').select('clinic_id').eq('id', invoice.id).eq('clinic_id', activeClinicId).maybeSingle();
    return (data as any)?.clinic_id ?? null;
  };

  const fetchProcedures = async () => {
    const clinicId = await resolveClinicId();
    if (!clinicId) { setProcedures([]); return; }
    const { data } = await supabase
      .from('clinic_procedures')
      .select('id, procedure_name')
      .eq('clinic_id', clinicId)
      .eq('is_active', true)
      .order('procedure_name');
    setProcedures(data || []);
  };

  const fetchInventoryItems = async () => {
    const clinicId = await resolveClinicId();
    if (!clinicId) { setInventoryOptions([]); return; }
    const { data } = await supabase
      .from('inventory_items')
      .select('id, item_name, selling_price')
      .eq('clinic_id', clinicId)
      .eq('is_active', true)
      .order('item_name');
    setInventoryOptions(data || []);
  };

  // Filter items based on search term
  const filteredProcedures = procedures.filter(p => 
    p.procedure_name.toLowerCase().includes(itemSearchTerm.toLowerCase())
  );
  const filteredInventory = inventoryOptions.filter(i => 
    i.item_name.toLowerCase().includes(itemSearchTerm.toLowerCase())
  );

  const selectItem = (type: 'service' | 'consumable', name: string, price: number) => {
    setNewItemType(type);
    setNewItemName(name);
    setNewItemRate(price);
    setShowItemPicker(false);
    setItemSearchTerm('');
  };

  const resetNewItemForm = () => {
    setShowAddItem(false);
    setNewItemType('service');
    setNewItemName('');
    setNewItemQuantity(1);
    setNewItemRate(0);
  };

  const addNewItem = () => {
    if (!newItemName.trim() || newItemQuantity <= 0 || newItemRate <= 0) {
      toast.error('Please fill all fields correctly');
      return;
    }
    
    const baseAmount = newItemQuantity * newItemRate;
    const taxAmount = baseAmount * (taxPercent / 100);
    
    setItems([...items, {
      item_type: newItemType,
      item_name: newItemName.trim(),
      quantity: newItemQuantity,
      unit_price: newItemRate,
      tax_percent: taxPercent,
      tax_amount: taxAmount,
      total_amount: baseAmount + taxAmount
    }]);
    
    resetNewItemForm();
    toast.success('Item added');
  };

  const updateItem = (index: number, field: keyof InvoiceItem, value: number | string) => {
    const newItems = [...items];
    const item = { ...newItems[index] };
    
    if (field === 'quantity' || field === 'unit_price') {
      item[field] = Number(value);
      // Recalculate total
      const baseAmount = item.quantity * item.unit_price;
      const itemTaxPercent = item.tax_percent || taxPercent;
      item.tax_amount = baseAmount * (itemTaxPercent / 100);
      item.total_amount = baseAmount + item.tax_amount;
    } else if (field === 'item_name') {
      item.item_name = String(value);
    }
    
    newItems[index] = item;
    setItems(newItems);
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  // Calculate totals
  const subtotal = items.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0);
  const discountAmount = subtotal * (discountPercent / 100);
  const taxableAmount = subtotal - discountAmount;
  const taxAmount = items.reduce((sum, item) => sum + (item.tax_amount || 0), 0);
  const totalAmount = taxableAmount + taxAmount;

  const handleSave = async () => {
    if (items.length === 0) {
      toast.error('Invoice must have at least one item');
      return;
    }

    setIsSaving(true);

    // Store old values for audit
    const oldValues = {
      items: invoice.items,
      discount_percent: invoice.discount_percent,
      total_amount: invoice.total_amount
    };

    try {
      const clinicId = await resolveClinicId();
      if (!clinicId) throw new Error('Invoice unavailable in selected clinic');
      // Self-heal: for inventory lines saved with 0% tax, re-resolve gst_percent
      // from the product master so legacy invoices being edited get correct tax.
      const inventoryIdsNeedingTax = items
        .filter(it => (it as any).inventory_item_id && (!it.tax_percent || it.tax_percent === 0))
        .map(it => (it as any).inventory_item_id as string);

      let gstByInventoryId: Record<string, number> = {};
      if (!isNoGst && inventoryIdsNeedingTax.length > 0) {
        const { data: invRows } = await supabase
          .from('inventory_items')
          .select('id, gst_percent')
          .in('id', inventoryIdsNeedingTax).eq('clinic_id', clinicId);
        gstByInventoryId = Object.fromEntries(
          (invRows || []).map((r: any) => [r.id, Number(r.gst_percent || 0)])
        );
      }

      // Insert updated items
      const itemsToInsert = items.map(item => {
        let resolvedTaxPct = isNoGst ? 0 : item.tax_percent ?? taxPercent;
        let lineTaxAmt = isNoGst ? 0 : item.tax_amount || 0;
        let lineTotal = isNoGst ? item.quantity * item.unit_price - (item.discount_amount || 0) : item.total_amount;
        const invId = (item as any).inventory_item_id as string | undefined;

        if (!isNoGst && invId && (!item.tax_percent || item.tax_percent === 0)) {
          const masterPct = gstByInventoryId[invId] || 0;
          if (masterPct > 0) {
            resolvedTaxPct = masterPct;
            const taxable = item.quantity * item.unit_price - (item.discount_amount || 0);
            lineTaxAmt = Math.round(taxable * masterPct) / 100;
            lineTotal = taxable + lineTaxAmt;
          }
        }

        return {
          invoice_id: invoice.id,
          item_type: item.item_type,
          item_name: item.item_name,
          quantity: item.quantity,
          unit_price: item.unit_price,
          discount_percent: item.discount_percent || 0,
          discount_amount: item.discount_amount || 0,
          tax_percent: resolvedTaxPct,
          tax_amount: lineTaxAmt,
          cgst_amount: lineTaxAmt / 2,
          sgst_amount: lineTaxAmt / 2,
          total_amount: lineTotal,
          ref_id: item.ref_id || null,
          inventory_item_id: invId || null,
          hsn_code: (item as any).hsn_code || null,
          sold_by: (item as any).sold_by || null,
        };
      });

      const { error } = await supabase.rpc('edit_clinic_invoice', {
        p_clinic_id: clinicId, p_invoice_id: invoice.id, p_discount_percent: discountPercent,
        p_items: itemsToInsert,
      });
      if (error) throw error;
      toast.success('Invoice updated successfully');
      onSaved();
      onClose();
    } catch (error: any) {
      console.error('Failed to update invoice:', error);
      toast.error(error?.message || 'Failed to update invoice');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent ref={setDialogContainer} className="max-w-3xl max-h-[90vh] overflow-hidden">
        <div className="min-h-0 overflow-y-auto space-y-4">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="h-5 w-5" />
            Edit Invoice #{invoice.invoice_number}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Line Items */}
          <div>
            <Label className="text-sm font-medium mb-3 block">Line Items</Label>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[200px]">Description</TableHead>
                  <TableHead className="w-[80px] text-right">Qty</TableHead>
                  <TableHead className="w-[100px] text-right">Rate (₹)</TableHead>
                  <TableHead className="w-[80px] text-right">Tax %</TableHead>
                  <TableHead className="w-[100px] text-right">Amount</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item, idx) => (
                  <TableRow key={idx}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Input
                          value={item.item_name}
                          onChange={(e) => updateItem(idx, 'item_name', e.target.value)}
                          className="h-8"
                        />
                        <Badge variant="outline" className="text-[10px] shrink-0">
                          {item.item_type}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                        className="h-8 text-right"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min={0}
                        step={0.01}
                        value={item.unit_price}
                        onChange={(e) => updateItem(idx, 'unit_price', e.target.value)}
                        className="h-8 text-right"
                      />
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {item.tax_percent || taxPercent}%
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      ₹{item.total_amount.toFixed(2)}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:text-destructive"
                        onClick={() => removeItem(idx)}
                        disabled={items.length === 1}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                
                {/* Add new item row */}
                {showAddItem && (
                  <TableRow className="bg-muted/30">
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Popover open={showItemPicker} onOpenChange={setShowItemPicker}>
                          <PopoverTrigger asChild>
                            <Button 
                              variant="outline" 
                              className="h-8 w-[180px] justify-start text-left font-normal"
                            >
                              <Search className="mr-2 h-3 w-3 text-muted-foreground" />
                              <span className="truncate">{newItemName || "Search items..."}</span>
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent container={dialogContainer} className="z-[250] w-72 max-w-[calc(100vw-1rem)] p-0" align="start" collisionPadding={8} onOpenAutoFocus={event => event.preventDefault()}>
                            <Command>
                              <CommandInput 
                                placeholder="Search services or products..." 
                                value={itemSearchTerm}
                                onValueChange={setItemSearchTerm}
                              />
                              <CommandList className="max-h-[min(16rem,var(--radix-popover-content-available-height))] overflow-auto">
                                <CommandEmpty>No items found</CommandEmpty>
                                {filteredProcedures.length > 0 && (
                                  <CommandGroup heading="Services">
                                {filteredProcedures.slice(0, 10).map(proc => (
                                      <CommandItem 
                                        key={proc.id}
                                        onSelect={() => selectItem('service', proc.procedure_name, 0)}
                                        className="cursor-pointer"
                                      >
                                        <Check className={`mr-2 h-4 w-4 ${newItemName === proc.procedure_name ? 'opacity-100' : 'opacity-0'}`} />
                                        <span className="flex-1">{proc.procedure_name}</span>
                                      </CommandItem>
                                    ))}
                                  </CommandGroup>
                                )}
                                {filteredInventory.length > 0 && (
                                  <CommandGroup heading="Consumables">
                                    {filteredInventory.slice(0, 10).map(item => (
                                      <CommandItem 
                                        key={item.id}
                                        onSelect={() => selectItem('consumable', item.item_name, item.selling_price)}
                                        className="cursor-pointer"
                                      >
                                        <Check className={`mr-2 h-4 w-4 ${newItemName === item.item_name ? 'opacity-100' : 'opacity-0'}`} />
                                        <span className="flex-1">{item.item_name}</span>
                                        <span className="text-muted-foreground text-xs">₹{item.selling_price}</span>
                                      </CommandItem>
                                    ))}
                                  </CommandGroup>
                                )}
                              </CommandList>
                            </Command>
                          </PopoverContent>
                        </Popover>
                        <Badge variant="outline" className="text-[10px] shrink-0">
                          {newItemType}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min={1}
                        value={newItemQuantity}
                        onChange={(e) => setNewItemQuantity(Number(e.target.value))}
                        className="h-8 text-right"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min={0}
                        step={0.01}
                        value={newItemRate}
                        onChange={(e) => setNewItemRate(Number(e.target.value))}
                        className="h-8 text-right"
                      />
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {taxPercent}%
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      ₹{(newItemQuantity * newItemRate * (1 + taxPercent / 100)).toFixed(2)}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button aria-label="Add"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-green-600 hover:text-green-700"
                          onClick={addNewItem}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                        <Button aria-label="Close"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground"
                          onClick={resetNewItemForm}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            
            {/* Add Item Button */}
            {!showAddItem && (
              <Button
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={() => setShowAddItem(true)}
              >
                <Plus className="h-4 w-4 mr-1" />
                Add Line Item
              </Button>
            )}
          </div>

          {/* Discount */}
          <div className="flex items-center gap-4">
            <Label className="text-sm font-medium">Discount %</Label>
            <Input
              type="number"
              min={0}
              max={100}
              value={discountPercent}
              onChange={(e) => setDiscountPercent(Number(e.target.value))}
              className="w-24 h-8"
            />
          </div>

          {/* Summary */}
          <div className="flex justify-end">
            <div className="w-72 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span>₹{subtotal.toFixed(2)}</span>
              </div>
              {discountPercent > 0 && (
                <div className="flex justify-between text-sm text-green-600">
                  <span>Discount ({discountPercent}%)</span>
                  <span>-₹{discountAmount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">CGST</span>
                <span>₹{(taxAmount / 2).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">SGST</span>
                <span>₹{(taxAmount / 2).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-lg font-bold border-t pt-2">
                <span>Total</span>
                <span>₹{totalAmount.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Save Changes
              </>
            )}
          </Button>
        </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
