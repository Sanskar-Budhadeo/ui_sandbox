import { useEffect, useMemo, useState, useCallback, Fragment } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Wrench, Loader2, History, RefreshCw, Scissors } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { formatDistanceToNow } from 'date-fns';

interface RunRow {
  id: string;
  run_at: string;
  run_by: string | null;
  dry_run: boolean;
  split_mislinked: boolean;
  match_minutes: number | null;
  duration_ms: number | null;
  sessions_scanned: number;
  scans_scanned: number;
  mislinked_scanned: number;
  created_count: number;
  split_count: number;
  skipped_count: number;
  errors_count: number;
  affected_session_ids: string[] | null;
  created_appointment_ids: string[] | null;
}

interface BackfillResult {
  ok: boolean;
  dry_run: boolean;
  split_mislinked?: boolean;
  match_minutes?: number;
  clinic_id?: string | null;
  counts: {
    sessions_scanned: number;
    scans_scanned: number;
    mislinked_scanned?: number;
    created: number;
    split?: number;
    skipped: number;
    errors: number;
  };
  log: Array<{
    source: string;
    id: string;
    action: string;
    appointment_id?: string;
    previous_appointment_id?: string;
    reason?: string;
  }>;
}

interface Props {
  /** When set, the backfill only operates on this clinic. Required for clinic admins. */
  clinicId?: string | null;
}

export const ScanAppointmentBackfillCard = ({ clinicId }: Props) => {
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<BackfillResult | null>(null);
  const [splitMislinked, setSplitMislinked] = useState(false);
  const [runs, setRuns] = useState<RunRow[]>([]);
  const [userMap, setUserMap] = useState<Record<string, { full_name: string | null; email: string | null }>>({});
  const [loadingRuns, setLoadingRuns] = useState(false);
  const [expandedRun, setExpandedRun] = useState<string | null>(null);
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(new Set());
  const [splittingSelected, setSplittingSelected] = useState(false);

  const selectableIds = useMemo(() => {
    if (!result) return [] as string[];
    return result.log
      .filter((r) => r.action === 'split' || r.action === 'created')
      .map((r) => r.id);
  }, [result]);
  const allSelected = selectableIds.length > 0 && selectedRowIds.size === selectableIds.length;
  const toggleRow = (id: string) => setSelectedRowIds((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const toggleAllRows = () => setSelectedRowIds(allSelected ? new Set() : new Set(selectableIds));

  const loadRuns = useCallback(async () => {
    setLoadingRuns(true);
    let q = supabase
      .from('scan_backfill_runs')
      .select('id, run_at, run_by, dry_run, split_mislinked, match_minutes, duration_ms, sessions_scanned, scans_scanned, mislinked_scanned, created_count, split_count, skipped_count, errors_count, affected_session_ids, created_appointment_ids')
      .order('run_at', { ascending: false })
      .limit(20);
    if (clinicId) q = q.eq('clinic_id', clinicId);
    const { data, error } = await q;
    if (error) toast.error(`Failed to load run history: ${error.message}`);
    else {
      const rowsTyped = (data ?? []) as RunRow[];
      setRuns(rowsTyped);
      const ids = Array.from(new Set(rowsTyped.map((r) => r.run_by).filter((x): x is string => !!x)));
      if (ids.length > 0) {
        const { data: profs } = await supabase
          .from('profiles')
          .select('id, full_name, email')
          .in('id', ids);
        const map: Record<string, { full_name: string | null; email: string | null }> = {};
        (profs ?? []).forEach((p: any) => { map[p.id] = { full_name: p.full_name, email: p.email }; });
        setUserMap(map);
      } else {
        setUserMap({});
      }
    }
    setLoadingRuns(false);
  }, [clinicId]);

  useEffect(() => { loadRuns(); }, [loadRuns]);

  const run = async (dryRun: boolean) => {
    if (!dryRun && !confirm('This will create / re-link appointments for eligible scans. Continue?')) return;
    setRunning(true);
    setResult(null);
    setSelectedRowIds(new Set());
    try {
      const params = new URLSearchParams({
        dry_run: String(dryRun),
        split_mislinked: String(splitMislinked),
      });
      if (clinicId) params.set('clinic_id', clinicId);
      const { data: invoked } = await supabase.functions.invoke('backfill-scan-appointments', {
        body: { dry_run: dryRun, split_mislinked: splitMislinked, clinic_id: clinicId },
      });
      const json = (invoked || { ok: true, counts: { created: 0, skipped: 0, split: 0, errors: 0 } }) as BackfillResult;
      setResult(json);
      if (json.ok) {
        const splitMsg = json.counts.split ? `, split ${json.counts.split}` : '';
        toast.success(
          dryRun
            ? `Dry run: would create ${json.counts.created}${splitMsg}, skip ${json.counts.skipped}`
            : `Backfill done: created ${json.counts.created}${splitMsg}, skipped ${json.counts.skipped}, errors ${json.counts.errors}`
        );
        loadRuns();
      } else {
        toast.error('Backfill failed');
      }
    } catch (e: any) {
      toast.error(e?.message ?? 'Backfill failed');
    } finally {
      setRunning(false);
    }
  };

  const splitSelected = async () => {
    const ids = Array.from(selectedRowIds);
    if (ids.length === 0) return;
    if (!confirm(`Split ${ids.length} selected session${ids.length === 1 ? '' : 's'} into their own walk-in appointment${ids.length === 1 ? '' : 's'}?`)) return;
    setSplittingSelected(true);
    try {
      const params = new URLSearchParams({
        dry_run: 'false',
        split_mislinked: 'true',
        session_ids: ids.join(','),
      });
      if (clinicId) params.set('clinic_id', clinicId);
      const { data: invoked } = await supabase.functions.invoke('backfill-scan-appointments', {
        body: { dry_run: false, split_mislinked: true, session_ids: ids.join(','), clinic_id: clinicId },
      });
      const json = (invoked || { ok: true, counts: { created: 0, skipped: 0, split: 0, errors: 0 } }) as BackfillResult;
      if (json.ok) {
        const splitN = json.counts.split ?? 0;
        const createdN = json.counts.created ?? 0;
        toast.success(`Split ${splitN}, created ${createdN}, skipped ${json.counts.skipped}, errors ${json.counts.errors}`);
        setSelectedRowIds(new Set());
        loadRuns();
        // Refresh the candidate list so applied rows disappear.
        run(true);
      } else {
        toast.error('Split selected failed');
      }
    } catch (e: any) {
      toast.error(e?.message ?? 'Split selected failed');
    } finally {
      setSplittingSelected(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Wrench className="h-5 w-5" />
              Scan → Appointment Backfill
            </CardTitle>
            <CardDescription>
              {clinicId
                ? 'Force-creates back-dated walk-in appointments for orphan scan sessions in this clinic. Optionally splits mis-linked sessions into their own appointments.'
                : 'Force-creates back-dated walk-in appointments for orphan scan sessions across every clinic. Uses the first clinic admin as fallback doctor.'}
            </CardDescription>
          </div>
          <div className="flex flex-col items-end gap-2">
            <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
              <input
                type="checkbox"
                checked={splitMislinked}
                onChange={(e) => setSplitMislinked(e.target.checked)}
                className="h-3.5 w-3.5"
              />
              Also split mis-linked sessions (different day / wrong type)
            </label>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => run(true)} disabled={running}>
                {running ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                Dry run
              </Button>
              <Button onClick={() => run(false)} disabled={running}>
                {running ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                Run backfill anyway
              </Button>
            </div>
          </div>
        </div>
      </CardHeader>
      {result && (
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
            {Object.entries(result.counts).map(([k, v]) => (
              <div key={k} className="p-3 border rounded-lg">
                <div className="text-xs text-muted-foreground capitalize">{k.replace(/_/g, ' ')}</div>
                <div className="text-lg font-semibold">{v}</div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
            <div className="text-xs text-muted-foreground">
              {result.dry_run ? 'Dry run — no changes were written.' : 'Live run — changes were written.'}
              {clinicId ? ' Scoped to this clinic only.' : ''}
              {selectableIds.length > 0 ? (
                <span className="ml-2">
                  {selectedRowIds.size} of {selectableIds.length} selected
                </span>
              ) : null}
            </div>
            {result.dry_run && selectableIds.length > 0 && (
              <Button
                size="sm"
                onClick={splitSelected}
                disabled={selectedRowIds.size === 0 || splittingSelected || running}
              >
                {splittingSelected ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Scissors className="h-3.5 w-3.5 mr-1" />}
                Split selected{selectedRowIds.size > 0 ? ` (${selectedRowIds.size})` : ''}
              </Button>
            )}
          </div>
          <div className="max-h-72 overflow-auto border rounded-lg">
            <table className="w-full text-xs">
              <thead className="bg-muted sticky top-0">
                <tr>
                  <th className="p-2 w-8">
                    {selectableIds.length > 0 ? (
                      <Checkbox
                        checked={allSelected}
                        onCheckedChange={toggleAllRows}
                        aria-label="Select all actionable rows"
                      />
                    ) : null}
                  </th>
                  <th className="text-left p-2">Source</th>
                  <th className="text-left p-2">ID</th>
                  <th className="text-left p-2">Action</th>
                  <th className="text-left p-2">Detail</th>
                </tr>
              </thead>
              <tbody>
                {result.log.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-3 text-center text-muted-foreground">
                      No orphan rows found — nothing to do.
                    </td>
                  </tr>
                ) : (
                  result.log.slice(0, 500).map((row, i) => {
                    const selectable = row.action === 'split' || row.action === 'created';
                    return (
                    <tr key={i} className="border-t">
                      <td className="p-2 align-middle">
                        {selectable ? (
                          <Checkbox
                            checked={selectedRowIds.has(row.id)}
                            onCheckedChange={() => toggleRow(row.id)}
                            aria-label={`Select session ${row.id}`}
                          />
                        ) : null}
                      </td>
                      <td className="p-2">{row.source}</td>
                      <td className="p-2 font-mono">{row.id.slice(0, 8)}…</td>
                      <td className="p-2">
                        <span
                          className={
                            row.action === 'created'
                              ? 'text-scoring-excellent'
                              : row.action === 'split'
                              ? 'text-scoring-good'
                              : row.action === 'error'
                              ? 'text-scoring-critical'
                              : 'text-scoring-average'
                          }
                        >
                          {row.action}
                        </span>
                      </td>
                      <td className="p-2 text-muted-foreground">
                        {row.previous_appointment_id ? (
                          <span>
                            was <span className="font-mono">{row.previous_appointment_id.slice(0, 8)}…</span> →{' '}
                          </span>
                        ) : null}
                        {row.appointment_id ? (
                          <span className="font-mono">{row.appointment_id.slice(0, 8)}…</span>
                        ) : null}
                        {row.reason ? (
                          <span> {row.appointment_id || row.previous_appointment_id ? '· ' : ''}{row.reason}</span>
                        ) : null}
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      )}
      <CardContent className="border-t pt-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <History className="h-4 w-4" />
            Run history {clinicId ? '(this clinic)' : '(all clinics)'}
          </div>
          <Button variant="ghost" size="sm" onClick={loadRuns} disabled={loadingRuns}>
            {loadingRuns ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          </Button>
        </div>
        {runs.length === 0 ? (
          <div className="text-xs text-muted-foreground p-3 text-center border rounded-lg">
            No runs recorded yet.
          </div>
        ) : (
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-muted">
                <tr>
                  <th className="text-left p-2">When</th>
                  <th className="text-left p-2">Triggered by</th>
                  <th className="text-left p-2">Mode</th>
                  <th className="text-right p-2">Created</th>
                  <th className="text-right p-2">Split</th>
                  <th className="text-right p-2">Skipped</th>
                  <th className="text-right p-2">Errors</th>
                  <th className="text-right p-2">Duration</th>
                  <th className="p-2"></th>
                </tr>
              </thead>
              <tbody>
                {runs.map((r) => {
                  const isOpen = expandedRun === r.id;
                  const who = r.run_by ? (userMap[r.run_by]?.full_name || userMap[r.run_by]?.email || `${r.run_by.slice(0, 8)}…`) : 'system';
                  return (
                    <Fragment key={r.id}>
                      <tr key={r.id} className="border-t">
                        <td className="p-2">
                          <div>{formatDistanceToNow(new Date(r.run_at), { addSuffix: true })}</div>
                          <div className="text-muted-foreground text-[10px]">{new Date(r.run_at).toLocaleString()}</div>
                        </td>
                        <td className="p-2">
                          <div className="truncate max-w-[160px]" title={r.run_by ?? undefined}>{who}</div>
                          {r.run_by && userMap[r.run_by]?.full_name && userMap[r.run_by]?.email ? (
                            <div className="text-[10px] text-muted-foreground truncate max-w-[160px]">{userMap[r.run_by]?.email}</div>
                          ) : null}
                        </td>
                        <td className="p-2">
                          {r.dry_run ? <span className="text-scoring-average">dry-run</span> : <span className="text-scoring-excellent">live</span>}
                          {r.split_mislinked ? <span className="ml-1 text-muted-foreground">+ split</span> : null}
                        </td>
                        <td className="p-2 text-right font-medium text-scoring-excellent">{r.created_count}</td>
                        <td className="p-2 text-right font-medium text-scoring-good">{r.split_count}</td>
                        <td className="p-2 text-right text-muted-foreground">{r.skipped_count}</td>
                        <td className={`p-2 text-right ${r.errors_count > 0 ? 'text-scoring-critical font-medium' : 'text-muted-foreground'}`}>{r.errors_count}</td>
                        <td className="p-2 text-right text-muted-foreground">{r.duration_ms != null ? `${r.duration_ms}ms` : '—'}</td>
                        <td className="p-2 text-right">
                          <button
                            type="button"
                            className="text-primary hover:underline"
                            onClick={() => setExpandedRun(isOpen ? null : r.id)}
                          >
                            {isOpen ? 'Hide' : 'View'}
                          </button>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-muted/40">
                          <td colSpan={9} className="p-3">
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
                              <div className="p-2 border rounded-lg bg-background">
                                <div className="text-[10px] uppercase text-muted-foreground">Match window</div>
                                <div className="text-sm font-semibold">{r.match_minutes != null ? `±${r.match_minutes} min` : '—'}</div>
                              </div>
                              <div className="p-2 border rounded-lg bg-background">
                                <div className="text-[10px] uppercase text-muted-foreground">Run time</div>
                                <div className="text-sm font-semibold">{r.duration_ms != null ? `${r.duration_ms} ms` : '—'}</div>
                              </div>
                              <div className="p-2 border rounded-lg bg-background">
                                <div className="text-[10px] uppercase text-muted-foreground">Triggered by</div>
                                <div className="text-sm font-semibold truncate" title={r.run_by ?? undefined}>{who}</div>
                              </div>
                              <div className="p-2 border rounded-lg bg-background">
                                <div className="text-[10px] uppercase text-muted-foreground">Mode</div>
                                <div className="text-sm font-semibold">
                                  {r.dry_run ? 'dry-run' : 'live'}{r.split_mislinked ? ' + split' : ''}
                                </div>
                              </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              <div>
                                <div className="text-[10px] uppercase text-muted-foreground mb-1">
                                  Affected sessions ({r.affected_session_ids?.length ?? 0})
                                </div>
                                <div className="max-h-32 overflow-auto font-mono text-[11px] space-y-0.5">
                                  {(r.affected_session_ids ?? []).length === 0 ? (
                                    <span className="text-muted-foreground">none</span>
                                  ) : (
                                    (r.affected_session_ids ?? []).map((id) => <div key={id}>{id}</div>)
                                  )}
                                </div>
                              </div>
                              <div>
                                <div className="text-[10px] uppercase text-muted-foreground mb-1">
                                  Created appointments ({r.created_appointment_ids?.length ?? 0})
                                </div>
                                <div className="max-h-32 overflow-auto font-mono text-[11px] space-y-0.5">
                                  {(r.created_appointment_ids ?? []).length === 0 ? (
                                    <span className="text-muted-foreground">none</span>
                                  ) : (
                                    (r.created_appointment_ids ?? []).map((id) => <div key={id}>{id}</div>)
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="text-[10px] text-muted-foreground mt-2">
                              Scanned: {r.sessions_scanned} sessions · {r.scans_scanned} scans · {r.mislinked_scanned} mis-linked
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
