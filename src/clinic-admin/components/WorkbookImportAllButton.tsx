/**
 * One-shot import of the whole "Masters Onboarding" workbook.
 *
 * Every sheet is routed to its master importer and executed in checklist order
 * (organisation → people → clinical → inventory → billing …) so dependencies
 * such as branches, treatment categories and brands exist before doctors,
 * procedures and products are loaded.
 *
 * The run is streamed live: each tab reports queued → validating → inserting →
 * succeeded/failed with counters that climb per batch, and the operator can
 * cancel a long upload (already-imported tabs stay imported).
 *
 * After the run an automated reconciliation compares the workbook row counts
 * with the real Supabase table counts for the same clinic (before vs after) and
 * flags any mismatch, so a silent partial import cannot pass as a success.
 */
import { useEffect, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  FileSpreadsheet,
  Loader2,
  Download,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Ban,
  XCircle,
  MinusCircle,
} from 'lucide-react';
import { MASTER_IMPORTERS } from '@/components/bulk-upload';
import { ONBOARDING_CHECKLIST, CHECKLIST_ITEMS, type ChecklistItem } from '../lib/onboardingChecklist';
import {
  findItemForSheet,
  isTemplateExampleRow,
  normalizeSheetRow,
} from '../lib/workbookSheetMatcher';
import {
  runWorkbookPreflight,
  createMissingParents,
  type LinkIssue,
} from '../lib/workbookPreflight';


type SheetStatus =
  | 'queued'
  | 'validating'
  | 'inserting'
  | 'succeeded'
  | 'failed'
  | 'skipped'
  | 'cancelled';

interface SheetOutcome {
  sheet: string;
  master: string;
  table: string;
  status: SheetStatus;
  /** Data rows in the sheet (examples & blanks excluded). */
  sheetRows: number;
  /** Rows that passed validation and were sent to Supabase. */
  submitted: number;
  /** Rows rejected by validation (bad/missing values, unresolved names). */
  unresolved: number;
  /** Rows accepted by the importer. */
  inserted: number;
  /** Rows the database rejected. */
  dbFailed: number;
  dbBefore: number | null;
  dbAfter: number | null;
  /** dbAfter - dbBefore */
  dbDelta: number | null;
  /** DB growth does not match the rows the importer claims to have inserted. */
  mismatch: boolean;
  error?: string;
}

interface WorkbookImportAllButtonProps {
  clinicId: string | null;
  onComplete: () => void;
}

/** Checklist items, flattened in dependency-safe order. */
const ORDERED_ITEMS: ChecklistItem[] = ONBOARDING_CHECKLIST.flatMap((g) => g.items).filter(
  (i) => !!i.importKey
);

/** Rows sent to an importer per call, so progress moves on large sheets. */
const BATCH_SIZE = 200;

/** Live table count for a master, scoped to the clinic unless it is global data. */
const countRows = async (item: ChecklistItem, clinicId: string): Promise<number | null> => {
  let q = (supabase.from(item.table as never) as any).select('id', {
    count: 'exact',
    head: true,
  });
  if (!item.global) q = q.eq('clinic_id', clinicId);
  const { count, error } = await q;
  if (error) return null;
  return count ?? 0;
};

const STATUS_META: Record<SheetStatus, { label: string; className: string }> = {
  queued: { label: 'Queued', className: 'text-muted-foreground' },
  validating: { label: 'Validating', className: 'text-primary' },
  inserting: { label: 'Inserting', className: 'text-primary' },
  succeeded: { label: 'Done', className: 'text-scoring-excellent' },
  failed: { label: 'Failed', className: 'text-destructive' },
  skipped: { label: 'Empty', className: 'text-muted-foreground' },
  cancelled: { label: 'Cancelled', className: 'text-muted-foreground' },
};

const StatusIcon = ({ status }: { status: SheetStatus }) => {
  switch (status) {
    case 'queued':
      return <Clock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />;
    case 'validating':
    case 'inserting':
      return <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-primary" />;
    case 'succeeded':
      return <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-scoring-excellent" />;
    case 'failed':
      return <XCircle className="h-3.5 w-3.5 shrink-0 text-destructive" />;
    case 'cancelled':
      return <Ban className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />;
    default:
      return <MinusCircle className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />;
  }
};

export function WorkbookImportAllButton({ clinicId, onComplete }: WorkbookImportAllButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<'preflight' | 'running' | 'reconciling' | 'done'>('running');
  const [outcomes, setOutcomes] = useState<SheetOutcome[]>([]);
  const [ignoredSheets, setIgnoredSheets] = useState<string[]>([]);
  const [missingRequired, setMissingRequired] = useState<string[]>([]);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [cancelling, setCancelling] = useState(false);
  /** Unresolved cross-tab links found before anything was written. */
  const [linkIssues, setLinkIssues] = useState<LinkIssue[] | null>(null);
  const [fixing, setFixing] = useState(false);
  const fileRef = useRef<File | null>(null);


  useEffect(() => {
    if (!busy || !startedAt) return;
    const t = window.setInterval(() => setElapsed(Math.round((Date.now() - startedAt) / 1000)), 500);
    return () => window.clearInterval(t);
  }, [busy, startedAt]);

  const patch = (sheet: string, next: Partial<SheetOutcome>) =>
    setOutcomes((prev) => prev.map((o) => (o.sheet === sheet ? { ...o, ...next } : o)));

  const handleFile = async (file: File, opts?: { skipPreflight?: boolean }) => {
    if (!clinicId) {
      toast.error('Select a clinic first.');
      return;
    }
    fileRef.current = file;
    cancelRef.current = false;
    setCancelling(false);
    setBusy(true);
    setPhase(opts?.skipPreflight ? 'running' : 'preflight');
    setOutcomes([]);
    setIgnoredSheets([]);
    setMissingRequired([]);
    setLinkIssues(null);
    setStartedAt(Date.now());
    setElapsed(0);
    setOpen(true);


    try {
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });

      // Map sheets onto checklist items, then order by the checklist itself.
      const jobs: Array<{ sheet: string; item: ChecklistItem }> = [];
      const ignored: string[] = [];
      wb.SheetNames.forEach((sheet) => {
        const item = findItemForSheet(sheet, ORDERED_ITEMS);
        if (item && !jobs.some((j) => j.item.id === item.id)) jobs.push({ sheet, item });
        else if (!item) ignored.push(sheet);
      });
      jobs.sort(
        (a, b) =>
          ORDERED_ITEMS.findIndex((i) => i.id === a.item.id) -
          ORDERED_ITEMS.findIndex((i) => i.id === b.item.id)
      );
      setIgnoredSheets(ignored);

      if (!jobs.length) {
        toast.error('No sheet in this workbook matches a Medikno master.');
        setPhase('done');
        return;
      }

      // ---- referential-integrity check before a single row is written ------
      // Linked columns hold names/emails, not ids, so every parent value is
      // resolved first — against the database and against the tabs of this
      // same workbook (a category typed on its own tab imports earlier).
      if (!opts?.skipPreflight) {
        const preflightSheets = jobs.map(({ sheet, item }) => ({
          sheet,
          item,
          rows: XLSX.utils
            .sheet_to_json<Record<string, any>>(wb.Sheets[sheet], { defval: '' })
            .map((raw) => normalizeSheetRow(raw))
            .filter((row) => !isTemplateExampleRow(row)),
        }));
        const { issues } = await runWorkbookPreflight(preflightSheets, clinicId);
        if (issues.length) {
          setLinkIssues(issues);
          setPhase('done');
          setBusy(false);
          toast.warning(
            `${issues.length} linked value(s) do not exist yet — review before importing.`
          );
          return;
        }
      }
      setPhase('running');


      setOutcomes(
        jobs.map(({ sheet, item }) => ({
          sheet,
          master: item.label,
          table: item.table,
          status: 'queued' as SheetStatus,
          sheetRows: 0,
          submitted: 0,
          unresolved: 0,
          inserted: 0,
          dbFailed: 0,
          dbBefore: null,
          dbAfter: null,
          dbDelta: null,
          mismatch: false,
        }))
      );

      for (const { sheet, item } of jobs) {
        if (cancelRef.current) {
          patch(sheet, { status: 'cancelled' });
          continue;
        }
        const spec = item.importKey ? MASTER_IMPORTERS[item.importKey] : undefined;
        if (!spec) {
          patch(sheet, { status: 'failed', error: 'No importer is configured for this master.' });
          continue;
        }

        patch(sheet, { status: 'validating' });
        const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(wb.Sheets[sheet], {
          defval: '',
        });
        const valid: Record<string, any>[] = [];
        let sheetRows = 0;
        let unresolved = 0;

        rawRows.forEach((raw, idx) => {
          const row = normalizeSheetRow(raw);
          if (isTemplateExampleRow(row)) return; // examples & blank rows are not counted
          sheetRows += 1;
          const stamped = { ...row, __clinic_id: clinicId };
          const res = spec.validateRow(stamped, idx + 2);
          if (res.status === 'error') unresolved += 1;
          else valid.push({ ...stamped, ...res.data });
        });

        patch(sheet, { sheetRows, unresolved, submitted: valid.length });

        if (!sheetRows) {
          patch(sheet, { status: 'skipped' });
          continue;
        }

        const dbBefore = await countRows(item, clinicId);
        patch(sheet, { status: 'inserting', dbBefore });

        let inserted = 0;
        let dbFailed = 0;
        let error: string | undefined;

        for (let i = 0; i < valid.length; i += BATCH_SIZE) {
          if (cancelRef.current) break;
          const batch = valid.slice(i, i + BATCH_SIZE);
          try {
            const result = await spec.importData(batch, { clinicId });
            inserted += result.success;
            dbFailed += result.failed || 0;
          } catch (e: any) {
            error = e?.message || 'Import failed';
            dbFailed += batch.length;
          }
          patch(sheet, { inserted, dbFailed, error });
        }

        const dbAfter = await countRows(item, clinicId);
        const dbDelta = dbBefore !== null && dbAfter !== null ? dbAfter - dbBefore : null;
        const cancelledMidway = cancelRef.current && inserted < valid.length;

        patch(sheet, {
          dbAfter,
          dbDelta,
          inserted,
          dbFailed,
          error,
          status: cancelledMidway ? 'cancelled' : error || dbFailed > 0 ? 'failed' : 'succeeded',
          // Updates/upserts legitimately produce a delta below the insert count,
          // so only a delta larger than claimed or a zero delta on claimed rows
          // (and any row loss) is treated as a mismatch.
          mismatch:
            !!error ||
            unresolved > 0 ||
            dbFailed > 0 ||
            (dbDelta !== null && inserted > 0 && dbDelta === 0) ||
            (dbDelta !== null && dbDelta > inserted),
        });
      }

      // Which mandatory checklist items are still empty after the import?
      setPhase('reconciling');
      const missing: string[] = [];
      const { data: countsData } = await (supabase as any).rpc('get_clinic_onboarding_counts', {
        p_clinic_id: clinicId,
      });
      if (Array.isArray(countsData)) {
        const map = new Map<string, number>(
          (countsData as { item_id: string; row_count: number }[]).map((r) => [
            r.item_id,
            Number(r.row_count) || 0,
          ])
        );
        CHECKLIST_ITEMS.filter((i) => i.required).forEach((i) => {
          if (!(map.get(i.id) ?? 0)) missing.push(i.label);
        });
      }
      setMissingRequired(missing);
      setPhase('done');

      setOutcomes((prev) => {
        const total = prev.reduce((s, o) => s + o.inserted, 0);
        const flaggedCount = prev.filter((o) => o.mismatch).length;
        if (total > 0) {
          if (cancelRef.current) toast.warning(`Import cancelled after ${total} records.`);
          else if (flaggedCount)
            toast.warning(`Imported ${total} records — ${flaggedCount} sheet(s) need review.`);
          else toast.success(`Imported ${total} records across ${prev.length} masters.`);
          onComplete();
        } else {
          toast.error('Nothing could be imported — review the audit report.');
        }
        return prev;
      });
    } catch (e: any) {
      console.error('Workbook import failed', e);
      toast.error(e?.message || 'Could not read this workbook.');
      setPhase('done');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  /** Excel report of every unresolved link, so the workbook can be corrected. */
  const downloadLinkReport = () => {
    if (!linkIssues?.length) return;
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        linkIssues.map((i) => ({
          'Excel tab': i.sheet,
          Column: i.column,
          'Value in workbook': i.value,
          'Must exist as': i.reference.replace(/_/g, ' '),
          'Excel rows': i.rows.join(', '),
          'Did you mean': i.suggestion ?? '',
          'Can be created automatically': i.creatable ? 'Yes' : 'No',
        }))
      ),
      'Link check'
    );
    XLSX.writeFile(
      wb,
      `medikno-workbook-link-check-${new Date().toISOString().slice(0, 10)}.xlsx`
    );
  };

  /** Creates the missing simple-list parents, then re-runs the check. */
  const createParentsAndRetry = async () => {
    if (!linkIssues?.length || !clinicId || !fileRef.current) return;
    setFixing(true);
    const { created, failed } = await createMissingParents(linkIssues, clinicId);
    setFixing(false);
    if (failed.length) toast.error(failed.join(' · '));
    if (created) toast.success(`Created ${created} missing master record(s).`);
    if (created) await handleFile(fileRef.current);
  };

  const downloadAudit = () => {

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        outcomes.map((o) => ({
          'Excel tab': o.sheet,
          Master: o.master,
          Table: o.table,
          Status: o.mismatch ? 'REVIEW' : STATUS_META[o.status].label,
          'Rows in sheet': o.sheetRows,
          'Rows submitted': o.submitted,
          'Unresolved rows': o.unresolved,
          'Inserted rows': o.inserted,
          'Rejected by DB': o.dbFailed,
          'Table count before': o.dbBefore ?? 'n/a',
          'Table count after': o.dbAfter ?? 'n/a',
          'DB growth': o.dbDelta ?? 'n/a',
          Error: o.error ?? '',
        }))
      ),
      'Import audit'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet([
        ...ignoredSheets.map((s) => ({ Issue: 'Sheet not matched to a master', Detail: s })),
        ...missingRequired.map((s) => ({
          Issue: 'Mandatory checklist item still empty',
          Detail: s,
        })),
      ]),
      'Gaps'
    );
    XLSX.writeFile(wb, `medikno-onboarding-import-audit-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const flagged = outcomes.filter((o) => o.mismatch).length;
  const finishedTabs = outcomes.filter((o) =>
    ['succeeded', 'failed', 'skipped', 'cancelled'].includes(o.status)
  ).length;
  const insertedTotal = outcomes.reduce((s, o) => s + o.inserted, 0);
  const progressPct = outcomes.length ? Math.round((finishedTabs / outcomes.length) * 100) : 0;

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
        }}
      />
      <Button
        variant="default"
        size="sm"
        disabled={busy || !clinicId}
        onClick={() => inputRef.current?.click()}
      >
        {busy ? (
          <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
        ) : (
          <FileSpreadsheet className="mr-1.5 h-4 w-4" />
        )}
        {busy ? 'Importing workbook…' : 'Import full workbook'}
      </Button>

      <Dialog
        open={open}
        onOpenChange={(o) => {
          if (!o && busy) return; // don't let a running import be dismissed by accident
          setOpen(o);
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {busy
                ? phase === 'preflight'
                  ? 'Checking workbook links'
                  : 'Importing onboarding workbook'
                : linkIssues?.length
                  ? 'Link check — nothing imported yet'
                  : 'Onboarding import audit'}
            </DialogTitle>
            <DialogDescription>
              {busy
                ? phase === 'preflight'
                  ? 'Resolving every linked column against existing records and the other tabs of this workbook…'
                  : phase === 'reconciling'
                    ? 'Reconciling imported rows against live table counts…'
                    : `${finishedTabs} of ${outcomes.length} tabs processed · ${insertedTotal} records added · ${elapsed}s elapsed`
                : linkIssues?.length
                  ? `${linkIssues.length} value(s) point at a master record that does not exist. Fix the workbook (or create the missing masters) so the database links stay intact.`
                  : `Sheet rows are reconciled against the live table counts for this clinic. ${
                      flagged
                        ? `${flagged} tab(s) need review — correct and re-upload only those sheets.`
                        : 'Every tab reconciled cleanly.'
                    }`}

            </DialogDescription>
          </DialogHeader>

          {!!outcomes.length && (
            <Progress value={busy ? progressPct : 100} className="h-1.5" />
          )}

          {busy && cancelling && (
            <p className="text-xs text-muted-foreground">
              Cancelling after the current tab — tabs already imported stay imported.
            </p>
          )}

          <div className="max-h-[55vh] space-y-2 overflow-y-auto">
            {!busy &&
              linkIssues?.map((issue) => (
                <div
                  key={`${issue.sheet}-${issue.column}-${issue.value}`}
                  className="rounded-lg border border-scoring-average/50 bg-muted/30 p-3"
                >
                  <p className="flex items-center gap-1.5 text-sm font-medium">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-scoring-average" />
                    {issue.value}
                    <span className="text-[11px] font-normal text-muted-foreground">
                      not found as {issue.reference.replace(/_/g, ' ')}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Tab “{issue.sheet}” · column “{issue.column}” · row
                    {issue.rows.length > 1 ? 's' : ''} {issue.rows.slice(0, 8).join(', ')}
                    {issue.rows.length > 8 ? ` +${issue.rows.length - 8} more` : ''}
                  </p>
                  {issue.suggestion && (
                    <p className="mt-1 text-xs text-primary">Did you mean “{issue.suggestion}”?</p>
                  )}
                  {issue.creatable && (
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Can be created automatically before import.
                    </p>
                  )}
                </div>
              ))}


            {outcomes.map((o) => (
              <div
                key={o.sheet}
                className={`rounded-lg border p-3 ${
                  o.mismatch ? 'border-scoring-average/50 bg-muted/30' : 'border-border'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                      {o.mismatch && !busy ? (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-scoring-average" />
                      ) : (
                        <StatusIcon status={o.status} />
                      )}
                      {o.master}
                      <span className={`text-[11px] font-normal ${STATUS_META[o.status].className}`}>
                        {STATUS_META[o.status].label}
                      </span>
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      Tab: {o.sheet} → {o.table}
                    </p>
                    {o.error && <p className="mt-1 text-xs text-destructive">{o.error}</p>}
                  </div>
                  <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                    <Badge variant="default" className="text-[10px]">
                      {o.inserted}/{o.sheetRows} added
                    </Badge>
                    {o.unresolved > 0 && (
                      <Badge variant="secondary" className="text-[10px]">
                        {o.unresolved} unresolved
                      </Badge>
                    )}
                    {o.dbFailed > 0 && (
                      <Badge variant="destructive" className="text-[10px]">
                        {o.dbFailed} rejected
                      </Badge>
                    )}
                  </div>
                </div>
                {(o.dbBefore !== null || o.dbAfter !== null) && (
                  <p className="mt-1.5 text-[11px] text-muted-foreground">
                    Table count {o.dbBefore ?? 'n/a'} → {o.dbAfter ?? '…'}
                    {o.dbDelta !== null ? ` (${o.dbDelta >= 0 ? '+' : ''}${o.dbDelta})` : ''}
                  </p>
                )}
              </div>
            ))}

            {!!ignoredSheets.length && (
              <div className="rounded-lg border border-border p-3">
                <p className="text-sm font-medium">Tabs not imported</p>
                <p className="text-xs text-muted-foreground">
                  {ignoredSheets.join(', ')} — no matching Medikno master.
                </p>
              </div>
            )}

            {!busy && !!missingRequired.length && (
              <div className="rounded-lg border border-scoring-average/50 p-3">
                <p className="text-sm font-medium">Mandatory items still empty</p>
                <p className="text-xs text-muted-foreground">{missingRequired.join(', ')}</p>
              </div>
            )}
          </div>

          <DialogFooter>
            {busy ? (
              <Button
                variant="destructive"
                size="sm"
                disabled={cancelling || phase === 'reconciling'}
                onClick={() => {
                  cancelRef.current = true;
                  setCancelling(true);
                }}
              >
                <Ban className="mr-1.5 h-4 w-4" />
                Cancel import
              </Button>
            ) : linkIssues?.length ? (
              <>
                <Button variant="outline" size="sm" onClick={downloadLinkReport}>
                  <Download className="mr-1.5 h-4 w-4" />
                  Download link check
                </Button>
                {linkIssues.some((i) => i.creatable) && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={fixing}
                    onClick={createParentsAndRetry}
                  >
                    {fixing ? (
                      <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="mr-1.5 h-4 w-4" />
                    )}
                    Create missing masters &amp; recheck
                  </Button>
                )}
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={fixing}
                  onClick={() =>
                    fileRef.current && handleFile(fileRef.current, { skipPreflight: true })
                  }
                >
                  Import anyway
                </Button>
                <Button variant="default" size="sm" onClick={() => setOpen(false)}>
                  Close
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" size="sm" onClick={downloadAudit}>
                  <Download className="mr-1.5 h-4 w-4" />
                  Download audit report
                </Button>
                <Button variant="default" size="sm" onClick={() => setOpen(false)}>
                  Close
                </Button>
              </>
            )}

          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
