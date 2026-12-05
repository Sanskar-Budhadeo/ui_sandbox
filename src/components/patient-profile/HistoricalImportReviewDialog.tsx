/**
 * Review table for a completed historical case-sheet import job.
 * One row per extracted visit, with the source scan viewable alongside,
 * editable fields and provenance badges. Approving a row commits it to the
 * patient's live DermaSheet records.
 */
import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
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
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Check, Eye, Loader2, X, AlertTriangle, Sparkles, ScanLine, Minus, Save } from 'lucide-react';

const FIELDS: { key: string; label: string; long?: boolean }[] = [
  { key: 'chief_complaint', label: 'Chief complaint' },
  { key: 'history_of_present_illness', label: 'HPI', long: true },
  { key: 'past_medical_history', label: 'Past history', long: true },
  { key: 'family_history', label: 'Family history' },
  { key: 'general_examination', label: 'General exam', long: true },
  { key: 'skin_examination', label: 'Skin exam', long: true },
  { key: 'primary_diagnosis', label: 'Diagnosis' },
  { key: 'severity_assessment', label: 'Severity' },
  { key: 'treatment_plan', label: 'Treatment plan', long: true },
  { key: 'patient_education', label: 'Patient education', long: true },
  { key: 'follow_up_instructions', label: 'Follow-up' },
];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobId: string | null;
  patientId: string;
}

const ProvenanceBadge: React.FC<{ kind?: string }> = ({ kind }) => {
  if (kind === 'ai_derived') {
    return (
      <Badge variant="outline" className="gap-1 text-[10px] font-normal">
        <Sparkles className="h-3 w-3" /> AI-derived
      </Badge>
    );
  }
  if (kind === 'na') {
    return (
      <Badge variant="outline" className="gap-1 text-[10px] font-normal text-muted-foreground">
        <Minus className="h-3 w-3" /> NA
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="gap-1 text-[10px] font-normal">
      <ScanLine className="h-3 w-3" /> Scanned
    </Badge>
  );
};

export const HistoricalImportReviewDialog: React.FC<Props> = ({
  open,
  onOpenChange,
  jobId,
  patientId,
}) => {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, Record<string, string>>>({});
  const [dateEdits, setDateEdits] = useState<Record<string, string>>({});
  const [duplicateRow, setDuplicateRow] = useState<any | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const { data: rows = [], isLoading, refetch } = useQuery({
    queryKey: ['historical-import-staging', jobId],
    enabled: open && !!jobId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('historical_case_sheet_staging')
        .select('*')
        .eq('job_id', jobId!)
        .order('visit_date', { ascending: true, nullsFirst: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const selected = useMemo(
    () => rows.find((r: any) => r.id === selectedId) ?? rows[0] ?? null,
    [rows, selectedId],
  );

  const valueOf = (row: any, key: string) =>
    edits[row.id]?.[key] ?? String(row.extracted_data?.[key] ?? 'NA');

  const setValue = (rowId: string, key: string, value: string) =>
    setEdits((prev) => ({ ...prev, [rowId]: { ...(prev[rowId] ?? {}), [key]: value } }));

  const dateOf = (row: any) => dateEdits[row.id] ?? row.visit_date ?? '';

  const hasChanges = (row: any) =>
    !!edits[row.id] || (dateEdits[row.id] !== undefined && dateEdits[row.id] !== (row.visit_date ?? ''));

  const clearRowEdits = (rowId: string) => {
    setEdits((prev) => {
      const next = { ...prev };
      delete next[rowId];
      return next;
    });
    setDateEdits((prev) => {
      const next = { ...prev };
      delete next[rowId];
      return next;
    });
  };

  /** Save the reviewer's corrections back onto the staging row. */
  const saveRow = async (row: any, silent = false) => {
    if (!hasChanges(row)) return;
    const nextData = { ...(row.extracted_data ?? {}), ...(edits[row.id] ?? {}) };
    const payload = {
      extracted_data: nextData,
      ...(dateEdits[row.id] !== undefined ? { visit_date: dateEdits[row.id] || null } : {}),
    };
    const { error } = await supabase
      .from('historical_case_sheet_staging')
      .update(payload as never)
      .eq('id', row.id);
    if (error) throw error;
    if (!silent) toast.success('Corrections saved');
  };

  const saveRowManually = async (row: any) => {
    setBusyId(row.id);
    try {
      await saveRow(row);
      clearRowEdits(row.id);
      await refetch();
    } catch (e: any) {
      toast.error('Could not save corrections', { description: e?.message });
    } finally {
      setBusyId(null);
    }
  };

  const approve = async (row: any, overrideDuplicate = false) => {
    setBusyId(row.id);
    try {
      const nextData = { ...(row.extracted_data ?? {}), ...(edits[row.id] ?? {}) };
      const nextDate = dateEdits[row.id] !== undefined ? dateEdits[row.id] || null : (row.visit_date ?? null);
      const { error } = await supabase.rpc('commit_historical_case_sheet', {
        p_staging_id: row.id,
        p_extracted_data: nextData,
        p_visit_date: nextDate,
        p_override_duplicate: overrideDuplicate || !row.is_duplicate,
      });
      if (error) throw error;
      toast.success('Case sheet added to patient records');
      clearRowEdits(row.id);
      await refetch();
      queryClient.invalidateQueries({ queryKey: ['derma-case-sheets', patientId] });
      queryClient.invalidateQueries({ queryKey: ['patient-journey', patientId] });
    } catch (e: any) {
      console.error('commit failed', e);
      toast.error('Could not approve this case sheet', { description: e?.message });
    } finally {
      setBusyId(null);
    }
  };

  const reject = async (row: any) => {
    setBusyId(row.id);
    try {
      const { error } = await supabase
        .from('historical_case_sheet_staging')
        .update({ review_status: 'rejected', reviewed_at: new Date().toISOString() })
        .eq('id', row.id);
      if (error) throw error;
      toast.success('Case sheet discarded');
      await refetch();
    } catch (e: any) {
      toast.error('Could not discard', { description: e?.message });
    } finally {
      setBusyId(null);
    }
  };

  const pending = rows.filter((r: any) => r.review_status === 'pending');

  const approveAll = async () => {
    let skipped = 0;
    for (const row of pending) {
      if (row.is_duplicate) {
        skipped += 1;
        continue;
      }
      // eslint-disable-next-line no-await-in-loop
      await approve(row);
    }
    if (skipped) {
      toast.info(`${skipped} duplicate row(s) skipped — approve them individually to override.`);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-[96vw] xl:max-w-6xl max-h-[92vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>Review extracted case sheets</DialogTitle>
            <DialogDescription>
              Each row is one detected visit. Check the values against the source scan, edit anything
              that needs fixing, then approve to add it to the patient's records.
            </DialogDescription>
          </DialogHeader>

          {isLoading ? (
            <div className="py-16 text-center text-sm text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2" /> Loading extraction results…
            </div>
          ) : rows.length === 0 ? (
            <div className="py-16 text-center text-sm text-muted-foreground">
              Nothing to review for this import.
            </div>
          ) : (
            <div className="flex-1 min-h-0 grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
              {/* Rows */}
              <ScrollArea className="min-h-0 rounded-lg border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-32">Visit date</TableHead>
                      <TableHead className="min-w-[180px]">Diagnosis</TableHead>
                      <TableHead className="min-w-[180px]">Chief complaint</TableHead>
                      <TableHead className="w-24">Confidence</TableHead>
                      <TableHead className="w-40">Duplicate</TableHead>
                      <TableHead className="w-24">Source</TableHead>
                      <TableHead className="w-28">Status</TableHead>
                      <TableHead className="w-36 text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row: any) => {
                      const editable = row.review_status === 'pending';
                      return (
                      <TableRow
                        key={row.id}
                        data-state={selected?.id === row.id ? 'selected' : undefined}
                        onClick={() => setSelectedId(row.id)}
                        className="cursor-pointer align-top"
                      >
                        <TableCell className="text-xs">
                          {editable ? (
                            <Input
                              type="date"
                              className="h-7 text-xs"
                              value={dateOf(row)}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) =>
                                setDateEdits((prev) => ({ ...prev, [row.id]: e.target.value }))
                              }
                            />
                          ) : row.visit_date ? (
                            format(new Date(row.visit_date), 'dd MMM yyyy')
                          ) : (
                            <span className="text-muted-foreground">No date</span>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          {editable ? (
                            <Input
                              className="h-7 text-xs"
                              value={valueOf(row, 'primary_diagnosis')}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => setValue(row.id, 'primary_diagnosis', e.target.value)}
                            />
                          ) : (
                            <span className="block max-w-[220px] truncate">
                              {valueOf(row, 'primary_diagnosis')}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          {editable ? (
                            <Input
                              className="h-7 text-xs"
                              value={valueOf(row, 'chief_complaint')}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => setValue(row.id, 'chief_complaint', e.target.value)}
                            />
                          ) : (
                            <span className="block max-w-[220px] truncate">
                              {valueOf(row, 'chief_complaint')}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          {row.confidence != null ? `${Math.round(Number(row.confidence))}%` : '—'}
                        </TableCell>
                        <TableCell>
                          {row.is_duplicate ? (
                            <div className="flex items-start gap-1 text-[10px] text-amber-600">
                              <AlertTriangle className="h-3 w-3 mt-0.5 shrink-0" />
                              <span>{row.duplicate_reason || 'Possible duplicate'}</span>
                            </div>
                          ) : (
                            <span className="text-[10px] text-muted-foreground">No match</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {(row.source_document_urls ?? []).length > 0 ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPreviewUrl(row.source_document_urls[0]);
                              }}
                            >
                              <Eye className="h-3.5 w-3.5 mr-1" /> View
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={row.review_status === 'approved' ? 'default' : 'secondary'}
                            className="text-[10px] font-normal capitalize"
                          >
                            {row.review_status}
                          </Badge>
                          {hasChanges(row) && (
                            <div className="mt-1 text-[10px] text-muted-foreground">Edited</div>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {editable ? (
                            <div className="flex justify-end gap-1">
                              {hasChanges(row) && (
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7"
                                  disabled={busyId === row.id}
                                  aria-label="Save corrections"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    saveRowManually(row);
                                  }}
                                >
                                  <Save className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7"
                                disabled={busyId === row.id}
                                aria-label={row.is_duplicate ? 'Import anyway' : 'Approve'}
                                title={row.is_duplicate ? 'Import anyway (duplicate)' : 'Approve'}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (row.is_duplicate) {
                                    setDuplicateRow(row);
                                    return;
                                  }
                                  approve(row);
                                }}
                              >
                                {busyId === row.id
                                  ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  : <Check className="h-3.5 w-3.5" />}
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7"
                                disabled={busyId === row.id}
                                aria-label="Discard"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  reject(row);
                                }}
                              >
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">Done</span>
                          )}
                        </TableCell>
                      </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </ScrollArea>

              {/* Detail editor */}
              <ScrollArea className="min-h-0 rounded-lg border border-border">
                {selected ? (
                  <div className="p-3 space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">Visit date</span>
                      <Input
                        type="date"
                        className="h-8 text-xs"
                        value={selected.visit_date ?? ''}
                        onChange={async (e) => {
                          const value = e.target.value || null;
                          await supabase
                            .from('historical_case_sheet_staging')
                            .update({ visit_date: value })
                            .eq('id', selected.id);
                          refetch();
                        }}
                        disabled={selected.review_status !== 'pending'}
                      />
                    </div>

                    {FIELDS.map((f) => (
                      <div key={f.key} className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-medium">{f.label}</label>
                          <ProvenanceBadge kind={selected.field_provenance?.[f.key]} />
                        </div>
                        {f.long ? (
                          <Textarea
                            rows={2}
                            className="text-xs"
                            value={valueOf(selected, f.key)}
                            disabled={selected.review_status !== 'pending'}
                            onChange={(e) => setValue(selected.id, f.key, e.target.value)}
                          />
                        ) : (
                          <Input
                            className="h-8 text-xs"
                            value={valueOf(selected, f.key)}
                            disabled={selected.review_status !== 'pending'}
                            onChange={(e) => setValue(selected.id, f.key, e.target.value)}
                          />
                        )}
                      </div>
                    ))}

                    {Array.isArray((selected.extracted_data as any)?.medications_prescribed) &&
                      (selected.extracted_data as any).medications_prescribed.length > 0 && (
                        <div className="space-y-1">
                          <div className="text-xs font-medium">Medications</div>
                          <div className="rounded-md border border-border divide-y divide-border">
                            {(selected.extracted_data as any).medications_prescribed.map((m: any, i: number) => (
                              <div key={i} className="px-2 py-1.5 text-[11px]">
                                <span className="font-medium">{m?.name ?? 'NA'}</span>
                                {m?.strength && m.strength !== 'NA' ? ` · ${m.strength}` : ''}
                                {m?.frequency && m.frequency !== 'NA' ? ` · ${m.frequency}` : ''}
                                {m?.duration && m.duration !== 'NA' ? ` · ${m.duration}` : ''}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-muted-foreground">
                    Select a row to review its fields
                  </div>
                )}
              </ScrollArea>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
            <Button onClick={approveAll} disabled={!pending.length || !!busyId}>
              {busyId && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Approve all ({pending.length})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Source scan preview */}
      <Dialog open={!!previewUrl} onOpenChange={(o) => !o && setPreviewUrl(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Source document</DialogTitle>
          </DialogHeader>
          {previewUrl && (previewUrl.includes('.pdf') ? (
            <iframe src={previewUrl} title="Source document" className="w-full h-[70vh] rounded-md border border-border" />
          ) : (
            <img src={previewUrl} alt="Scanned historical case sheet" className="w-full max-h-[70vh] object-contain rounded-md" />
          ))}
        </DialogContent>
      </Dialog>

      {/* Duplicate confirmation */}
      <AlertDialog open={!!duplicateRow} onOpenChange={(o) => !o && setDuplicateRow(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>This looks like a duplicate</AlertDialogTitle>
            <AlertDialogDescription>
              {duplicateRow?.duplicate_reason || 'A similar case sheet already exists for this patient.'}{' '}
              Importing it again will create a second record for the same visit.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const row = duplicateRow;
                setDuplicateRow(null);
                if (row) approve(row, true);
              }}
            >
              Import anyway
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default HistoricalImportReviewDialog;
