/**
 * Bulk importer for clinic document masters.
 *
 * Clinics drop many files at once (letterhead, prescription format, consent
 * forms, questionnaires), set each file's category / branch / procedure mapping
 * in one grid, then upload them in a single run. Each row goes through the same
 * `uploadTemplate` path the single-file uploader uses, so versioning, approval
 * and audit logging stay identical.
 */
import { useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  CheckCircle2,
  FileUp,
  Loader2,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import {
  CLINIC_DOCUMENT_CATEGORY_LABEL,
  IMAGE_FRIENDLY_CATEGORIES,
  useClinicDocumentTemplates,
  type ClinicDocumentCategory,
} from '@/hooks/useClinicDocumentTemplates';

const CATEGORY_OPTIONS: ClinicDocumentCategory[] = [
  'letterhead',
  'prescription_format',
  'consent',
  'questionnaire',
  'other',
];

/** Categories that support a procedure mapping. */
const PROCEDURE_CATEGORIES: ClinicDocumentCategory[] = ['consent', 'questionnaire'];

const DOC_RE = /\.(pdf|docx?)$/i;
const IMAGE_RE = /\.(png|jpe?g|webp)$/i;

/** Best-effort category from the file name so a 20-file drop is mostly pre-filled. */
const guessCategory = (name: string): ClinicDocumentCategory => {
  const n = name.toLowerCase();
  if (/(letter\s*head|letterhead|header|footer|branding)/.test(n)) return 'letterhead';
  if (/(prescription|rx|presc)/.test(n)) return 'prescription_format';
  if (/(consent|authorisation|authorization|waiver)/.test(n)) return 'consent';
  if (/(question|intake|history\s*form|assessment\s*form)/.test(n)) return 'questionnaire';
  return 'other';
};

interface PendingRow {
  key: string;
  file: File;
  templateName: string;
  category: ClinicDocumentCategory;
  branchId: string;
  procedureId: string;
  language: string;
  status: 'pending' | 'uploading' | 'done' | 'failed';
  message?: string;
}

interface BulkDocumentTemplateImportProps {
  clinicId: string | null;
  /** Allow uploading straight as approved (clinic admins / deployment officers). */
  canApprove?: boolean;
  className?: string;
  onChanged?: () => void;
}

export function BulkDocumentTemplateImport({
  clinicId,
  canApprove = true,
  className,
  onChanged,
}: BulkDocumentTemplateImportProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<PendingRow[]>([]);
  const [dragging, setDragging] = useState(false);
  const [approveOnUpload, setApproveOnUpload] = useState(false);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);

  const { uploadTemplate } = useClinicDocumentTemplates({ clinicId });

  const { data: branches = [] } = useQuery({
    queryKey: ['clinicBranchesForTemplates', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data } = await supabase
        .from('clinic_branches')
        .select('id, branch_name')
        .eq('clinic_id', clinicId!)
        .order('branch_name');
      return data ?? [];
    },
  });

  const { data: procedures = [] } = useQuery({
    queryKey: ['clinicProceduresForTemplates', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data } = await supabase
        .from('clinic_procedures')
        .select('id, procedure_name')
        .eq('clinic_id', clinicId!)
        .order('procedure_name')
        .limit(500);
      return data ?? [];
    },
  });

  const counts = useMemo(
    () => ({
      total: rows.length,
      done: rows.filter((r) => r.status === 'done').length,
      failed: rows.filter((r) => r.status === 'failed').length,
    }),
    [rows]
  );

  const addFiles = (files: FileList | File[] | null) => {
    if (!files) return;
    const accepted: PendingRow[] = [];
    const rejected: string[] = [];

    Array.from(files).forEach((file) => {
      const isDoc = DOC_RE.test(file.name);
      const isImage = IMAGE_RE.test(file.name);
      if (!isDoc && !isImage) {
        rejected.push(file.name);
        return;
      }
      let category = guessCategory(file.name);
      // Images are only valid for branding-style categories.
      if (isImage && !IMAGE_FRIENDLY_CATEGORIES.includes(category)) category = 'letterhead';
      accepted.push({
        key: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        templateName: file.name.replace(/\.[^.]+$/, ''),
        category,
        branchId: 'all',
        procedureId: 'none',
        language: 'en',
        status: 'pending',
      });
    });

    if (rejected.length) {
      toast.error(`Skipped ${rejected.length} unsupported file(s): PDF, DOC, DOCX, PNG, JPG or WebP only.`);
    }
    if (accepted.length) setRows((prev) => [...prev, ...accepted]);
  };

  const patchRow = (key: string, patch: Partial<PendingRow>) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const removeRow = (key: string) => setRows((prev) => prev.filter((r) => r.key !== key));

  const categoryError = (row: PendingRow): string | null => {
    if (!row.templateName.trim()) return 'Name required';
    if (IMAGE_RE.test(row.file.name) && !IMAGE_FRIENDLY_CATEGORIES.includes(row.category)) {
      return 'Images only for letterhead / prescription format / other';
    }
    return null;
  };

  const blockingRows = rows.filter((r) => r.status !== 'done' && categoryError(r));

  const uploadAll = async () => {
    if (!clinicId) {
      toast.error('Select a clinic first.');
      return;
    }
    const queue = rows.filter((r) => r.status === 'pending' || r.status === 'failed');
    if (!queue.length) {
      toast.error('Add at least one file.');
      return;
    }
    if (blockingRows.length) {
      toast.error('Fix the highlighted rows first.');
      return;
    }

    setRunning(true);
    setProgress(0);
    let processed = 0;

    for (const row of queue) {
      patchRow(row.key, { status: 'uploading', message: undefined });
      try {
        await uploadTemplate({
          file: row.file,
          clinicId,
          category: row.category,
          templateName: row.templateName.trim(),
          language: row.language,
          branchId: row.branchId === 'all' ? null : row.branchId,
          procedureIds:
            PROCEDURE_CATEGORIES.includes(row.category) && row.procedureId !== 'none'
              ? [row.procedureId]
              : [],
          approveImmediately: canApprove && approveOnUpload,
        });
        patchRow(row.key, { status: 'done', message: 'Uploaded' });
      } catch (error: any) {
        patchRow(row.key, {
          status: 'failed',
          message: error?.message || 'Upload failed',
        });
      }
      processed += 1;
      setProgress(Math.round((processed / queue.length) * 100));
    }

    setRunning(false);
    onChanged?.();
    if (inputRef.current) inputRef.current.value = '';
  };

  const procedureNameById = useMemo(
    () => new Map((procedures as any[]).map((p) => [p.id, p.procedure_name])),
    [procedures]
  );

  return (
    <div className={cn('space-y-4', className)}>
      <Card
        className={cn(
          'border-dashed transition-colors',
          dragging ? 'border-primary bg-accent/40' : 'border-border'
        )}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
      >
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <FileUp className="h-8 w-8 text-muted-foreground" />
          <div>
            <p className="text-body-sm font-medium">Drop your document masters here</p>
            <p className="text-body-xs text-muted-foreground">
              Letterhead, prescription formats, consent forms and questionnaires — PDF, DOC, DOCX,
              PNG, JPG or WebP, up to 20 MB each.
            </p>
          </div>
          <input
            ref={inputRef}
            type="file"
            multiple
            className="hidden"
            accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp"
            onChange={(e) => addFiles(e.target.files)}
          />
          <Button variant="outline" onClick={() => inputRef.current?.click()} disabled={running}>
            <Upload className="mr-2 h-4 w-4" /> Choose files
          </Button>
        </CardContent>
      </Card>

      {rows.length > 0 && (
        <Card>
          <CardContent className="space-y-4 pt-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{counts.total} file(s)</Badge>
                {counts.done > 0 && (
                  <Badge className="bg-primary/10 text-primary">{counts.done} uploaded</Badge>
                )}
                {counts.failed > 0 && <Badge variant="destructive">{counts.failed} failed</Badge>}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {canApprove && (
                  <div className="flex items-center gap-2">
                    <Switch
                      id="bulk-approve"
                      checked={approveOnUpload}
                      onCheckedChange={setApproveOnUpload}
                      disabled={running}
                    />
                    <Label htmlFor="bulk-approve" className="text-body-xs">
                      Approve immediately
                    </Label>
                  </div>
                )}
                <Button variant="ghost" onClick={() => setRows([])} disabled={running}>
                  Clear
                </Button>
                <Button onClick={uploadAll} disabled={running || !clinicId}>
                  {running ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Uploading…
                    </>
                  ) : (
                    <>
                      <Upload className="mr-2 h-4 w-4" /> Upload all
                    </>
                  )}
                </Button>
              </div>
            </div>

            {running && <Progress value={progress} />}

            {blockingRows.length > 0 && (
              <p className="flex items-center gap-2 text-body-xs text-destructive">
                <AlertTriangle className="h-3.5 w-3.5" />
                {blockingRows.length} row(s) need attention before upload.
              </p>
            )}

            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[200px]">Template name</TableHead>
                    <TableHead className="min-w-[180px]">Category</TableHead>
                    <TableHead className="min-w-[180px]">Branch</TableHead>
                    <TableHead className="min-w-[200px]">Procedure</TableHead>
                    <TableHead className="min-w-[110px]">Language</TableHead>
                    <TableHead className="min-w-[150px]">Status</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => {
                    const error = categoryError(row);
                    const locked = running || row.status === 'done';
                    return (
                      <TableRow key={row.key}>
                        <TableCell>
                          <Input
                            value={row.templateName}
                            onChange={(e) => patchRow(row.key, { templateName: e.target.value })}
                            disabled={locked}
                            className={cn('h-9', error && 'border-destructive')}
                          />
                          <p className="mt-1 truncate text-body-xs text-muted-foreground">
                            {row.file.name}
                          </p>
                        </TableCell>
                        <TableCell>
                          <Select
                            value={row.category}
                            onValueChange={(value) =>
                              patchRow(row.key, {
                                category: value as ClinicDocumentCategory,
                                procedureId: PROCEDURE_CATEGORIES.includes(
                                  value as ClinicDocumentCategory
                                )
                                  ? row.procedureId
                                  : 'none',
                              })
                            }
                            disabled={locked}
                          >
                            <SelectTrigger className="h-9">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {CATEGORY_OPTIONS.map((c) => (
                                <SelectItem key={c} value={c}>
                                  {CLINIC_DOCUMENT_CATEGORY_LABEL[c]}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Select
                            value={row.branchId}
                            onValueChange={(value) => patchRow(row.key, { branchId: value })}
                            disabled={locked}
                          >
                            <SelectTrigger className="h-9">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">All branches</SelectItem>
                              {(branches as any[]).map((b) => (
                                <SelectItem key={b.id} value={b.id}>
                                  {b.branch_name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          {PROCEDURE_CATEGORIES.includes(row.category) ? (
                            <Select
                              value={row.procedureId}
                              onValueChange={(value) => patchRow(row.key, { procedureId: value })}
                              disabled={locked}
                            >
                              <SelectTrigger className="h-9">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">Not procedure-specific</SelectItem>
                                {(procedures as any[]).map((p) => (
                                  <SelectItem key={p.id} value={p.id}>
                                    {p.procedure_name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          ) : (
                            <span className="text-body-xs text-muted-foreground">
                              Not applicable
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Select
                            value={row.language}
                            onValueChange={(value) => patchRow(row.key, { language: value })}
                            disabled={locked}
                          >
                            <SelectTrigger className="h-9">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="en">English</SelectItem>
                              <SelectItem value="hi">Hindi</SelectItem>
                              <SelectItem value="mr">Marathi</SelectItem>
                              <SelectItem value="gu">Gujarati</SelectItem>
                              <SelectItem value="ta">Tamil</SelectItem>
                              <SelectItem value="te">Telugu</SelectItem>
                              <SelectItem value="kn">Kannada</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          {row.status === 'uploading' && (
                            <span className="flex items-center gap-1.5 text-body-xs text-muted-foreground">
                              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Uploading
                            </span>
                          )}
                          {row.status === 'done' && (
                            <span className="flex items-center gap-1.5 text-body-xs text-primary">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Uploaded
                            </span>
                          )}
                          {row.status === 'failed' && (
                            <span className="flex items-center gap-1.5 text-body-xs text-destructive">
                              <XCircle className="h-3.5 w-3.5" /> {row.message}
                            </span>
                          )}
                          {row.status === 'pending' && (
                            <span className="text-body-xs text-muted-foreground">
                              {error ?? 'Ready'}
                            </span>
                          )}
                          {row.status === 'done' && row.procedureId !== 'none' && (
                            <p className="text-body-xs text-muted-foreground">
                              → {procedureNameById.get(row.procedureId)}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => removeRow(row.key)}
                            disabled={running}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
