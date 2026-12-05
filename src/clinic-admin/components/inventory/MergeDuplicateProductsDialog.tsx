import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Loader2, GitMerge, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

interface Item {
  id: string;
  item_name: string;
  item_code: string | null;
  current_stock: number | null;
  created_at: string;
  mrp: number | null;
  selling_price: number | null;
}
interface Group {
  key: string;
  name: string;
  rows: Item[];
  keeperId: string;
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  clinicId: string;
  onMerged?: () => void;
}

export function MergeDuplicateProductsDialog({ open, onOpenChange, clinicId, onMerged }: Props) {
  const [loading, setLoading] = useState(false);
  const [groups, setGroups] = useState<Group[]>([]);
  const [merging, setMerging] = useState(false);

  useEffect(() => {
    if (!open) return;
    void scan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, clinicId]);

  const scan = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('inventory_items')
      .select('id, item_name, item_code, current_stock, created_at, mrp, selling_price')
      .eq('clinic_id', clinicId)
      .eq('is_active', true)
      .order('created_at', { ascending: true });
    if (error) {
      toast.error('Could not load products');
      setLoading(false);
      return;
    }
    const byKey: Record<string, Item[]> = {};
    (data || []).forEach((it: any) => {
      const key = (it.item_name || '').trim().toLowerCase();
      if (!key) return;
      (byKey[key] ||= []).push(it as Item);
    });
    const dupGroups: Group[] = Object.entries(byKey)
      .filter(([, rows]) => rows.length > 1)
      .map(([key, rows]) => ({
        key,
        name: rows[0].item_name,
        rows,
        // Default keeper = the one with most stock; tie-break on oldest
        keeperId: [...rows].sort((a, b) => {
          const sa = Number(a.current_stock || 0);
          const sb = Number(b.current_stock || 0);
          if (sa !== sb) return sb - sa;
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        })[0].id,
      }));
    setGroups(dupGroups);
    setLoading(false);
  };

  const mergeGroup = async (g: Group) => {
    const losers = g.rows.filter(r => r.id !== g.keeperId).map(r => r.id);
    if (losers.length === 0) return { ok: true };

    // Re-point known references. Errors on individual tables are tolerated (table may not exist or no rows).
    const repoint = async (table: string, column: string) => {
      try {
        await supabase.from(table as any).update({ [column]: g.keeperId }).in(column, losers);
      } catch (e) {
        console.warn(`repoint ${table}.${column} failed`, e);
      }
    };
    await repoint('invoice_items', 'inventory_item_id');
    await repoint('stock_batches', 'inventory_item_id');
    await repoint('stock_transactions', 'inventory_item_id');
    await repoint('stock_consumption', 'inventory_item_id');
    await repoint('stock_issues', 'inventory_item_id');
    await repoint('grn_items', 'inventory_item_id');
    await repoint('procedure_consumables', 'inventory_item_id');

    // Soft-delete losers
    const { error: delErr } = await supabase
      .from('inventory_items')
      .update({ is_active: false })
      .in('id', losers);
    if (delErr) return { ok: false, error: delErr.message };
    return { ok: true };
  };

  const handleMergeOne = async (g: Group) => {
    setMerging(true);
    const res = await mergeGroup(g);
    setMerging(false);
    if (!res.ok) { toast.error(`Failed: ${res.error}`); return; }
    toast.success(`Merged "${g.name}" — kept 1, archived ${g.rows.length - 1}`);
    onMerged?.();
    void scan();
  };

  const handleMergeAll = async () => {
    if (!confirm(`Auto-merge all ${groups.length} duplicate group(s)? Keeper = row with most stock (oldest on tie). Other rows are archived.`)) return;
    setMerging(true);
    let ok = 0, fail = 0;
    for (const g of groups) {
      const res = await mergeGroup(g);
      if (res.ok) ok++; else fail++;
    }
    setMerging(false);
    toast.success(`Merged ${ok} group(s)${fail ? `, ${fail} failed` : ''}`);
    onMerged?.();
    void scan();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GitMerge className="h-5 w-5" /> Find & Merge Duplicate Products
          </DialogTitle>
          <DialogDescription>
            Groups products with identical names (case-insensitive). The keeper inherits all invoice, stock and consumable history; the rest are archived (soft-deleted).
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between py-2 border-b">
          <div className="text-sm">
            {loading ? 'Scanning…' : (
              <>
                <Badge variant={groups.length > 0 ? 'destructive' : 'secondary'} className="mr-2">
                  {groups.length} duplicate group{groups.length === 1 ? '' : 's'}
                </Badge>
                {groups.length === 0 && <span className="text-muted-foreground inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5 text-green-600" /> No duplicates found.</span>}
              </>
            )}
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={scan} disabled={loading || merging}>Rescan</Button>
            <Button size="sm" onClick={handleMergeAll} disabled={loading || merging || groups.length === 0}>
              {merging ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <GitMerge className="h-4 w-4 mr-1" />}
              Auto-merge all
            </Button>
          </div>
        </div>

        <ScrollArea className="flex-1 min-h-0 -mx-2 px-2">
          {loading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : (
            <div className="space-y-4 py-3">
              {groups.map(g => (
                <Card key={g.key}>
                  <CardContent className="pt-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="font-medium flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-amber-500" />
                        {g.name}
                        <Badge variant="outline" className="ml-2 text-xs">{g.rows.length} copies</Badge>
                      </div>
                      <Button size="sm" variant="outline" disabled={merging} onClick={() => handleMergeOne(g)}>
                        Merge this group
                      </Button>
                    </div>
                    <RadioGroup
                      value={g.keeperId}
                      onValueChange={(v) => setGroups(prev => prev.map(x => x.key === g.key ? { ...x, keeperId: v } : x))}
                      className="space-y-1"
                    >
                      {g.rows.map(r => (
                        <Label key={r.id} className="flex items-center gap-3 text-xs p-2 rounded hover:bg-muted/50 cursor-pointer">
                          <RadioGroupItem value={r.id} />
                          <span className="flex-1">
                            <span className="font-mono">{r.item_code || '—'}</span>
                            <span className="mx-2 text-muted-foreground">·</span>
                            Stock: <strong>{Number(r.current_stock || 0)}</strong>
                            <span className="mx-2 text-muted-foreground">·</span>
                            MRP: ₹{r.mrp ?? '—'}
                            <span className="mx-2 text-muted-foreground">·</span>
                            <span className="text-muted-foreground">created {new Date(r.created_at).toLocaleDateString()}</span>
                          </span>
                          {r.id === g.keeperId && <Badge className="ml-auto">Keeper</Badge>}
                        </Label>
                      ))}
                    </RadioGroup>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </ScrollArea>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
