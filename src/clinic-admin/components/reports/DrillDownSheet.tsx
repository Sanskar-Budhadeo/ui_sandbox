import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Download, ExternalLink, Inbox } from 'lucide-react';
import { format } from 'date-fns';
import { fetchDrillData, fmtMoney } from './drillDownFetchers';
import { StatusBadge } from './statusBadge';
import type { DrillRequest, DrillRow } from './drillDownTypes';
import { formatReminderIST } from '@/lib/reminderTime';

interface Props {
  request: DrillRequest | null;
  onClose: () => void;
}

function metaLabels(rows: DrillRow[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const r of rows) {
    for (const m of r.meta ?? []) {
      if (!seen.has(m.label)) {
        seen.add(m.label);
        out.push(m.label);
      }
    }
  }
  return out;
}

function downloadCsv(filename: string, rows: DrillRow[], metaCols: string[]) {
  if (!rows.length) return;
  const headers = ['Date', 'Primary', 'Secondary', ...metaCols, 'Amount', 'Status'];
  const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [headers.join(',')];
  for (const r of rows) {
    const metaMap = new Map((r.meta ?? []).map((m) => [m.label, m.value]));
    const cells = [
      r.date ?? '',
      esc(r.primary),
      esc(r.secondary),
      ...metaCols.map((c) => esc(metaMap.get(c))),
      r.amount ?? '',
      r.status ?? '',
    ];
    lines.push(cells.join(','));
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function DrillDownSheet({ request, onClose }: Props) {
  const open = !!request;

  const { data, isLoading, error } = useQuery({
    queryKey: ['drilldown-v2', request?.kind, request?.filters],
    enabled: open,
    queryFn: () => {
      if (!request) throw new Error('Select a report');
      return fetchDrillData(request.kind, request.filters);
    },
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
  });

  const rows = data?.rows ?? [];
  const metaCols = useMemo(() => metaLabels(rows), [rows]);
  const hasAmount = rows.some((r) => typeof r.amount === 'number');
  const hasHref = rows.some((r) => !!r.href);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-5xl max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>{request?.title ?? 'Details'}</DialogTitle>
          {request?.subtitle && <DialogDescription>{request.subtitle}</DialogDescription>}
        </DialogHeader>

        <div className="mt-2 flex items-center justify-between text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            {data && (
              <>
                <span>{data.total ?? 0} records</span>
                {typeof data.totalAmount === 'number' && data.totalAmount > 0 && (
                  <Badge variant="secondary">Total: {fmtMoney(data.totalAmount)}</Badge>
                )}
                {data.truncated && <Badge variant="outline">Showing first 200</Badge>}
              </>
            )}
          </div>
          <Button
            size="sm"
            variant="outline"
            disabled={!rows.length}
            onClick={() => downloadCsv(`${request?.kind ?? 'drilldown'}.csv`, rows, metaCols)}
          >
            <Download className="h-3.5 w-3.5 mr-1.5" /> CSV
          </Button>
        </div>

        <div className="mt-3 flex-1 overflow-auto border border-border rounded-md">
          {isLoading && (
            <div className="p-3 space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          )}

          {error && (
            <div className="text-sm text-destructive p-4">
              Failed to load details. {(error as any)?.message}
            </div>
          )}

          {!isLoading && !error && rows.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <Inbox className="h-10 w-10 mb-2 opacity-50" />
              <p className="text-sm">No records match these filters.</p>
            </div>
          )}

          {!isLoading && !error && rows.length > 0 && (
            <Table>
              <TableHeader className="sticky top-0 bg-background z-10">
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead className="w-32">Date</TableHead>
                  <TableHead>Primary</TableHead>
                  {rows.some((r) => r.secondary) && <TableHead>Detail</TableHead>}
                  {metaCols.map((c) => (
                    <TableHead key={c}>{c}</TableHead>
                  ))}
                  {hasAmount && <TableHead className="text-right">Amount</TableHead>}
                  <TableHead>Status</TableHead>
                  {hasHref && <TableHead className="w-10"></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r, idx) => {
                  const metaMap = new Map((r.meta ?? []).map((m) => [m.label, m.value]));
                  return (
                    <TableRow key={r.id} className="hover:bg-muted/50">
                      <TableCell className="text-muted-foreground text-xs">{idx + 1}</TableCell>
                      <TableCell className="text-xs whitespace-nowrap">
                        {r.date ? request?.kind === 'appointments' ? formatReminderIST(r.date) : format(new Date(r.date), 'dd MMM yyyy') : '—'}
                      </TableCell>
                      <TableCell className="font-medium">{r.primary}</TableCell>
                      {rows.some((x) => x.secondary) && (
                        <TableCell className="text-xs text-muted-foreground">
                          {r.secondary ?? '—'}
                        </TableCell>
                      )}
                      {metaCols.map((c) => (
                        <TableCell key={c} className="text-xs whitespace-nowrap">
                          {(metaMap.get(c) as any) ?? '—'}
                        </TableCell>
                      ))}
                      {hasAmount && (
                        <TableCell className="text-right font-semibold text-sm whitespace-nowrap">
                          {typeof r.amount === 'number' ? fmtMoney(r.amount) : '—'}
                        </TableCell>
                      )}
                      <TableCell>
                        <StatusBadge value={r.status} />
                      </TableCell>
                      {hasHref && (
                        <TableCell>
                          {r.href && (
                            <Button aria-label="Open link" asChild size="icon" variant="ghost" className="h-7 w-7">
                              <a href={r.href} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            </Button>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
