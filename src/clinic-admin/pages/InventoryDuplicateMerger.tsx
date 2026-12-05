import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, Sparkles, CheckCircle2, SkipForward } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { toast } from 'sonner';
import { MergeDuplicatesDialog, type Cluster } from '../components/inventory/MergeDuplicatesDialog';

export default function InventoryDuplicateMerger() {
  const { clinicId } = useClinicAdminAuth();
  const [scanning, setScanning] = useState(false);
  const [clusters, setClusters] = useState<Cluster[]>([]);
  const [resolved, setResolved] = useState<Set<string>>(new Set());
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [mergedCount, setMergedCount] = useState(0);
  const [skippedCount, setSkippedCount] = useState(0);
  const [itemCount, setItemCount] = useState(0);

  useEffect(() => {
    if (!clinicId) return;
    supabase
      .from('inventory_items')
      .select('id', { count: 'exact', head: true })
      .eq('clinic_id', clinicId)
      .then(({ count }) => setItemCount(count ?? 0));
  }, [clinicId]);

  const scan = async () => {
    if (!clinicId) return;
    setScanning(true);
    setClusters([]);
    setResolved(new Set());
    setSkipped(new Set());
    setMergedCount(0);
    setSkippedCount(0);
    try {
      const { data: items, error } = await supabase
        .from('inventory_items')
        .select('id, item_name, manufacturer, brand_id, pack_size, unit_of_measure, sku')
        .eq('clinic_id', clinicId);
      if (error) throw error;

      const payload = (items ?? []).map((i) => ({
        id: i.id,
        name: i.item_name,
        manufacturer: i.manufacturer,
        pack_size: i.pack_size,
        unit: i.unit_of_measure,
        sku: i.sku,
      }));

      const { data, error: fnErr } = await supabase.functions.invoke('detect-inventory-duplicates', {
        body: { items: payload },
      });
      if (fnErr) throw fnErr;

      const found = (data?.clusters ?? []) as Cluster[];
      setClusters(found);
      toast.success(found.length === 0 ? 'No duplicates detected' : `Found ${found.length} duplicate cluster${found.length > 1 ? 's' : ''}`);
    } catch (e: any) {
      toast.error(`Scan failed: ${e.message ?? e}`);
    } finally {
      setScanning(false);
    }
  };

  // Indices of clusters still pending review (not yet merged or skipped).
  const pendingIndices = useMemo(() => {
    return clusters
      .map((c, i) => ({ key: c.item_ids.join(','), i }))
      .filter(({ key }) => !resolved.has(key) && !skipped.has(key))
      .map(({ i }) => i);
  }, [clusters, resolved, skipped]);

  const queuePosition = useMemo(() => {
    if (activeIdx === null) return 0;
    const pos = pendingIndices.indexOf(activeIdx);
    return pos === -1 ? 0 : pos + 1;
  }, [activeIdx, pendingIndices]);

  const queueTotal = pendingIndices.length;
  const canNext = queuePosition > 0 && queuePosition < queueTotal;
  const canPrev = queuePosition > 1;

  const closeQueue = () => {
    setActiveIdx(null);
    if (mergedCount > 0 || skippedCount > 0) {
      toast.success(`Reviewed ${mergedCount + skippedCount} cluster${mergedCount + skippedCount === 1 ? '' : 's'} · ${mergedCount} merged · ${skippedCount} skipped`);
      setMergedCount(0);
      setSkippedCount(0);
    }
  };

  const advance = (currentIdx: number) => {
    // Pick the next pending cluster that is not the one we just resolved.
    const currentKey = clusters[currentIdx]?.item_ids.join(',') ?? '';
    const next = clusters.findIndex((c, i) => {
      const k = c.item_ids.join(',');
      return i !== currentIdx && k !== currentKey && !resolved.has(k) && !skipped.has(k);
    });
    if (next === -1) {
      closeQueue();
    } else {
      setActiveIdx(next);
    }
  };

  const handleMerged = () => {
    if (activeIdx === null) return;
    const idx = activeIdx;
    const key = clusters[idx].item_ids.join(',');
    setResolved((prev) => new Set(prev).add(key));
    setMergedCount((c) => c + 1);
    advance(idx);
  };

  const handleSkipped = () => {
    if (activeIdx === null) return;
    const idx = activeIdx;
    const key = clusters[idx].item_ids.join(',');
    setSkipped((prev) => new Set(prev).add(key));
    setSkippedCount((c) => c + 1);
    toast.message('Cluster skipped', { icon: <SkipForward className="h-4 w-4" /> });
    advance(idx);
  };

  const handlePrev = () => {
    if (activeIdx === null) return;
    const pos = pendingIndices.indexOf(activeIdx);
    if (pos > 0) setActiveIdx(pendingIndices[pos - 1]);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="sr-only">
          <Sparkles className="h-6 w-6 text-primary" />
          AI Duplicate Product Merger
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Find duplicate inventory products created by bulk uploads, then safely merge them while preserving every invoice, batch, and stock reference.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Scan Inventory</CardTitle>
          <CardDescription>
            {itemCount} products in this clinic. The AI will group likely duplicates (same name with typos, casing, spacing differences).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={scan} disabled={scanning || !clinicId}>
            {scanning ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Sparkles className="h-4 w-4 mr-2" />}
            {scanning ? 'Scanning…' : 'Run AI Scan'}
          </Button>
        </CardContent>
      </Card>

      {clusters.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Detected Duplicate Clusters</CardTitle>
            <CardDescription>
              {pendingIndices.length} pending · {resolved.size} resolved · {skipped.size} skipped · {clusters.length} total
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {clusters.map((c, i) => {
              const key = c.item_ids.join(',');
              const isResolved = resolved.has(key);
              return (
                <div
                  key={key}
                  className={`flex items-center justify-between p-3 border rounded-md ${isResolved ? 'opacity-50' : ''}`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{c.item_ids.length} items</Badge>
                      <Badge variant="secondary">{Math.round(c.confidence * 100)}% confidence</Badge>
                      {isResolved && <Badge className="bg-green-600"><CheckCircle2 className="h-3 w-3 mr-1" />Resolved</Badge>}
                    </div>
                    <p className="text-sm text-muted-foreground mt-1 truncate">{c.reason}</p>
                  </div>
                  <Button
                    size="sm"
                    variant={isResolved ? 'ghost' : 'default'}
                    onClick={() => {
                      setMergedCount(0);
                      setSkippedCount(0);
                      setActiveIdx(i);
                    }}
                    disabled={isResolved}
                  >
                    Review
                  </Button>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      <MergeDuplicatesDialog
        cluster={activeIdx !== null ? clusters[activeIdx] : null}
        open={activeIdx !== null}
        onClose={closeQueue}
        onMerged={handleMerged}
        onSkipped={handleSkipped}
        position={queuePosition || undefined}
        total={queueTotal || undefined}
        canPrev={canPrev}
        canNext={canNext}
        onPrev={handlePrev}
      />
    </div>
  );
}
