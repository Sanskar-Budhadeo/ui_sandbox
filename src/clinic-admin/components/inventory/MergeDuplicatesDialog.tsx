import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Loader2, ArrowRight, ArrowLeft, AlertTriangle, SkipForward, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface Cluster {
  confidence: number;
  reason: string;
  item_ids: string[];
}

interface PreviewItem {
  id: string;
  item_name: string;
  manufacturer: string | null;
  pack_size: number | null;
  unit_of_measure: string | null;
  sku: string | null;
  current_stock: number | null;
  mrp: number;
  created_at: string;
  ref_counts: Record<string, number>;
  total_refs: number;
}

interface Props {
  cluster: Cluster | null;
  open: boolean;
  onClose: () => void;
  onMerged: () => void;
  onSkipped: () => void;
  /** 1-based position within the review queue, e.g. 3 of 27 */
  position?: number;
  total?: number;
  canPrev?: boolean;
  canNext?: boolean;
  onPrev?: () => void;
}

export function MergeDuplicatesDialog({ cluster, open, onClose, onMerged, onSkipped, position, total, canPrev, canNext, onPrev }: Props) {
  const [loading, setLoading] = useState(false);
  const [merging, setMerging] = useState(false);
  const [items, setItems] = useState<PreviewItem[]>([]);
  const [keeperId, setKeeperId] = useState<string>('');

  useEffect(() => {
    if (!cluster || !open) return;
    setItems([]);
    setKeeperId('');
    setLoading(true);
    supabase.functions
      .invoke('inventory-merge-preview', { body: { item_ids: cluster.item_ids } })
      .then(({ data, error }) => {
        if (error) {
          toast.error(`Preview failed: ${error.message}`);
          return;
        }
        setItems(data?.items ?? []);
        setKeeperId(data?.suggested_keeper_id ?? cluster.item_ids[0]);
      })
      .finally(() => setLoading(false));
  }, [cluster, open]);

  const handleMerge = async () => {
    if (!cluster || !keeperId) return;
    const victims = cluster.item_ids.filter((id) => id !== keeperId);
    if (victims.length === 0) {
      toast.error('Pick a keeper different from at least one duplicate');
      return;
    }
    setMerging(true);
    const { data, error } = await supabase.rpc('merge_inventory_items', {
      p_keeper_id: keeperId,
      p_victim_ids: victims,
    });
    setMerging(false);
    if (error) {
      toast.error(`Merge failed: ${error.message}`);
      return;
    }
    const relinked = (data as any)?.relinked_counts ?? {};
    const total = Object.values(relinked).reduce((a: number, b: any) => a + (b ?? 0), 0);
    toast.success(`Merged ${victims.length} duplicate${victims.length > 1 ? 's' : ''}. Re-linked ${total} reference${total === 1 ? '' : 's'}.`);
    onMerged();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <div className="flex items-center justify-between gap-3">
            <DialogTitle>Merge Duplicate Products</DialogTitle>
            {position && total ? (
              <Badge variant="secondary" className="shrink-0">Reviewing {position} of {total}</Badge>
            ) : null}
          </div>
          {position && total ? (
            <Progress value={(position / total) * 100} className="h-1 mt-2" />
          ) : null}
          <DialogDescription>
            {cluster && (
              <span>
                AI confidence: <Badge variant="outline">{Math.round(cluster.confidence * 100)}%</Badge> — {cluster.reason}
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            <div className="rounded-md border bg-amber-50 dark:bg-amber-950/30 p-3 flex gap-2 text-sm">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <span>Select the product to keep. All references in invoices, batches, stock, and 28 other tables will be re-pointed to it. Other rows will be deleted permanently.</span>
            </div>

            <RadioGroup value={keeperId} onValueChange={setKeeperId} className="space-y-2 max-h-[50vh] overflow-y-auto">
              {items.map((it) => (
                <Label
                  key={it.id}
                  htmlFor={it.id}
                  className={`flex items-start gap-3 p-3 rounded-md border cursor-pointer hover:bg-muted/50 ${keeperId === it.id ? 'border-primary bg-primary/5' : ''}`}
                >
                  <RadioGroupItem value={it.id} id={it.id} className="mt-1" />
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium">{it.item_name}</span>
                      {it.manufacturer && <span className="text-xs text-muted-foreground">• {it.manufacturer}</span>}
                      {it.pack_size && <Badge variant="secondary" className="text-xs">Pack {it.pack_size}{it.unit_of_measure ? ` ${it.unit_of_measure}` : ''}</Badge>}
                      {it.sku && <Badge variant="outline" className="text-xs">SKU {it.sku}</Badge>}
                    </div>
                    <div className="flex gap-3 text-xs text-muted-foreground flex-wrap">
                      <span>Stock: <strong>{it.current_stock ?? 0}</strong></span>
                      <span>MRP: ₹{it.mrp}</span>
                      <span>Invoices: <strong>{it.ref_counts.invoice_items ?? 0}</strong></span>
                      <span>Batches: <strong>{it.ref_counts.stock_batches ?? 0}</strong></span>
                      <span>GRN: <strong>{it.ref_counts.grn_items ?? 0}</strong></span>
                      <span>Txns: <strong>{it.ref_counts.stock_transactions ?? 0}</strong></span>
                      <span>Total refs: <strong>{it.total_refs}</strong></span>
                      <span>Created: {new Date(it.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                </Label>
              ))}
            </RadioGroup>
          </>
        )}

        <DialogFooter className="gap-2 sm:justify-between">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={onPrev} disabled={merging || !canPrev}>
              <ArrowLeft className="h-4 w-4 mr-1" /> Previous
            </Button>
            <Button variant="ghost" size="sm" onClick={onClose} disabled={merging}>
              <X className="h-4 w-4 mr-1" /> Close
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={onSkipped} disabled={merging}>
              <SkipForward className="h-4 w-4 mr-1" />
              {canNext ? 'Skip & Next' : 'Skip'}
            </Button>
            <Button onClick={handleMerge} disabled={merging || loading || !keeperId}>
              {merging ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <ArrowRight className="h-4 w-4 mr-2" />}
              {canNext ? 'Merge & Next' : 'Merge into selected'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
