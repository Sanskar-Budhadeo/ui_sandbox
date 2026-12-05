/**
 * Compact Line Item Row
 * Shows: Name · Qty · Price · Total + overflow menu for Disc%, Tax%, Sold By, etc.
 */
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Trash2, MoreHorizontal, AlertTriangle, Tag, User, Package, Pencil, Lock, Check } from 'lucide-react';
import { BillingLineItem } from './types';

interface StaffOption {
  id: string;
  name: string;
}

interface CompactLineItemProps {
  item: BillingLineItem;
  onRemove: (uid: string) => void;
  onFieldChange: (uid: string, field: keyof BillingLineItem, value: any) => void;
  staffOptions?: StaffOption[];
}

const RETAIL_TYPES = ['product', 'medicine', 'consumable'];

export const CompactLineItem: React.FC<CompactLineItemProps> = ({
  item,
  onRemove,
  onFieldChange,
  staffOptions = [],
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [editingPrice, setEditingPrice] = useState(false);
  const priceLocked = item.price_editable === false;

  if (!item.ref_id && !item.item_name?.trim()) return null;

  const typeLabel: Record<string, string> = {
    consultation: 'Consult',
    procedure: 'Procedure',
    lab_test: 'Lab',
    service: 'Service',
    product: 'Product',
    medicine: 'Medicine',
    voucher: 'Voucher',
  };

  const isRetailItem = RETAIL_TYPES.includes(item.item_type);
  const soldByStaff = staffOptions.find(s => s.id === item.sold_by);

  return (
    <div className="group flex flex-wrap items-center gap-x-2 gap-y-1 py-2 px-2 rounded-md hover:bg-muted/30 transition-colors border-b border-border/50 last:border-0">
      {/* Name + Type badge (own row so controls never squeeze it) */}
      <div className="basis-full min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-sm font-medium truncate" title={item.item_name}>{item.item_name}</span>
          <Badge variant="outline" className="text-[10px] px-1.5 py-0 shrink-0 text-muted-foreground">
            {typeLabel[item.item_type] || item.item_type}
          </Badge>
        </div>
        {/* Badges row */}
        <div className="flex gap-1 mt-0.5 flex-wrap">
          {item.package_name && (
            <Badge variant="outline" className="text-[9px] px-1 py-0 gap-0.5 max-w-full truncate bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-900/20 dark:text-teal-300 dark:border-teal-800">
              <Package className="h-2 w-2" />{item.package_name}
            </Badge>
          )}
          {item.tier_name && (
            <Badge variant="outline" className="text-[9px] px-1 py-0 gap-0.5">
              <Tag className="h-2 w-2" />{item.tier_name}
            </Badge>
          )}
          {item.discount_percent > 0 && (
            <Badge variant="secondary" className="text-[9px] px-1 py-0">
              -{item.discount_percent}%
            </Badge>
          )}
          {soldByStaff && (
            <Badge variant="outline" className="text-[9px] px-1 py-0 gap-0.5">
              <User className="h-2 w-2" />{soldByStaff.name}
            </Badge>
          )}
          {item.stock_warning && (
            <Badge variant="destructive" className="text-[9px] px-1 py-0 gap-0.5">
              <AlertTriangle className="h-2 w-2" />{item.stock_warning}
            </Badge>
          )}
        </div>
      </div>

      {/* Qty */}
      <Input
        type="number"
        min={1}
        value={item.quantity}
        onChange={(e) => onFieldChange(item.uid, 'quantity', Number(e.target.value))}
        className="h-7 w-14 text-xs text-center px-1 ml-auto"
      />

      {/* Price */}
      <div className="w-28 flex items-center justify-end gap-1">
        {editingPrice && !priceLocked ? (
          <>
            <Input autoFocus type="number" min={0} value={item.unit_price}
              onChange={(e) => onFieldChange(item.uid, 'unit_price', Math.max(0, Number(e.target.value)))}
              onKeyDown={(e) => { if (e.key === 'Enter') setEditingPrice(false); }}
              className="h-7 w-20 text-xs text-right px-1" aria-label="Edit price" />
            <Button type="button" variant="ghost" size="icon" className="h-6 w-6" aria-label="Done" onClick={() => setEditingPrice(false)}>
              <Check className="h-3.5 w-3.5" />
            </Button>
          </>
        ) : (<>
      <div className="text-right">
        {item.discount_percent > 0 ? (
          <div className="flex flex-col items-end">
            <span className="text-xs font-medium text-scoring-excellent">
              ₹{Math.round(item.unit_price * (1 - item.discount_percent / 100)).toLocaleString()}
            </span>
            <span className="text-[10px] text-muted-foreground line-through">
              ₹{item.unit_price.toLocaleString()}
            </span>
          </div>
        ) : (
          <div className="flex flex-col items-end">
            <span className="text-xs text-muted-foreground">₹{item.unit_price.toLocaleString()}</span>
            {item.original_price !== undefined && item.original_price !== item.unit_price && (
              <span className="text-[10px] text-muted-foreground line-through">₹{item.original_price.toLocaleString()}</span>
            )}
          </div>
        )}
      </div>
        {priceLocked ? (
          <span title="Fixed price (set in service master)" className="text-muted-foreground"><Lock className="h-3 w-3" /></span>
        ) : (
          <Button type="button" variant="ghost" size="icon" className="h-6 w-6" aria-label="Edit price" title="Edit price" onClick={() => setEditingPrice(true)}>
            <Pencil className="h-3 w-3" />
          </Button>
        )}
        </>)}
      </div>

      {/* Total */}
      <span className="w-20 text-right text-sm font-semibold">₹{item.total_amount.toFixed(0)}</span>

      {/* Overflow menu */}
      <Popover open={showAdvanced} onOpenChange={setShowAdvanced}>
        <PopoverTrigger asChild>
          <Button aria-label="More options"
            variant="ghost"
            size="icon"
            className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <MoreHorizontal className="h-3.5 w-3.5" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-56 p-3 space-y-3" align="end">
          <div className="space-y-1.5">
            <Label className="text-[10px] text-muted-foreground">Unit Price</Label>
            <Input
              type="number"
              min={0}
              value={item.unit_price}
              disabled={priceLocked}
              onChange={(e) => onFieldChange(item.uid, 'unit_price', Number(e.target.value))}
              className="h-7 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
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
            <div className="space-y-1">
              <Label className="text-[10px] text-muted-foreground">Tax %</Label>
              <Input
                type="number"
                min={0}
                value={item.tax_percent}
                onChange={(e) => onFieldChange(item.uid, 'tax_percent', Number(e.target.value))}
                className="h-7 text-xs"
              />
            </div>
          </div>

          {/* Sold By — only for retail items */}
          {staffOptions.length > 0 && (
            <div className="space-y-1">
              <Label className="text-[10px] text-muted-foreground">Sold By</Label>
              <Select
                value={item.sold_by || 'none'}
                onValueChange={(v) => onFieldChange(item.uid, 'sold_by', v === 'none' ? undefined : v)}
              >
                <SelectTrigger className="h-7 text-xs">
                  <SelectValue placeholder="Select staff" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {staffOptions.map(s => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <Button
            variant="destructive"
            size="sm"
            className="w-full h-7 text-xs"
            onClick={() => { onRemove(item.uid); setShowAdvanced(false); }}
          >
            <Trash2 className="h-3 w-3 mr-1" /> Remove Item
          </Button>
        </PopoverContent>
      </Popover>

      {/* Quick delete on hover */}
      <Button
        variant="ghost"
        size="icon"
        className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
        onClick={() => onRemove(item.uid)}
      >
        <Trash2 className="h-3 w-3 text-destructive" />
      </Button>
    </div>
  );
};
