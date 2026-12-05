import { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Checkbox } from '@/components/ui/checkbox';
import { Loader2, Sparkles, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface ProductForClassification {
  product_id: string;
  item_name: string;
  generic_name?: string | null;
}

export interface ClassifiedRow {
  product_id: string;
  item_name: string;
  category_id: string | null;
  subcategory_id: string | null;
  category_name: string | null;
  subcategory_name: string | null;
  confidence: number;
}

interface CategoryRow {
  id: string;
  category_name: string;
  parent_id: string | null;
  level: number;
  clinic_id: string | null;
}

interface Props {
  products: ProductForClassification[];
  clinicId: string;
  onConfirm: (rows: ClassifiedRow[]) => void;
  onCancel: () => void;
}

export function ProductClassificationReview({ products, clinicId, onConfirm, onCancel }: Props) {
  const [loading, setLoading] = useState(true);
  const [allCategories, setAllCategories] = useState<CategoryRow[]>([]);
  const [classifications, setClassifications] = useState<Map<string, ClassifiedRow>>(new Map());
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // Map subcategory id -> parent category info
  const catById = useMemo(() => {
    const m = new Map<string, CategoryRow>();
    allCategories.forEach(c => m.set(c.id, c));
    return m;
  }, [allCategories]);

  // Subcategories grouped by parent category for the dropdown
  const subcategoryOptions = useMemo(() => {
    const subs = allCategories.filter(c => c.parent_id);
    // Group: parentName -> [{id, name, scope}]
    const groups = new Map<string, { parent: CategoryRow; items: CategoryRow[] }>();
    subs.forEach(s => {
      const parent = s.parent_id ? catById.get(s.parent_id) : null;
      if (!parent) return;
      const key = parent.id;
      if (!groups.has(key)) groups.set(key, { parent, items: [] });
      groups.get(key)!.items.push(s);
    });
    // Sort groups by parent name
    return Array.from(groups.values()).sort((a, b) =>
      a.parent.category_name.localeCompare(b.parent.category_name)
    );
  }, [allCategories, catById]);

  const runClassification = async (subset?: ProductForClassification[]) => {
    const targets = subset && subset.length > 0 ? subset : products;
    if (targets.length === 0) return;
    setLoading(true);
    try {
      const { data: cats } = await supabase
        .from('product_categories' as any)
        .select('id, category_name, parent_id, level, clinic_id')
        .or(`clinic_id.eq.${clinicId},clinic_id.is.null`)
        .eq('is_active', true);
      setAllCategories((cats || []) as unknown as CategoryRow[]);

      const { data, error } = await supabase.functions.invoke('ai-map-categories', {
        body: {
          clinic_id: clinicId,
          table: 'product_categories',
          mode: 'classify_products',
          products: targets,
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      const results: ClassifiedRow[] = (data?.results || []).map((r: any) => {
        const p = targets.find(x => x.product_id === r.product_id);
        // Prefer parent_category_id from edge fn response
        const catId = r.parent_category_id || r.category_id || null;
        const catName = r.parent_category_name || r.category_name || null;
        return {
          product_id: r.product_id,
          item_name: p?.item_name || '',
          category_id: catId,
          subcategory_id: r.subcategory_id,
          category_name: catName,
          subcategory_name: r.subcategory_name,
          confidence: r.confidence || 0,
        };
      });

      setClassifications(prev => {
        const next = new Map(prev);
        results.forEach(r => next.set(r.product_id, r));
        return next;
      });
      setSelected(prev => {
        const next = new Set(prev);
        results.forEach(r => next.add(r.product_id));
        return next;
      });
    } catch (err: any) {
      console.error('Product classification failed:', err);
      toast.error(err.message || 'AI classification failed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runClassification();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setSubcategory = (productId: string, subId: string | null) => {
    setClassifications(prev => {
      const next = new Map(prev);
      const cur = next.get(productId);
      if (!cur) return prev;
      if (!subId) {
        next.set(productId, {
          ...cur,
          subcategory_id: null,
          subcategory_name: null,
          category_id: null,
          category_name: null,
        });
        return next;
      }
      const sub = catById.get(subId);
      if (!sub) return prev;
      const parent = sub.parent_id ? catById.get(sub.parent_id) : null;
      next.set(productId, {
        ...cur,
        subcategory_id: subId,
        subcategory_name: sub.category_name,
        category_id: parent?.id || null,
        category_name: parent?.category_name || null,
      });
      return next;
    });
  };

  const toggle = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const acceptAllHighConfidence = () => {
    const ids = Array.from(classifications.values())
      .filter(r => r.confidence >= 0.85 && r.subcategory_id)
      .map(r => r.product_id);
    setSelected(new Set(ids));
    toast.success(`Selected ${ids.length} high-confidence rows`);
  };

  const rerunSelected = () => {
    const ids = Array.from(selected);
    const subset = products.filter(p => ids.includes(p.product_id));
    if (subset.length === 0) {
      toast.info('No products selected to re-run');
      return;
    }
    runClassification(subset);
  };

  const stats = useMemo(() => {
    let high = 0, mid = 0, low = 0;
    classifications.forEach(r => {
      if (!r.subcategory_id && !r.category_id) low++;
      else if (r.confidence >= 0.85) high++;
      else if (r.confidence >= 0.5) mid++;
      else low++;
    });
    return { high, mid, low, total: classifications.size };
  }, [classifications]);

  const handleConfirm = () => {
    const rows = Array.from(classifications.values()).filter(r => selected.has(r.product_id));
    if (rows.length === 0) {
      toast.info('No products selected');
      return;
    }
    onConfirm(rows);
  };

  const allSelected = classifications.size > 0 && selected.size === classifications.size;
  const toggleAll = () => {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(Array.from(classifications.keys())));
  };

  if (loading && classifications.size === 0) {
    return (
      <div className="py-12 text-center">
        <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary mb-4" />
        <p className="text-lg font-medium mb-1">Classifying {products.length} products by name…</p>
        <p className="text-sm text-muted-foreground">AI is analyzing each product's name individually.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 flex-1 overflow-hidden flex flex-col">
      <Alert>
        <Sparkles className="h-4 w-4" />
        <AlertDescription>
          Classified <strong>{stats.total}</strong> product{stats.total === 1 ? '' : 's'} ·{' '}
          <span className="text-scoring-excellent">✓ {stats.high} high confidence</span> ·{' '}
          <span className="text-scoring-average">~ {stats.mid} medium</span> ·{' '}
          <span className="text-scoring-poor">⚠ {stats.low} low / unmatched</span>
        </AlertDescription>
      </Alert>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Checkbox checked={allSelected} onCheckedChange={toggleAll} />
          <span className="text-sm font-medium">{selected.size} / {classifications.size} selected</span>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={acceptAllHighConfidence} disabled={loading}>
            <CheckCircle2 className="h-4 w-4 mr-1" /> Select high confidence
          </Button>
          <Button variant="outline" size="sm" onClick={rerunSelected} disabled={loading || selected.size === 0}>
            <RefreshCw className={`h-4 w-4 mr-1 ${loading ? 'animate-spin' : ''}`} /> Re-run AI for selected
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10"></TableHead>
              <TableHead>Product</TableHead>
              <TableHead>Sub-Category (Category derived)</TableHead>
              <TableHead className="w-24">Confidence</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from(classifications.values()).map(row => {
              const product = products.find(p => p.product_id === row.product_id);
              const conf = row.confidence;

              return (
                <TableRow key={row.product_id}>
                  <TableCell>
                    <Checkbox
                      checked={selected.has(row.product_id)}
                      onCheckedChange={() => toggle(row.product_id)}
                    />
                  </TableCell>
                  <TableCell>
                    <div className="font-medium text-sm">{row.item_name}</div>
                    {product?.generic_name && (
                      <div className="text-xs text-muted-foreground">{product.generic_name}</div>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <Select
                        value={row.subcategory_id || '__none__'}
                        onValueChange={(val) =>
                          setSubcategory(row.product_id, val === '__none__' ? null : val)
                        }
                      >
                        <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Pick sub-category" /></SelectTrigger>
                        <SelectContent className="max-h-72">
                          <SelectItem value="__none__">— None —</SelectItem>
                          {subcategoryOptions.map(group => (
                            <div key={group.parent.id}>
                              <div className="px-2 py-1 text-[10px] font-semibold uppercase text-muted-foreground bg-muted/50">
                                {group.parent.category_name}
                              </div>
                              {group.items.map(s => (
                                <SelectItem key={s.id} value={s.id} className="text-xs">
                                  {s.category_name} {s.clinic_id ? '' : '· global'}
                                </SelectItem>
                              ))}
                            </div>
                          ))}
                        </SelectContent>
                      </Select>
                      <div className="text-[10px] text-muted-foreground pl-1">
                        Category: <span className="font-medium text-foreground">{row.category_name || '—'}</span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    {!row.subcategory_id && !row.category_id ? (
                      <span className="text-xs text-scoring-poor flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> none
                      </span>
                    ) : conf >= 0.85 ? (
                      <span className="text-xs text-scoring-excellent flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" /> {(conf * 100).toFixed(0)}%
                      </span>
                    ) : (
                      <span className="text-xs text-scoring-average flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> {(conf * 100).toFixed(0)}%
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </ScrollArea>

      <div className="flex justify-end gap-2 pt-2 border-t">
        <Button variant="outline" onClick={onCancel} disabled={loading}>Cancel</Button>
        <Button onClick={handleConfirm} disabled={loading || selected.size === 0}>
          Apply to {selected.size} product{selected.size === 1 ? '' : 's'} →
        </Button>
      </div>
    </div>
  );
}
