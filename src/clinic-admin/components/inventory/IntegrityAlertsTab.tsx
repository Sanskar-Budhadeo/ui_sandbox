import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Loader2, RefreshCw, ShieldCheck, AlertCircle, Wand2, EyeOff,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useStockReconciliation, ReconciliationAlert } from '@/clinic-admin/hooks/useStockReconciliation';

const numberFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

function formatNumber(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return '—';
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return '—';
  return numberFormatter.format(n);
}

function VarianceCell({ stored, computed }: { stored: number; computed: number }) {
  const delta = Number(stored) - Number(computed);
  const abs = Math.abs(delta);
  let colorClass = 'text-muted-foreground';
  let sign = '';
  let label = '';
  if (delta > 0) {
    colorClass = 'text-scoring-poor';
    sign = '+';
    label = 'phantom';
  } else if (delta < 0) {
    colorClass = 'text-scoring-critical';
    sign = '−';
    label = 'under';
  }
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className={`inline-flex items-center gap-2 font-mono font-semibold ${colorClass}`}>
            <span>{sign}{formatNumber(abs)}</span>
            {label && (
              <Badge variant="outline" className="text-[10px] uppercase tracking-wide">
                {label}
              </Badge>
            )}
          </span>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-xs">
          <p className="text-xs">
            Stored − Computed = signed drift. Positive = inventory shows more than transactions justify.
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function IntegrityAlertsTab() {
  const {
    alerts,
    isLoading,
    isFetching,
    error,
    refetch,
    lastReconciledAt,
    runNow,
    isRunning,
    runError,
    resetRunError,
    autoHeal,
    healingId,
    ignore,
    ignoringId,
  } = useStockReconciliation('open');

  const [ignoreDialog, setIgnoreDialog] = useState<ReconciliationAlert | null>(null);
  const [ignoreNotes, setIgnoreNotes] = useState('');

  const lastRunLabel = useMemo(() => {
    if (!lastReconciledAt) return 'Never';
    try {
      return formatDistanceToNow(new Date(lastReconciledAt), { addSuffix: true });
    } catch {
      return 'Unknown';
    }
  }, [lastReconciledAt]);

  const handleRunNow = () => {
    resetRunError();
    runNow();
  };

  const handleConfirmIgnore = () => {
    if (!ignoreDialog || !ignoreNotes.trim()) return;
    ignore(
      { alertId: ignoreDialog.id, notes: ignoreNotes.trim() },
      {
        onSuccess: () => {
          setIgnoreDialog(null);
          setIgnoreNotes('');
        },
      }
    );
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              Stock Integrity
            </CardTitle>
            <p className="text-body-sm text-muted-foreground mt-1">
              Drift between stored stock and the transaction ledger.
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Last reconciled: <span className="font-medium">{lastRunLabel}</span>
            </p>
          </div>
          <Button
            onClick={handleRunNow}
            disabled={isRunning}
            size="sm"
            className="self-start"
          >
            {isRunning ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Reconciling…
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4 mr-2" />
                Run reconciliation now
              </>
            )}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Edge-function failure banner */}
        {runError && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Reconciliation failed</AlertTitle>
            <AlertDescription className="flex items-center justify-between gap-3">
              <span>{runError.message}</span>
              <Button
                variant="outline"
                size="sm"
                onClick={handleRunNow}
                disabled={isRunning}
              >
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {/* Query-level error state */}
        {error && !isLoading && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Failed to load alerts</AlertTitle>
            <AlertDescription className="flex items-center justify-between gap-3">
              <span>{error.message}</span>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {/* Loading skeleton */}
        {isLoading && (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-10 flex-[2]" />
                <Skeleton className="h-10 flex-1" />
                <Skeleton className="h-10 flex-1" />
                <Skeleton className="h-10 flex-1" />
                <Skeleton className="h-10 flex-1" />
                <Skeleton className="h-10 w-32" />
              </div>
            ))}
          </div>
        )}

        {/* Empty state */}
        {!isLoading && !error && alerts.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="h-14 w-14 rounded-full bg-scoring-excellent/10 flex items-center justify-center mb-4">
              <ShieldCheck className="h-7 w-7 text-scoring-excellent" />
            </div>
            <h3 className="text-heading-sm font-semibold">All inventory in sync</h3>
            <p className="text-body-sm text-muted-foreground mt-1 max-w-sm">
              No drift detected between stored stock and the transaction ledger.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={handleRunNow}
              disabled={isRunning}
            >
              {isRunning ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Reconciling…
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Run reconciliation now
                </>
              )}
            </Button>
          </div>
        )}

        {/* Alerts table */}
        {!isLoading && !error && alerts.length > 0 && (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead className="text-right">Stored</TableHead>
                  <TableHead className="text-right">Computed</TableHead>
                  <TableHead className="text-right">Variance</TableHead>
                  <TableHead className="text-right">Txns</TableHead>
                  <TableHead>Last txn</TableHead>
                  <TableHead>Detected</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {alerts.map((alert) => {
                  const isHealing = healingId === alert.id;
                  const isIgnoring = ignoringId === alert.id;
                  const rowBusy = isHealing || isIgnoring;
                  return (
                    <TableRow key={alert.id}>
                      <TableCell className="font-medium">
                        {alert.inventory_items?.item_name ?? '—'}
                        {alert.inventory_items?.unit_of_measure && (
                          <span className="text-xs text-muted-foreground ml-1">
                            ({alert.inventory_items.unit_of_measure})
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {alert.clinic_branches?.branch_name ?? '—'}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {formatNumber(alert.stored_stock)}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {formatNumber(alert.computed_stock)}
                      </TableCell>
                      <TableCell className="text-right">
                        <VarianceCell
                          stored={Number(alert.stored_stock)}
                          computed={Number(alert.computed_stock)}
                        />
                      </TableCell>
                      <TableCell className="text-right font-mono text-muted-foreground">
                        {formatNumber(alert.transaction_count)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {alert.last_transaction_at
                          ? formatDistanceToNow(new Date(alert.last_transaction_at), { addSuffix: true })
                          : '—'}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(alert.detected_at), { addSuffix: true })}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={rowBusy}
                            onClick={() => autoHeal(alert)}
                          >
                            {isHealing ? (
                              <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                            ) : (
                              <Wand2 className="h-3.5 w-3.5 mr-1" />
                            )}
                            Auto-heal
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={rowBusy}
                            onClick={() => {
                              setIgnoreDialog(alert);
                              setIgnoreNotes('');
                            }}
                          >
                            {isIgnoring ? (
                              <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5 mr-1" />
                            )}
                            Ignore
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            {isFetching && !isLoading && (
              <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                <Loader2 className="h-3 w-3 animate-spin" /> Refreshing…
              </p>
            )}
          </div>
        )}
      </CardContent>

      {/* Ignore dialog */}
      <Dialog
        open={!!ignoreDialog}
        onOpenChange={(o) => {
          if (!o) {
            setIgnoreDialog(null);
            setIgnoreNotes('');
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ignore drift alert</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-body-sm text-muted-foreground">
              You're marking <span className="font-medium">{ignoreDialog?.inventory_items?.item_name}</span>{' '}
              as intentionally drifted. Provide a reason for the audit log.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="ignore-notes">Reason</Label>
              <Textarea
                id="ignore-notes"
                rows={3}
                value={ignoreNotes}
                onChange={(e) => setIgnoreNotes(e.target.value)}
                placeholder="e.g. opening balance migration; will reconcile manually"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIgnoreDialog(null);
                setIgnoreNotes('');
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleConfirmIgnore}
              disabled={!ignoreNotes.trim() || ignoringId === ignoreDialog?.id}
            >
              {ignoringId === ignoreDialog?.id && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              Confirm ignore
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
