import { useState, useEffect, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Wand2, Package } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { ProductClassificationReview, ClassifiedRow, ProductForClassification } from './ProductClassificationReview';

interface MissingItem {
  id: string;
  item_name: string;
  item_code: string | null;
  sub_category: string | null;
  generic_name: string | null;
  manufacturer: string | null;
  product_category_id: string | null;
}

type Step = 'select' | 'mapping' | 'updating';

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  clinicId: string;
}

export function AutoFixCategoriesDialog({ open, onOpenChange, clinicId }: Props) {
  const queryClient = useQueryClient();
  const [step, setStep] = useState<Step>('select');
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<MissingItem[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [updateProgress, setUpdateProgress] = useState({ done: 0, total: 0 });

  useEffect(() => {
    if (!open) {
      setStep('select');
      setItems([]);
      setSelected(new Set());
      return;
    }
    loadItems();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const loadItems = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('inventory_items')
        .select('id, item_name, item_code, sub_category, generic_name, manufacturer, product_category_id')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .or('product_category_id.is.null,sub_category.is.null')
        .order('item_name')
        .limit(2000);
      if (error) throw error;
      const list = (data || []) as MissingItem[];
      setItems(list);
      setSelected(new Set(list.map(i => i.id)));
    } catch (err: any) {
      toast.error(err.message || 'Failed to load products');
    } finally {
      setLoading(false);
    }
  };

  const toggle = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selected.size === items.length) setSelected(new Set());
    else setSelected(new Set(items.map(i => i.id)));
  };

  // Build per-product input for classification — name-only payload to the AI
  const productsForClassification: ProductForClassification[] = useMemo(() => {
    return items
      .filter(i => selected.has(i.id))
      .map(i => ({
        product_id: i.id,
        item_name: i.item_name,
        generic_name: i.generic_name,
      }));
  }, [items, selected]);

  const handleClassificationConfirm = async (rows: ClassifiedRow[]) => {
    setStep('updating');
    setUpdateProgress({ done: 0, total: rows.length });
    let updated = 0;
    let skipped = 0;
    let failed = 0;

    for (const row of rows) {
      if (!row.category_id && !row.subcategory_name) {
        skipped++;
        setUpdateProgress(p => ({ ...p, done: p.done + 1 }));
        continue;
      }

      const updatePayload: Record<string, any> = {};
      if (row.category_id) updatePayload.product_category_id = row.category_id;
      if (row.subcategory_name) updatePayload.sub_category = row.subcategory_name;

      const { error } = await supabase
        .from('inventory_items')
        .update(updatePayload as any)
        .eq('id', row.product_id)
        .eq('clinic_id', clinicId);

      if (error) {
        console.error('Update failed for', row.product_id, error);
        failed++;
      } else {
        updated++;
      }
      setUpdateProgress(p => ({ ...p, done: p.done + 1 }));
    }

    queryClient.invalidateQueries({ queryKey: ['master-products'] });
    queryClient.invalidateQueries({ queryKey: ['product-categories-lookup'] });

    toast.success(`Updated ${updated} product${updated === 1 ? '' : 's'}${skipped ? ` · ${skipped} skipped` : ''}${failed ? ` · ${failed} failed` : ''}`);
    onOpenChange(false);
  };

  const allSelected = items.length > 0 && selected.size === items.length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wand2 className="h-5 w-5 text-primary" />
            Auto-Fix Missing Categories
          </DialogTitle>
        </DialogHeader>

        {step === 'select' && (
          <div className="flex-1 overflow-hidden flex flex-col gap-4">
            {loading ? (
              <div className="py-12 text-center">
                <Loader2 className="h-10 w-10 animate-spin mx-auto text-primary mb-3" />
                <p className="text-sm text-muted-foreground">Scanning products…</p>
              </div>
            ) : items.length === 0 ? (
              <Alert>
                <Package className="h-4 w-4" />
                <AlertDescription>
                  All your products already have category and subcategory data. Nothing to fix!
                </AlertDescription>
              </Alert>
            ) : (
              <>
                <Alert>
                  <Wand2 className="h-4 w-4" />
                  <AlertDescription>
                    Found <strong>{items.length}</strong> product{items.length === 1 ? '' : 's'} missing category data.
                    AI will classify each product individually using its <strong>name</strong> (and <strong>generic name</strong> for medicines) as the only signal.
                  </AlertDescription>
                </Alert>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Checkbox checked={allSelected} onCheckedChange={toggleAll} />
                    <span className="text-sm font-medium">
                      {selected.size} / {items.length} selected
                    </span>
                  </div>
                </div>

                <ScrollArea className="flex-1 min-h-0 border rounded-lg">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10"></TableHead>
                        <TableHead>Product</TableHead>
                        <TableHead>Current Subcategory</TableHead>
                        <TableHead className="w-20">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.map(item => {
                        const missingCat = !item.product_category_id;
                        const missingSub = !item.sub_category;
                        return (
                          <TableRow key={item.id}>
                            <TableCell>
                              <Checkbox
                                checked={selected.has(item.id)}
                                onCheckedChange={() => toggle(item.id)}
                              />
                            </TableCell>
                            <TableCell>
                              <div className="font-medium text-sm">{item.item_name}</div>
                              {item.generic_name && (
                                <div className="text-xs text-muted-foreground">{item.generic_name}</div>
                              )}
                            </TableCell>
                            <TableCell className="text-sm">
                              {item.sub_category || <span className="text-muted-foreground italic">—</span>}
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col gap-1">
                                {missingCat && <Badge variant="outline" className="text-xs">No Cat</Badge>}
                                {missingSub && <Badge variant="outline" className="text-xs">No Sub</Badge>}
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </ScrollArea>

                <div className="flex justify-end gap-2 pt-2 border-t">
                  <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                  <Button
                    onClick={() => setStep('mapping')}
                    disabled={selected.size === 0}
                  >
                    <Wand2 className="h-4 w-4 mr-1" />
                    Classify {selected.size} by Name
                  </Button>
                </div>
              </>
            )}
          </div>
        )}

        {step === 'mapping' && (
          <ProductClassificationReview
            products={productsForClassification}
            clinicId={clinicId}
            onConfirm={handleClassificationConfirm}
            onCancel={() => setStep('select')}
          />
        )}

        {step === 'updating' && (
          <div className="py-12 text-center">
            <Loader2 className="h-10 w-10 animate-spin mx-auto text-primary mb-3" />
            <p className="text-lg font-medium mb-1">
              Updating products… {updateProgress.done} / {updateProgress.total}
            </p>
            <p className="text-sm text-muted-foreground">Please don't close this window</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
