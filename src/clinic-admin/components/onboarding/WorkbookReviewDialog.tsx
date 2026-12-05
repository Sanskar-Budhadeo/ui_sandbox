/**
 * Review-before-import for every master upload.
 *
 * The parsed rows are shown as a table first — nothing is written on file
 * select. The operator can optionally enrich the rows with AI (blanks filled /
 * values normalised against the clinic's own masters), compare Original vs
 * Enriched, and then import whichever view they trust.
 */
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertTriangle, Loader2, Sparkles, Upload } from 'lucide-react';
import { MASTER_IMPORTERS, type ColumnMapping, type MasterImportKey } from '@/components/bulk-upload';
import { enrichMasterRows, isEnrichable } from '../../lib/masterEnrichment';

export interface ReviewSheet {
  sheetName: string;
  label: string;
  importKey: MasterImportKey;
  rows: Record<string, any>[];
}

interface WorkbookReviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sheets: ReviewSheet[];
  clinicId: string | null;
  clinicName?: string | null;
  title?: string;
  onImported: () => void;
}

const canon = (s: string) => String(s || '').toLowerCase().replace(/[\s_*]+/g, '');

/** Reads a template column out of a sheet row, tolerating header variations. */
const cell = (row: Record<string, any>, column: string): string => {
  if (row[column] !== undefined) return String(row[column] ?? '').trim();
  const want = canon(column);
  const hit = Object.keys(row).find((k) => canon(k) === want);
  return hit ? String(row[hit] ?? '').trim() : '';
};

type Overrides = Record<string, Record<number, Record<string, string>>>;

export function WorkbookReviewDialog({
  open,
  onOpenChange,
  sheets,
  clinicId,
  clinicName,
  title = 'Review upload',
  onImported,
}: WorkbookReviewDialogProps) {
  const [activeSheet, setActiveSheet] = useState(0);
  const [view, setView] = useState<'original' | 'enriched'>('original');
  /** sheetName → rowIndex → column → AI (or edited) value. */
  const [overrides, setOverrides] = useState<Overrides>({});
  const [reasons, setReasons] = useState<Record<string, Record<number, string>>>({});
  const [enriching, setEnriching] = useState(false);
  const [importing, setImporting] = useState(false);

  const sheet = sheets[Math.min(activeSheet, Math.max(sheets.length - 1, 0))];
  const spec = sheet ? MASTER_IMPORTERS[sheet.importKey] : undefined;
  const columns: ColumnMapping[] = spec?.columns ?? [];
  const hasEnriched = Object.keys(overrides).length > 0;
  const enrichableSheets = sheets.filter((s) => isEnrichable(s.importKey));

  const totals = useMemo(
    () => ({
      rows: sheets.reduce((sum, s) => sum + s.rows.length, 0),
      suggestions: Object.values(overrides).reduce(
        (sum, rows) => sum + Object.values(rows).reduce((n, cols) => n + Object.keys(cols).length, 0),
        0
      ),
    }),
    [sheets, overrides]
  );

  /** Row values for display / import, with AI values applied when relevant. */
  const effectiveRow = (sheetName: string, index: number, row: Record<string, any>) => {
    const patch = overrides[sheetName]?.[index];
    return patch && view === 'enriched' ? { ...row, ...patch } : row;
  };

  const handleEnrich = async () => {
    if (!enrichableSheets.length) {
      toast.info('This upload holds patient or clinic identity data — AI enrichment is disabled for it.');
      return;
    }
    setEnriching(true);
    try {
      const next: Overrides = {};
      const nextReasons: Record<string, Record<number, string>> = {};
      for (const s of enrichableSheets) {
        const sSpec = MASTER_IMPORTERS[s.importKey];
        if (!sSpec) continue;
        const suggestions = await enrichMasterRows({
          masterLabel: s.label,
          masterKey: s.importKey,
          columns: sSpec.columns,
          rows: s.rows,
          clinicId,
          clinicName,
        });
        suggestions.forEach((sug) => {
          if (!Object.keys(sug.values).length) return;
          next[s.sheetName] = next[s.sheetName] || {};
          next[s.sheetName][sug.index] = { ...(next[s.sheetName][sug.index] || {}), ...sug.values };
          if (sug.reason) {
            nextReasons[s.sheetName] = nextReasons[s.sheetName] || {};
            nextReasons[s.sheetName][sug.index] = sug.reason;
          }
        });
      }
      const count = Object.values(next).reduce(
        (sum, rows) => sum + Object.values(rows).reduce((n, cols) => n + Object.keys(cols).length, 0),
        0
      );
      setOverrides(next);
      setReasons(nextReasons);
      if (count) {
        setView('enriched');
        toast.success(`AI completed ${count} cell${count === 1 ? '' : 's'} — review before importing.`);
      } else {
        toast.info('AI found nothing safe to add. Import the original data.');
      }
    } catch (e: any) {
      console.error('Master enrichment failed', e);
      toast.error(e?.message || 'AI enrichment failed — you can still import the original data.');
    } finally {
      setEnriching(false);
    }
  };

  const handleImport = async () => {
    if (!clinicId) {
      toast.error('Select a clinic first.');
      return;
    }
    setImporting(true);
    try {
      let ok = 0;
      let failed = 0;
      const errors: string[] = [];
      for (const s of sheets) {
        const sSpec = MASTER_IMPORTERS[s.importKey];
        if (!sSpec) continue;
        const valid: Record<string, any>[] = [];
        s.rows.forEach((raw, idx) => {
          const row = { ...effectiveRow(s.sheetName, idx, raw), __clinic_id: clinicId };
          const res = sSpec.validateRow(row, idx + 2);
          if (res.status === 'error') {
            failed += 1;
            if (errors.length < 4) errors.push(`${s.label} row ${idx + 2}: ${res.message}`);
          } else {
            valid.push({ ...row, ...res.data });
          }
        });
        if (valid.length) {
          const result = await sSpec.importData(valid, { clinicId });
          ok += result.success;
          failed += result.failed;
        }
      }
      toast[ok ? 'success' : 'error'](
        `Imported ${ok} record${ok === 1 ? '' : 's'}${failed ? `, ${failed} skipped` : ''}${
          view === 'enriched' ? ' (AI-enriched)' : ''
        }.`,
        { description: errors.join(' · ') || undefined }
      );
      if (ok) {
        onImported();
        onOpenChange(false);
      }
    } catch (e: any) {
      toast.error(e?.message || 'Import failed.');
    } finally {
      setImporting(false);
    }
  };

  const blanks = sheet
    ? sheet.rows.reduce(
        (sum, row) => sum + columns.filter((c) => !cell(effectiveRow(sheet.sheetName, sheet.rows.indexOf(row), row), c.templateColumn)).length,
        0
      )
    : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">{title}</DialogTitle>
          <DialogDescription>
            {totals.rows} row{totals.rows === 1 ? '' : 's'} across {sheets.length} tab
            {sheets.length === 1 ? '' : 's'}. Nothing is saved until you choose to import.
          </DialogDescription>
        </DialogHeader>

        {sheets.length > 1 && (
          <div className="flex flex-wrap gap-1.5">
            {sheets.map((s, i) => (
              <Button
                key={s.sheetName}
                size="sm"
                variant={i === activeSheet ? 'default' : 'outline'}
                className="h-7 text-xs"
                onClick={() => setActiveSheet(i)}
              >
                {s.label}
                <Badge variant="secondary" className="ml-1.5 text-[10px]">
                  {s.rows.length}
                </Badge>
              </Button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Tabs value={view} onValueChange={(v) => setView(v as 'original' | 'enriched')}>
            <TabsList className="h-8">
              <TabsTrigger value="original" className="text-xs">
                Original
              </TabsTrigger>
              <TabsTrigger value="enriched" className="text-xs" disabled={!hasEnriched}>
                Enriched (AI){totals.suggestions ? ` · ${totals.suggestions}` : ''}
              </TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="flex items-center gap-2">
            {blanks > 0 && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <AlertTriangle className="h-3.5 w-3.5 text-scoring-average" /> {blanks} blank cell
                {blanks === 1 ? '' : 's'}
              </span>
            )}
            {!!enrichableSheets.length && (
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                disabled={enriching || importing}
                onClick={handleEnrich}
              >
                {enriching ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                )}
                {hasEnriched ? 'Re-run AI enrichment' : 'Enrich with AI'}
              </Button>
            )}
          </div>
        </div>

        {sheet ? (
          <ScrollArea className="h-[45vh] rounded-md border">
            <div className="min-w-max">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-muted">
                  <tr>
                    <th className="px-2 py-2 text-left font-medium text-muted-foreground">#</th>
                    {columns.map((c) => (
                      <th key={c.templateColumn} className="whitespace-nowrap px-2 py-2 text-left font-medium">
                        {c.templateColumn}
                        {c.required ? <span className="text-destructive">*</span> : null}
                      </th>
                    ))}
                    {view === 'enriched' && (
                      <th className="px-2 py-2 text-left font-medium text-muted-foreground">Why</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {sheet.rows.map((raw, idx) => {
                    const patch = overrides[sheet.sheetName]?.[idx] ?? {};
                    const row = effectiveRow(sheet.sheetName, idx, raw);
                    return (
                      <tr key={idx} className="border-t">
                        <td className="px-2 py-1 text-muted-foreground">{idx + 2}</td>
                        {columns.map((c) => {
                          const isAi = view === 'enriched' && patch[c.templateColumn] !== undefined;
                          const value = cell(row, c.templateColumn);
                          return (
                            <td
                              key={c.templateColumn}
                              className={`px-2 py-1 ${isAi ? 'bg-primary/5' : ''}`}
                            >
                              {isAi ? (
                                <Input
                                  value={value}
                                  onChange={(e) =>
                                    setOverrides((prev) => ({
                                      ...prev,
                                      [sheet.sheetName]: {
                                        ...(prev[sheet.sheetName] || {}),
                                        [idx]: {
                                          ...(prev[sheet.sheetName]?.[idx] || {}),
                                          [c.templateColumn]: e.target.value,
                                        },
                                      },
                                    }))
                                  }
                                  className="h-7 min-w-[7rem] border-primary/40 text-xs"
                                />
                              ) : (
                                <span className={value ? '' : 'text-muted-foreground/60'}>
                                  {value || '—'}
                                </span>
                              )}
                            </td>
                          );
                        })}
                        {view === 'enriched' && (
                          <td className="max-w-[16rem] px-2 py-1 text-muted-foreground">
                            {reasons[sheet.sheetName]?.[idx] || ''}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        ) : null}

        <DialogFooter className="gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={importing}>
            Cancel
          </Button>
          <Button onClick={handleImport} disabled={importing || enriching || !totals.rows}>
            {importing ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Upload className="mr-1.5 h-4 w-4" />
            )}
            {view === 'enriched' ? 'Import enriched data' : 'Import original data'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
