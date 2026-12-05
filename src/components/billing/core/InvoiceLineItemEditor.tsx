/**
 * Unified Line Item Editor
 * Reusable component for managing invoice line items across all portals.
 */
import React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Trash2, Plus, AlertTriangle, Tag } from 'lucide-react';
import { BillingLineItem, BillingItemType, CatalogOption, INVOICE_TYPE_MAP } from './types';

interface InvoiceLineItemEditorProps {
  items: BillingLineItem[];
  /** Allowed item types (default: all). Use INVOICE_TYPE_MAP for filtering. */
  allowedTypes?: BillingItemType[];
  getItemOptions: (type: string) => CatalogOption[];
  onAddItem: (defaultType?: BillingItemType) => void;
  onRemoveItem: (uid: string) => void;
  onTypeChange: (uid: string, newType: BillingItemType) => void;
  onItemSelect: (uid: string, refId: string, type: string) => void;
  onFieldChange: (uid: string, field: keyof BillingLineItem, value: any) => void;
  /** Compact mode for smaller containers */
  compact?: boolean;
}

const ALL_TYPES: { value: BillingItemType; label: string }[] = [
  { value: 'consultation', label: 'Consultation' },
  { value: 'procedure', label: 'Procedure' },
  { value: 'lab_test', label: 'Lab Test' },
  { value: 'service', label: 'Service' },
  { value: 'product', label: 'Product' },
  { value: 'medicine', label: 'Medicine' },
  { value: 'voucher', label: 'Voucher' },
];

export const InvoiceLineItemEditor: React.FC<InvoiceLineItemEditorProps> = ({
  items,
  allowedTypes,
  getItemOptions,
  onAddItem,
  onRemoveItem,
  onTypeChange,
  onItemSelect,
  onFieldChange,
  compact = false,
}) => {
  const types = allowedTypes
    ? ALL_TYPES.filter(t => allowedTypes.includes(t.value))
    : ALL_TYPES;

  const defaultAddType = types[0]?.value || 'consultation';

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const options = getItemOptions(item.item_type);
        return (
          <div key={item.uid} className="p-3 rounded-lg border border-border bg-muted/20 space-y-2">
            <div className={`grid gap-2 ${compact ? 'grid-cols-12' : 'grid-cols-12'}`}>
              {/* Type Selector */}
              <div className="col-span-3">
                <Select
                  value={item.item_type}
                  onValueChange={(v) => onTypeChange(item.uid, v as BillingItemType)}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {types.map(t => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Item Selector */}
              <div className="col-span-8">
                <Select
                  value={item.ref_id || ''}
                  onValueChange={(v) => onItemSelect(item.uid, v, item.item_type)}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Select item…" />
                  </SelectTrigger>
                  <SelectContent>
                    {options.map(o => (
                      <SelectItem key={o.id} value={o.id}>
                        <span className="truncate">{o.label}</span>
                        <span className="ml-1 text-muted-foreground">{o.detail}</span>
                      </SelectItem>
                    ))}
                    {options.length === 0 && (
                      <div className="px-3 py-2 text-xs text-muted-foreground">No items found</div>
                    )}
                  </SelectContent>
                </Select>
              </div>

              {/* Remove */}
              <div className="col-span-1 flex items-center justify-center">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => onRemoveItem(item.uid)}
                >
                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                </Button>
              </div>
            </div>

            {/* Price Row — only show when item is selected */}
            {item.ref_id && (
              <div className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-2">
                  <Label className="text-[10px] text-muted-foreground">Qty</Label>
                  <Input
                    type="number"
                    min={1}
                    value={item.quantity}
                    onChange={(e) => onFieldChange(item.uid, 'quantity', Number(e.target.value))}
                    className="h-7 text-xs"
                  />
                </div>
                <div className="col-span-3">
                  <Label className="text-[10px] text-muted-foreground">Price</Label>
                  <Input
                    type="number"
                    min={0}
                    value={item.unit_price}
                    onChange={(e) => onFieldChange(item.uid, 'unit_price', Number(e.target.value))}
                    className="h-7 text-xs"
                  />
                </div>
                <div className="col-span-2">
                  <Label className="text-[10px] text-muted-foreground">Disc %</Label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={item.discount_percent}
                    onChange={(e) => onFieldChange(item.uid, 'discount_percent', Number(e.target.value))}
                    className="h-7 text-xs"
                  />
                </div>
                <div className="col-span-2">
                  <Label className="text-[10px] text-muted-foreground">Tax %</Label>
                  <Input
                    type="number"
                    min={0}
                    value={item.tax_percent}
                    onChange={(e) => onFieldChange(item.uid, 'tax_percent', Number(e.target.value))}
                    disabled={item.item_type === 'voucher'}
                    title={item.item_type === 'voucher' ? 'Voucher tax is configured on the template — sale-time tax is a separate ticket.' : undefined}
                    className="h-7 text-xs disabled:opacity-60"
                  />
                </div>
                <div className="col-span-3 text-right">
                  <Label className="text-[10px] text-muted-foreground">Total</Label>
                  <p className="text-sm font-semibold text-foreground">₹{item.total_amount.toFixed(2)}</p>
                </div>
              </div>
            )}

            {/* Badges */}
            <div className="flex gap-1 flex-wrap">
              {item.tier_name && (
                <Badge variant="outline" className="text-[10px] gap-1">
                  <Tag className="h-2.5 w-2.5" />{item.tier_name}
                </Badge>
              )}
              {item.original_price !== undefined && (
                <Badge variant="outline" className="text-[10px] line-through text-muted-foreground">
                  ₹{item.original_price}
                </Badge>
              )}
              {item.stock_warning && (
                <Badge variant="destructive" className="text-[10px] gap-1">
                  <AlertTriangle className="h-2.5 w-2.5" />{item.stock_warning}
                </Badge>
              )}
            </div>
          </div>
        );
      })}

      <Button variant="outline" size="sm" onClick={() => onAddItem(defaultAddType)} className="w-full">
        <Plus className="h-3.5 w-3.5 mr-1" /> Add Item
      </Button>
    </div>
  );
};
