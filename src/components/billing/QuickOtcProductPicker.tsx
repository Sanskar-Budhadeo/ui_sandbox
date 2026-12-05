import React, { useState, useEffect, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Search, Loader2, Pill, Package, AlertCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

export interface OtcProductOption {
  id: string;
  item_name: string;
  item_category: string;
  selling_price: number;
  mrp?: number;
  current_stock: number;
  gst_percent?: number;
  hsn_code?: string;
  sku?: string;
  barcode?: string;
}

interface QuickOtcProductPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clinicId: string;
  branchId?: string | null;
  onSelectProduct: (product: OtcProductOption) => void;
  selectedIds?: string[];
}

export const QuickOtcProductPicker: React.FC<QuickOtcProductPickerProps> = ({
  open,
  onOpenChange,
  clinicId,
  branchId,
  onSelectProduct,
  selectedIds = [],
}) => {
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<OtcProductOption[]>([]);

  useEffect(() => {
    if (!open || !clinicId) return;
    let active = true;
    setLoading(true);

    const fetchProducts = async () => {
      try {
        let q = supabase
          .from('inventory_items')
          .select('id, item_name, item_category, selling_price, mrp, current_stock, gst_percent, hsn_code, sku, barcode')
          .eq('clinic_id', clinicId)
          .eq('is_active', true)
          .order('item_name')
          .limit(100);

        if (branchId) {
          q = q.or(`branch_id.eq.${branchId},branch_id.is.null`);
        }

        const { data, error } = await q;
        if (error) throw error;
        if (active && data) {
          setItems(
            data.map((d: any) => ({
              id: d.id,
              item_name: d.item_name,
              item_category: d.item_category || 'General',
              selling_price: Number(d.selling_price || d.mrp || 0),
              mrp: d.mrp ? Number(d.mrp) : undefined,
              current_stock: Number(d.current_stock || 0),
              gst_percent: d.gst_percent != null ? Number(d.gst_percent) : 12,
              hsn_code: d.hsn_code || undefined,
              sku: d.sku || undefined,
              barcode: d.barcode || undefined,
            }))
          );
        }
      } catch (err) {
        console.error('Failed to load inventory for OTC picker:', err);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchProducts();
    return () => {
      active = false;
    };
  }, [open, clinicId, branchId]);

  const filteredItems = useMemo(() => {
    if (!search.trim()) return items;
    const term = search.toLowerCase().trim();
    return items.filter(
      (item) =>
        item.item_name.toLowerCase().includes(term) ||
        (item.sku && item.sku.toLowerCase().includes(term)) ||
        (item.barcode && item.barcode.toLowerCase().includes(term)) ||
        item.item_category.toLowerCase().includes(term)
    );
  }, [items, search]);

  const handlePick = (item: OtcProductOption) => {
    onSelectProduct(item);
    onOpenChange(false);
    setSearch('');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden">
        <DialogHeader className="px-5 pt-4 pb-2 border-b">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center">
              <Pill className="w-4 h-4" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold">
                Add OTC Medicine / Product
              </DialogTitle>
              <DialogDescription className="text-xs">
                Select from clinic inventory to add to this bill.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="px-5 py-3 border-b bg-muted/20">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by medicine, product name, barcode, SKU…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 text-xs h-9"
              autoFocus
            />
          </div>
        </div>

        <div className="max-h-[320px] overflow-y-auto p-3 space-y-1.5 divide-y divide-border/40">
          {loading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="text-center py-8 text-xs text-muted-foreground space-y-1">
              <Package className="w-6 h-6 mx-auto opacity-40 mb-1" />
              <p>No active medicines or products match your search.</p>
            </div>
          ) : (
            filteredItems.map((item) => {
              const alreadyAdded = selectedIds.includes(item.id);
              const outOfStock = item.current_stock <= 0;

              return (
                <div
                  key={item.id}
                  onClick={() => handlePick(item)}
                  className={`flex items-center justify-between p-2.5 rounded-lg cursor-pointer transition-colors pt-2.5 ${
                    alreadyAdded
                      ? 'bg-primary/5 hover:bg-primary/10 border border-primary/20'
                      : 'hover:bg-muted/60'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <div className="font-medium text-xs text-foreground truncate flex items-center gap-1.5">
                      <span>{item.item_name}</span>
                      {alreadyAdded && (
                        <Badge variant="outline" className="text-[10px] px-1 py-0 h-4">
                          In Cart
                        </Badge>
                      )}
                    </div>
                    <div className="text-[11px] text-muted-foreground flex items-center gap-2 mt-0.5">
                      <span>{item.item_category}</span>
                      <span>·</span>
                      <span className={outOfStock ? 'text-destructive font-medium' : ''}>
                        Stock: {item.current_stock}
                      </span>
                      {item.gst_percent != null && (
                        <>
                          <span>·</span>
                          <span>GST {item.gst_percent}%</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-xs font-semibold text-foreground">
                      ₹{item.selling_price.toFixed(2)}
                    </div>
                    {item.mrp && item.mrp > item.selling_price && (
                      <div className="text-[10px] text-muted-foreground line-through">
                        MRP ₹{item.mrp.toFixed(2)}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
