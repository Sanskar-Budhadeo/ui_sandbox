import { notifyMissingReferrals } from "@/lib/patients/referralImportNotice";
import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  Upload,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  Loader2,
  X,
} from 'lucide-react';
import { ExcelColumnMapper } from '@/components/bulk-upload/ExcelColumnMapper';
import {
  PATIENT_IMPORT_FIELDS,
  downloadStandardPatientTemplate,
} from '@/components/bulk-upload/patientImportUtils';
import { importRowErrors, parseImportDate } from '@/lib/supabase-shared/importSafety';
import { normalizePhone, validatePhone } from '@/lib/phone';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  doctorId: string;
  onCompleted?: () => void;
}

type Step = 'upload' | 'map' | 'preview' | 'uploading' | 'result';

interface RowResult {
  rowIndex: number;
  status: 'inserted' | 'linked' | 'skipped' | 'error' | 'failed';
  patientName: string;
  patientId?: string;
  error?: string;
}

const BulkImportPatientsDialog: React.FC<Props> = ({ open, onOpenChange, doctorId, onCompleted }) => {
  const [step, setStep] = useState<Step>('upload');
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [sheetName, setSheetName] = useState<string>('');
  const [rows, setRows] = useState<Record<string, any>[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<RowResult[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [summary, setSummary] = useState<{ total: number; inserted: number; linked: number; errors: number } | null>(null);

  const reset = () => {
    setStep('upload');
    setWorkbook(null);
    setSheetName('');
    setRows([]);
    setHeaders([]);
    setMapping({});
    setProgress(0);
    setResults([]);
    setSessionId(null);
    setSummary(null);
  };

  const handleDownloadTemplate = (format: 'xlsx' | 'csv' = 'xlsx') => {
    downloadStandardPatientTemplate(format);
  };

  const handleFile = async (file: File) => {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    setWorkbook(wb);
    const first = wb.SheetNames[0];
    setSheetName(first);
    loadSheet(wb, first);
  };

  const loadSheet = (wb: XLSX.WorkBook, name: string) => {
    const ws = wb.Sheets[name];
    const json = XLSX.utils.sheet_to_json<Record<string, any>>(ws, { defval: '' });
    setRows(json);
    const hdrs = json.length > 0 ? Object.keys(json[0]) : [];
    setHeaders(hdrs);
    setStep('map');
  };

  const requiredOk = !!mapping.patientName && !!mapping.phone;

  const previewRows = useMemo(() => rows.slice(0, 20), [rows]);

  const validatedRows = useMemo(() => {
    const idCounts = new Map<string, number>();
    rows.forEach(r => {
      const id = mapping.clinicPatientId ? String(r[mapping.clinicPatientId] ?? '').trim().toLowerCase() : '';
      if (id) idCounts.set(id, (idCounts.get(id) ?? 0) + 1);
    });
    return rows.map((r, idx) => {
      const phoneRaw = String(r[mapping.phone] ?? '').trim();
      const name = String(r[mapping.patientName] ?? '').trim();
      const errors = importRowErrors({ name, phone: phoneRaw,
        email: mapping.email ? String(r[mapping.email] ?? '') : '',
        birthDate: mapping.birthDate ? String(r[mapping.birthDate] ?? '') : '',
      }, validatePhone(phoneRaw).valid);
      const id = mapping.clinicPatientId ? String(r[mapping.clinicPatientId] ?? '').trim().toLowerCase() : '';
      if (id && (idCounts.get(id) ?? 0) > 1) errors.push('Patient ID is repeated in this spreadsheet');
      return { idx, ok: errors.length === 0, errors, name, phone: normalizePhone(phoneRaw) };
    });
  }, [rows, mapping]);

  const validCount = validatedRows.filter((r) => r.ok).length;

  const startUpload = async () => {
    if (!validCount || !doctorId) return;
    setStep('uploading');
    setProgress(0);
    setResults([]);
    const allResults: RowResult[] = validatedRows.filter(r => !r.ok).map(r => ({
      rowIndex: r.idx + 2, status: 'error', patientName: r.name, error: r.errors.join('; '),
    }));
    let recordedSessionId: string | null = null;
    const batchSize = 10;

    const payload = rows.map((r, idx) => ({
      rowIndex: idx + 2, // header is row 1 in source spreadsheet
      clinicPatientId: mapping.clinicPatientId ? String(r[mapping.clinicPatientId] ?? '').trim() || null : null,
      patientName: String(r[mapping.patientName] ?? '').trim(),
      phone: normalizePhone(String(r[mapping.phone] ?? '')),
      email: mapping.email ? String(r[mapping.email] ?? '').trim() || null : null,
      birthDate: mapping.birthDate ? parseImportDate(r[mapping.birthDate]) : null,
      gender: mapping.gender ? String(r[mapping.gender] ?? '').trim() || null : null,
      language: mapping.language ? String(r[mapping.language] ?? '').trim() || null : null,
      address: mapping.address ? String(r[mapping.address] ?? '').trim() || null : null,
      occupation: mapping.occupation ? String(r[mapping.occupation] ?? '').trim() || null : null,
      reference: mapping.reference ? String(r[mapping.reference] ?? '').trim() || null : null,
      referredByPatient: mapping.referredByPatient ? String(r[mapping.referredByPatient] ?? '').trim() || null : null,
      referredByDoctor: mapping.referredByDoctor ? String(r[mapping.referredByDoctor] ?? '').trim() || null : null,
      medicalConditions: mapping.medicalConditions ? String(r[mapping.medicalConditions] ?? '').trim() || null : null,
      allergies: mapping.allergies ? String(r[mapping.allergies] ?? '').trim() || null : null,
    })).filter((_, idx) => validatedRows[idx]?.ok);

    for (let i = 0; i < payload.length; i += batchSize) {
      const chunk = payload.slice(i, i + batchSize);
      try {
        const { data, error } = await supabase.functions.invoke('bulk-import-patients', {
          body: { doctorId, rows: chunk, finalChunk: i + batchSize >= payload.length },
        });
        if (error) throw error;
        if (data?.sessionId) recordedSessionId = data.sessionId;
        notifyMissingReferrals(data?.referralMatch);
        if (data?.results) allResults.push(...data.results.map((result: RowResult, idx: number) => ({
          ...result, rowIndex: chunk[idx]?.rowIndex ?? result.rowIndex,
          status: result.status === 'failed' ? 'error' : result.status,
        })));
      } catch (e: any) {
        chunk.forEach((c) =>
          allResults.push({
            rowIndex: c.rowIndex,
            status: 'error',
            patientName: c.patientName,
            error: e?.message || 'Batch failed',
          }),
        );
      }
      setProgress(Math.round(Math.min(100, ((i + chunk.length) / payload.length) * 100)));
      setResults([...allResults]);
    }

    if (recordedSessionId) {
      setSessionId(recordedSessionId);
    }

    const sum = {
      total: allResults.length,
      inserted: allResults.filter((r) => r.status === 'inserted').length,
      linked: allResults.filter((r) => r.status === 'linked').length,
      errors: allResults.filter((r) => r.status === 'error').length,
    };
    setSummary(sum);
    setStep('result');
    if (sum.inserted > 0 || sum.linked > 0) {
      toast.success(`Imported ${sum.inserted + sum.linked} patient(s). ${sum.errors} errors.`);
      onCompleted?.();
    } else {
      toast.error(`Import complete with ${sum.errors} error(s).`);
    }
  };

  const downloadErrors = () => {
    const errs = results.filter((r) => r.status === 'error');
    if (errs.length === 0) return;
    const ws = XLSX.utils.json_to_sheet(
      errs.map((e) => ({ ...rows[e.rowIndex - 2], 'Sheet Row': e.rowIndex, 'Why invalid?': e.error })),
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Errors');
    XLSX.writeFile(wb, 'patient-import-errors.xlsx');
  };

  const downloadInvalid = () => {
    const ws = XLSX.utils.json_to_sheet(validatedRows.filter(r => !r.ok).map(r => ({
      ...rows[r.idx], 'Sheet Row': r.idx + 2, 'Why invalid?': r.errors.join('; '),
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Invalid Data');
    XLSX.writeFile(wb, 'invalid-patients.xlsx');
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) reset();
      }}
    >
      <SheetContent side="right" className="w-full sm:max-w-2xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Upload className="h-4 w-4" /> Import Patients
          </SheetTitle>
          <SheetDescription>
            Patient import
          </SheetDescription>
        </SheetHeader>

        {/* Step indicator */}
        <div className="mt-4 flex items-center gap-2 text-xs">
          {(['upload', 'map', 'preview', 'uploading', 'result'] as Step[]).map((s, i) => (
            <React.Fragment key={s}>
              <Badge variant={step === s ? 'default' : 'outline'} className="capitalize">
                {i + 1}. {s}
              </Badge>
              {i < 4 && <span className="text-muted-foreground">→</span>}
            </React.Fragment>
          ))}
        </div>

        {/* Step: Upload */}
        {step === 'upload' && (
          <div className="mt-6 space-y-4">
            <div className="rounded-lg border border-dashed p-6 text-center">
              <FileSpreadsheet className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm font-medium">Choose a .xlsx or .csv file</p>
              <p className="text-xs text-muted-foreground mt-1">
                Use the template for the cleanest mapping.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <Button variant="outline" size="sm" onClick={() => handleDownloadTemplate('xlsx')}>
                  <Download className="h-4 w-4 mr-1.5" /> Download Template (.xlsx)
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleDownloadTemplate('csv')}>
                  <Download className="h-4 w-4 mr-1.5" /> Download Template (.csv)
                </Button>
                <Label htmlFor="patient-import-file" className="cursor-pointer">
                  <Button asChild size="sm">
                    <span>
                      <Upload className="h-4 w-4 mr-1.5" /> Choose file
                    </span>
                  </Button>
                </Label>
                <input
                  id="patient-import-file"
                  type="file"
                  className="hidden"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFile(f);
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Step: Map */}
        {step === 'map' && (
          <div className="mt-6">
            <ExcelColumnMapper
              fields={PATIENT_IMPORT_FIELDS}
              detectedHeaders={headers}
              rawRows={rows}
              initialMapping={mapping}
              onMappingChange={setMapping}
              onCancel={() => setStep('upload')}
              onProceed={(m) => {
                setMapping(m);
                setStep('preview');
              }}
            />
          </div>
        )}

        {/* Step: Preview */}
        {step === 'preview' && (
          <div className="mt-6 space-y-4">
            <div className="flex items-center gap-3 text-xs">
              <Badge variant="outline" className="text-scoring-excellent border-scoring-excellent/40">
                {validCount} valid
              </Badge>
              {rows.length - validCount > 0 && (
                <Badge variant="outline" className="text-scoring-poor border-scoring-poor/40">
                  {rows.length - validCount} invalid
                </Badge>
              )}
              <span className="text-muted-foreground">
                Showing first {previewRows.length} of {rows.length}
              </span>
            </div>

            {rows.length > validCount && (
              <Button variant="outline" size="sm" onClick={downloadInvalid}>
                <Download className="h-4 w-4 mr-1.5" /> Download invalid data ({rows.length - validCount})
              </Button>
            )}

            <div className="border rounded-md overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8"></TableHead>
                    <TableHead>Clinic Patient ID</TableHead>
                    <TableHead>Full Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>DOB</TableHead>
                    <TableHead>Gender</TableHead>
                    <TableHead>Language</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Medical Conditions</TableHead>
                    <TableHead>Allergies</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {previewRows.map((r, i) => {
                    const v = validatedRows[i];
                    return (
                      <TableRow key={i}>
                        <TableCell>
                          {v?.ok ? (
                            <CheckCircle2 className="h-4 w-4 text-scoring-excellent" />
                          ) : (
                            <AlertTriangle className="h-4 w-4 text-scoring-poor" />
                          )}
                        </TableCell>
                        <TableCell className="text-xs font-mono">{mapping.clinicPatientId ? String(r[mapping.clinicPatientId] ?? '') : '-'}</TableCell>
                        <TableCell className="text-xs font-medium">{String(r[mapping.patientName] ?? '')}</TableCell>
                        <TableCell className="text-xs">{String(r[mapping.phone] ?? '')}</TableCell>
                        <TableCell className="text-xs">{mapping.email ? String(r[mapping.email] ?? '') : ''}</TableCell>
                        <TableCell className="text-xs">{mapping.birthDate ? String(r[mapping.birthDate] ?? '') : ''}</TableCell>
                        <TableCell className="text-xs">{mapping.gender ? String(r[mapping.gender] ?? '') : ''}</TableCell>
                        <TableCell className="text-xs">{mapping.language ? String(r[mapping.language] ?? '') : ''}</TableCell>
                        <TableCell className="text-xs">{mapping.reference ? String(r[mapping.reference] ?? '') : ''}</TableCell>
                        <TableCell className="text-xs max-w-[120px] truncate">{mapping.medicalConditions ? String(r[mapping.medicalConditions] ?? '') : ''}</TableCell>
                        <TableCell className="text-xs max-w-[120px] truncate">{mapping.allergies ? String(r[mapping.allergies] ?? '') : ''}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            <div className="flex items-center justify-between pt-3 border-t">
              <Button variant="ghost" size="sm" onClick={() => setStep('map')}>
                <ArrowLeft className="h-4 w-4 mr-1" /> Back to mapping
              </Button>
              <Button size="sm" onClick={startUpload} disabled={validCount === 0}>
                <Upload className="h-4 w-4 mr-1.5" /> Import {validCount} patient{validCount === 1 ? '' : 's'}
              </Button>
            </div>
          </div>
        )}

        {/* Step: Uploading */}
        {step === 'uploading' && (
          <div className="mt-6 space-y-4">
            <div className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-sm">Importing patients…</span>
            </div>
            <Progress value={progress} className="h-2" />
            <p className="text-xs text-muted-foreground">{progress}% complete · {results.length} of {rows.length} processed</p>
          </div>
        )}

        {/* Step: Result */}
        {step === 'result' && summary && (
          <div className="mt-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              <div className="rounded-md border p-3 text-center">
                <div className="text-xl font-bold">{summary.total}</div>
                <div className="text-[10px] text-muted-foreground uppercase">Total</div>
              </div>
              <div className="rounded-md border p-3 text-center bg-scoring-excellent/5 border-scoring-excellent/30">
                <div className="text-xl font-bold text-scoring-excellent">{summary.inserted}</div>
                <div className="text-[10px] text-muted-foreground uppercase">Inserted</div>
              </div>
              <div className="rounded-md border p-3 text-center bg-category-cosmetic/5 border-category-cosmetic/30">
                <div className="text-xl font-bold text-category-cosmetic">{summary.linked}</div>
                <div className="text-[10px] text-muted-foreground uppercase">Linked</div>
              </div>
              <div className="rounded-md border p-3 text-center bg-scoring-poor/5 border-scoring-poor/30">
                <div className="text-xl font-bold text-scoring-poor">{summary.errors}</div>
                <div className="text-[10px] text-muted-foreground uppercase">Errors</div>
              </div>
            </div>

            {sessionId && (
              <div className="rounded-md bg-muted/60 p-3 border text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Import Session ID:</span>
                  <span className="font-mono font-semibold select-all text-primary">{sessionId}</span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Super Admins can use this session ID to inspect audit logs or roll back this import batch if needed.
                </p>
              </div>
            )}

            {summary.errors > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium">Error details</p>
                  <Button variant="outline" size="sm" onClick={downloadErrors}>
                    <Download className="h-3.5 w-3.5 mr-1" /> Download errors
                  </Button>
                </div>
                <div className="border rounded-md max-h-64 overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-12">Row</TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Reason</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {results
                        .filter((r) => r.status === 'error')
                        .map((r, i) => (
                          <TableRow key={i}>
                            <TableCell className="text-xs">{r.rowIndex}</TableCell>
                            <TableCell className="text-xs">{r.patientName}</TableCell>
                            <TableCell className="text-xs text-scoring-poor">{r.error}</TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t">
              <Button variant="outline" size="sm" onClick={reset}>
                Import another file
              </Button>
              <Button size="sm" onClick={() => onOpenChange(false)}>
                <X className="h-4 w-4 mr-1" /> Close
              </Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};

export { BulkImportPatientsDialog };
export default BulkImportPatientsDialog;
