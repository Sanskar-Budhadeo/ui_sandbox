import { useCallback, useEffect, useMemo, useState } from 'react';
import { Brain, CheckCircle2, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';

interface CoverageRow {
  table_name: string;
  total_rows: number;
  missing_rows: number;
  indexed_rows: number;
  last_indexed_at: string | null;
}

const TABLE_LABELS: Record<string, string> = {
  clinic_procedures: 'Clinic Procedures',
  drug_master: 'Drug Master (Generics)',
  drug_brands: 'Drug Brands',
  medications: 'Clinic Medications',
  lab_test_catalog: 'Lab Test Catalog',
  prescription_templates: 'Prescription Templates',
  inventory_items: 'Clinic Inventory',
};

export default function EmbeddingsCoverage() {
  const [rows, setRows] = useState<CoverageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.rpc('get_embedding_coverage' as any);
    if (error) {
      console.error('coverage load failed', error);
      toast.error('Could not load embeddings coverage');
    } else {
      setRows(((data as any[]) || []) as CoverageRow[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = useMemo(() => {
    const total = rows.reduce((s, r) => s + Number(r.total_rows || 0), 0);
    const missing = rows.reduce((s, r) => s + Number(r.missing_rows || 0), 0);
    const last = rows
      .map((r) => r.last_indexed_at)
      .filter(Boolean)
      .sort()
      .pop();
    return { total, missing, indexed: total - missing, last: last || null };
  }, [rows]);

  const runBackfill = async (tableName: string) => {
    setRunning(tableName);
    try {
      // Each invocation processes up to 100 pending rows; loop until clear.
      let processedTotal = 0;
      for (let i = 0; i < 20; i++) {
        const { data, error } = await supabase.functions.invoke('generate-embeddings', {
          body: { table_name: tableName, batch: true },
        });
        if (error) throw error;
        const processed = Number((data as any)?.processed || 0);
        processedTotal += processed;
        if (processed === 0) break;
      }
      toast.success(
        processedTotal > 0
          ? `Indexed ${processedTotal} record(s) in ${TABLE_LABELS[tableName] || tableName}`
          : `${TABLE_LABELS[tableName] || tableName} is already fully indexed`
      );
      await load();
    } catch (err: any) {
      console.error('backfill error', err);
      toast.error(err?.message || 'Embedding backfill failed');
    } finally {
      setRunning(null);
    }
  };

  const runAll = async () => {
    for (const r of rows) {
      if (Number(r.missing_rows) > 0) {
        await runBackfill(r.table_name);
      }
    }
  };

  const fmt = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'Never';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="sr-only">AI Embeddings Coverage</h1>
          <p className="text-body-sm text-muted-foreground">
            Vector index status for semantic search and prescription RAG matching.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={load} disabled={loading} className="gap-1.5">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button size="sm" onClick={runAll} disabled={!!running || totals.missing === 0} className="gap-1.5">
            {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Re-run embeddings
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-body-sm text-muted-foreground">Indexed rows</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-foreground">
              {totals.indexed}
              <span className="text-body-sm text-muted-foreground"> / {totals.total}</span>
            </p>
            <Progress value={totals.total ? (totals.indexed / totals.total) * 100 : 0} className="mt-2 h-2" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-body-sm text-muted-foreground">Missing vectors</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-foreground">{totals.missing}</p>
            <p className="text-body-xs text-muted-foreground mt-1">
              {totals.missing === 0 ? 'Semantic matching fully active' : 'Semantic matching partially active'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-body-sm text-muted-foreground">Last backfill</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-body-md font-medium text-foreground">{fmt(totals.last)}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-heading-sm">
            <Brain className="h-4 w-4 text-primary" /> Per-table coverage
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Table</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Indexed</TableHead>
                <TableHead className="text-right">Missing</TableHead>
                <TableHead>Last indexed</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                    <Loader2 className="h-4 w-4 animate-spin inline mr-2" /> Loading coverage…
                  </TableCell>
                </TableRow>
              )}
              {rows.map((r) => {
                const total = Number(r.total_rows || 0);
                const missing = Number(r.missing_rows || 0);
                const indexed = Number(r.indexed_rows || 0);
                return (
                  <TableRow key={r.table_name}>
                    <TableCell className="font-medium">{TABLE_LABELS[r.table_name] || r.table_name}</TableCell>
                    <TableCell className="text-right">{total}</TableCell>
                    <TableCell className="text-right">{indexed}</TableCell>
                    <TableCell className="text-right">
                      {missing === 0 ? (
                        <Badge variant="outline" className="gap-1">
                          <CheckCircle2 className="h-3 w-3 text-scoring-excellent" /> 0
                        </Badge>
                      ) : (
                        <Badge variant="destructive">{missing}</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-body-xs">{fmt(r.last_indexed_at)}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!!running || total === 0}
                        onClick={() => runBackfill(r.table_name)}
                        className="gap-1.5"
                      >
                        {running === r.table_name ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" />
                        )}
                        {missing > 0 ? 'Backfill' : 'Re-index'}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
