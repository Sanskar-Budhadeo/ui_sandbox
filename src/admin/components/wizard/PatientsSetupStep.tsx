import { notifyMissingReferrals } from "@/lib/patients/referralImportNotice";
import { BulkProgressDialog } from '@/components/shared/BulkProgressDialog';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Upload, FileSpreadsheet, Plus, Trash2, Download, Users, RefreshCw, AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { ExcelColumnMapper } from '@/components/bulk-upload/ExcelColumnMapper';
import {
  PATIENT_IMPORT_FIELDS,
  downloadStandardPatientTemplate,
  parseImportDate,
} from '@/components/bulk-upload/patientImportUtils';
import { readEdgeFunctionError } from '@/lib/edgeFunctionError';
import { SectionInfoTooltip } from '@/components/ui/SectionInfoTooltip';
import {
  fetchExistingClinicPatientIndex,
  deduplicatePatientRows,
  ExistingClinicPatientIndex,
  ClassifiedPatientRow,
  RowReviewResolution,
} from '@/clinic-admin/lib/patientImportDeduplicator';
import { SharedPhoneReviewDialog } from '@/clinic-admin/components/SharedPhoneReviewDialog';

interface PatientRow {
  clinic_patient_id?: string;
  name: string;
  phone?: string;
  email?: string;
  gender?: string;
  birth_date?: string;
  language?: string;
  address?: string;
  occupation?: string;
  reference?: string;
  referredByPatient?: string;
  referredByDoctor?: string;
  medical_conditions?: string;
  allergies?: string;
  resolution?: string;
  familyRelation?: {
    relatedPatientId: string;
    relationType: string;
  };
}

interface Props {
  clinicId: string;
}

type RowClass = 'auth' | 'phone_only' | 'invalid';

function classify(r: PatientRow): { cls: RowClass; reason?: string } {
  const name = (r.name || '').trim();
  const email = (r.email || '').trim();
  const phone = (r.phone || '').replace(/\D+/g, '');
  if (!name) return { cls: 'invalid', reason: 'Missing name' };
  if (!email && phone.length < 10) return { cls: 'invalid', reason: 'Missing email/phone' };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { cls: 'invalid', reason: 'Bad email' };
  if (email) return { cls: 'auth' };
  return { cls: 'phone_only' };
}

interface ManualPatientRow extends PatientRow {
  _id: string;
}

const createEmptyManualRow = (): ManualPatientRow => ({
  _id: `row_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  name: '',
  phone: '',
  email: '',
});

// ─── Isolated manual row card ─────────────────────────────────────────────────
// Extracting this into its own memo'd component prevents every keystroke from
// re-rendering ALL rows (the parent no longer mounts/unmounts sibling inputs).
interface ManualRowCardProps {
  row: ManualPatientRow;
  onUpdate: (id: string, patch: Partial<ManualPatientRow>) => void;
  onRemove: (id: string) => void;
}

const ManualRowCard = React.memo(({ row, onUpdate, onRemove }: ManualRowCardProps) => {
  const [localRow, setLocalRow] = React.useState<ManualPatientRow>(row);

  React.useEffect(() => {
    setLocalRow(row);
  }, [row._id]);

  const handleChange = (field: keyof ManualPatientRow) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value;
      setLocalRow((prev) => ({ ...prev, [field]: val }));
      onUpdate(row._id, { [field]: val });
    };

  return (
    <Card className="relative">
      <CardContent className="pt-4 pb-3">
        <Button
          variant="ghost" size="icon"
          className="absolute top-2 right-2 h-7 w-7 text-muted-foreground hover:text-destructive"
          onClick={() => onRemove(row._id)}
          type="button"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 pr-8">
          {/* Row 1 */}
          <div className="space-y-1">
            <Label className="text-xs">Full Name *</Label>
            <Input
              placeholder="Asha Verma"
              value={localRow.name || ''}
              onChange={handleChange('name')}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Phone *</Label>
            <Input
              placeholder="9876543210"
              value={localRow.phone || ''}
              onChange={handleChange('phone')}
            />
          </div>
          {/* Row 2 */}
          <div className="space-y-1">
            <Label className="text-xs">Email</Label>
            <Input
              placeholder="asha@example.com"
              value={localRow.email || ''}
              onChange={handleChange('email')}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Date of Birth (DD-MM-YYYY)</Label>
            <Input
              placeholder="15-08-1990"
              value={localRow.birth_date || ''}
              onChange={handleChange('birth_date')}
            />
          </div>
          {/* Row 3 */}
          <div className="space-y-1">
            <Label className="text-xs">Gender</Label>
            <Input
              placeholder="Male / Female / Other"
              value={localRow.gender || ''}
              onChange={handleChange('gender')}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Language</Label>
            <Input
              placeholder="English, Hindi…"
              value={localRow.language || ''}
              onChange={handleChange('language')}
            />
          </div>
          {/* Row 4 */}
          <div className="space-y-1">
            <Label className="text-xs">Clinic Patient ID</Label>
            <Input
              placeholder="CL-001 (optional)"
              value={localRow.clinic_patient_id || ''}
              onChange={handleChange('clinic_patient_id')}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Occupation</Label>
            <Input
              placeholder="Software Engineer"
              value={localRow.occupation || ''}
              onChange={handleChange('occupation')}
            />
          </div>
          {/* Row 5 — full width */}
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Address</Label>
            <Input
              placeholder="101, Main Road, Pune"
              value={localRow.address || ''}
              onChange={handleChange('address')}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Reference / Referral</Label>
            <Input
              placeholder="Dr. Sharma / Walk-in"
              value={localRow.reference || ''}
              onChange={handleChange('reference')}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Medical Conditions</Label>
            <Input
              placeholder="Diabetes, Hypertension"
              value={localRow.medical_conditions || ''}
              onChange={handleChange('medical_conditions')}
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Allergies</Label>
            <Input
              placeholder="Penicillin, Dust"
              value={localRow.allergies || ''}
              onChange={handleChange('allergies')}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
});
ManualRowCard.displayName = 'ManualRowCard';

// ─── Main component ───────────────────────────────────────────────────────────
export const PatientsSetupStep: React.FC<Props> = ({ clinicId }) => {
  const [mode, setMode] = useState<'csv' | 'paste' | 'manual'>('csv');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<any[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});

  // Paste text is kept in its own state; parsing is debounced so that
  // every keystroke does NOT run Papa.parse synchronously.
  const [pasteText, setPasteText] = useState('');
  const [parsedPasteRows, setParsedPasteRows] = useState<PatientRow[]>([]);
  const pasteDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handlePasteChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value;
    setPasteText(text);
    if (pasteDebounceRef.current) clearTimeout(pasteDebounceRef.current);
    pasteDebounceRef.current = setTimeout(() => {
      if (!text.trim()) { setParsedPasteRows([]); return; }
      const parsed = Papa.parse(text.trim(), {
        header: true,
        skipEmptyLines: true,
        delimiter: text.includes('\t') ? '\t' : ',',
      });
      const dataRows = (parsed.data as any[]) || [];
      setParsedPasteRows(dataRows.map((r) => ({
        clinic_patient_id: r.clinic_patient_id || r['Clinic Patient ID'] || r.patient_id,
        name: r.name || r.Name || r['Full Name'] || '',
        phone: r.phone || r.Phone || r.mobile,
        email: r.email || r.Email,
        gender: r.gender || r.Gender,
        birth_date: parseImportDate(r.birth_date || r.dob || r.DOB || r['Date of Birth']) || undefined,
        language: r.language || r.Language,
        address: r.address || r.Address,
        occupation: r.occupation || r.Occupation,
        reference: r.reference || r.Reference || r['Referred By'],
        medical_conditions: r.medical_conditions || r['Medical Conditions'],
        allergies: r.allergies || r.Allergies,
      })));
    }, 400);
  }, []);

  // Manual rows — stored as a ref-backed map so individual field edits are
  // applied without triggering a full re-render of the parent component.
  // We only flush to state when we need the row count (for preview / import).
  const [manualRows, setManualRows] = useState<ManualPatientRow[]>([createEmptyManualRow()]);

  const handleUpdateRow = useCallback((id: string, patch: Partial<ManualPatientRow>) => {
    setManualRows((prev) =>
      prev.map((r) => (r._id === id ? { ...r, ...patch } : r)),
    );
  }, []);

  const handleRemoveRow = useCallback((id: string) => {
    setManualRows((prev) => prev.filter((r) => r._id !== id));
  }, []);

  const handleAddRow = useCallback(() => {
    setManualRows((prev) => [...prev, createEmptyManualRow()]);
  }, []);

  const [consent, setConsent] = useState(false);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [result, setResult] = useState<{
    created?: number; linked_existing?: number; skipped?: number; failed?: number;
    summary?: { created: number; linked_existing: number; skipped: number; failed: number };
    sessionId?: string;
    outcomes?: any[];
  } | null>(null);

  // Build normalized rows from active mode
  const rows: PatientRow[] = useMemo(() => {
    if (mode === 'csv') {
      const nameCol = mapping.patientName;
      if (!rawRows.length || !nameCol) return [];
      return rawRows.map((r) => ({
        clinic_patient_id: mapping.clinicPatientId ? String(r[mapping.clinicPatientId] ?? '').trim() : undefined,
        name: String(r[nameCol] ?? '').trim(),
        phone: mapping.phone ? String(r[mapping.phone] ?? '').trim() : undefined,
        email: mapping.email ? String(r[mapping.email] ?? '').trim() : undefined,
        birth_date: mapping.birthDate ? parseImportDate(r[mapping.birthDate]) || undefined : undefined,
        gender: mapping.gender ? String(r[mapping.gender] ?? '').trim() : undefined,
        language: mapping.language ? String(r[mapping.language] ?? '').trim() : undefined,
        address: mapping.address ? String(r[mapping.address] ?? '').trim() : undefined,
        occupation: mapping.occupation ? String(r[mapping.occupation] ?? '').trim() : undefined,
        reference: mapping.reference ? String(r[mapping.reference] ?? '').trim() : undefined,
        referredByPatient: mapping.referredByPatient ? String(r[mapping.referredByPatient] ?? '').trim() || undefined : undefined,
        referredByDoctor: mapping.referredByDoctor ? String(r[mapping.referredByDoctor] ?? '').trim() || undefined : undefined,
        medical_conditions: mapping.medicalConditions ? String(r[mapping.medicalConditions] ?? '').trim() : undefined,
        allergies: mapping.allergies ? String(r[mapping.allergies] ?? '').trim() : undefined,
      }));
    }
    if (mode === 'paste') return parsedPasteRows;
    return manualRows.filter((r) => r.name?.trim());
  }, [mode, rawRows, mapping, parsedPasteRows, manualRows]);

  // Fetch existing clinic patient index for instant duplicate detection
  const [existingIndex, setExistingIndex] = useState<ExistingClinicPatientIndex>({
    existingPatientIds: new Map(),
    existingPhones: new Map(),
    existingEmails: new Map(),
  });

  useEffect(() => {
    if (!clinicId) return;
    let cancelled = false;
    (async () => {
      const idx = await fetchExistingClinicPatientIndex(clinicId);
      if (!cancelled) setExistingIndex(idx);
    })();
    return () => { cancelled = true; };
  }, [clinicId]);

  // FIRST CHECK: Deduplicate against Clinic Database & within the sheet
  const { classified: dedupRows, summary: dedupSummary } = useMemo(() => {
    return deduplicatePatientRows(
      rows.map((r, i) => ({
        index: i + 2,
        clinicPatientId: r.clinic_patient_id,
        name: r.name,
        phone: r.phone,
        email: r.email,
        birthDate: r.birth_date,
        gender: r.gender,
        language: r.language,
        address: r.address,
        occupation: r.occupation,
        reference: r.reference,
        referredByPatient: r.referredByPatient,
        referredByDoctor: r.referredByDoctor,
        medicalConditions: r.medical_conditions ? r.medical_conditions.split(',').map((s) => s.trim()).filter(Boolean) : [],
        allergies: r.allergies ? r.allergies.split(',').map((s) => s.trim()).filter(Boolean) : [],
      })),
      existingIndex
    );
  }, [rows, existingIndex]);

  // Review resolutions state for shared phone / contact matches
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [resolutions, setResolutions] = useState<Map<number, RowReviewResolution>>(new Map());

  // Apply review resolutions to deduplicated rows
  const resolvedDedupRows: ClassifiedPatientRow[] = useMemo(() => {
    return dedupRows.map((r) => {
      const res = resolutions.get(r.index);
      if (!res) return r;
      if (res.resolution === 'new_family_member') {
        return {
          ...r,
          action: 'create_family' as const,
          resolution: 'new_family_member' as const,
          familyRelation: {
            relatedPatientId: res.relatedPatientId!,
            relatedPatientName: res.relatedPatientName,
            relationType: res.relationType!,
          },
          statusReason: `New family member (${res.relationType} of ${res.relatedPatientName || 'existing patient'})`,
        };
      }
      if (res.resolution === 'unrelated_new_profile') {
        return {
          ...r,
          action: 'create' as const,
          resolution: 'unrelated_new_profile' as const,
          statusReason: 'Unrelated person — will create separate new profile',
        };
      }
      if (res.resolution === 'same_person_skip') {
        return {
          ...r,
          action: 'skip' as const,
          resolution: 'same_person_skip' as const,
          statusReason: 'Same person — skipped (reviewed)',
        };
      }
      if (res.resolution === 'skip_row') {
        return {
          ...r,
          action: 'skip' as const,
          resolution: 'skip_row' as const,
          statusReason: 'Skipped in review',
        };
      }
      return r;
    });
  }, [dedupRows, resolutions]);

  const effectiveSummary = useMemo(() => {
    let ready = 0;
    let needsReview = 0;
    let duplicates = 0;
    let invalid = 0;

    resolvedDedupRows.forEach((r) => {
      if (r.status === 'duplicate') duplicates++;
      else if (r.status === 'invalid') invalid++;
      else if (r.action === 'create' || r.action === 'create_family') ready++;
      else if (r.action === 'review') needsReview++;
    });

    return {
      total: resolvedDedupRows.length,
      ready,
      needsReview,
      duplicates,
      invalid,
    };
  }, [resolvedDedupRows]);

  const reviewRows = useMemo(() => {
    return resolvedDedupRows.filter((r) => r.status === 'needs_review');
  }, [resolvedDedupRows]);

  const [previewTab, setPreviewTab] = useState<'ready' | 'needs_review' | 'duplicates' | 'all'>('ready');
  const [previewPage, setPreviewPage] = useState(1);

  const classified = useMemo(() => rows.map((r) => ({ r, ...classify(r) })), [rows]);
  const counts = useMemo(() => {
    const c = { auth: 0, phone_only: 0, invalid: 0 };
    classified.forEach((x) => c[x.cls]++);
    return c;
  }, [classified]);

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.name.endsWith('.csv')) {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (res) => {
          const data = (res.data as any[]) || [];
          setRawRows(data);
          const hdrs = data.length > 0 ? Object.keys(data[0]) : [];
          setHeaders(hdrs);
        },
      });
    } else {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const first = wb.SheetNames[0];
      const ws = wb.Sheets[first];
      const json = XLSX.utils.sheet_to_json<Record<string, any>>(ws, { defval: '' });
      setRawRows(json);
      const hdrs = json.length > 0 ? Object.keys(json[0]) : [];
      setHeaders(hdrs);
    }
  };

  // Batches of 30 avoid edge function timeouts and GoTrue rate limits
  const BATCH_SIZE = 30;
  const MAX_BATCH_ATTEMPTS = 3;

  // Rows whose import failed — kept so the clinic can retry just those without
  // re-uploading the whole sheet. Skipped rows are excluded: they need data fixes.
  const [retryRows, setRetryRows] = useState<PatientRow[]>([]);
  const [retryAttempt, setRetryAttempt] = useState(0);

  const importRows = async (rowsToImport: PatientRow[], isRetry = false) => {
    if (!rowsToImport.length) {
      toast.error('No valid rows to import');
      return;
    }

    setImporting(true);
    setProgress(0);
    setProgressLabel('');

    // Split into batches of BATCH_SIZE to avoid edge-function timeout
    const batches: PatientRow[][] = [];
    for (let i = 0; i < rowsToImport.length; i += BATCH_SIZE) {
      batches.push(rowsToImport.slice(i, i + BATCH_SIZE));
    }

    const aggregate = { created: 0, linked_existing: 0, skipped: 0, failed: 0 };
    const allOutcomes: any[] = [];
    const failedSourceRows: PatientRow[] = [];
    let lastSessionId: string | null = null;

    try {
      for (let b = 0; b < batches.length; b++) {
        const batch = batches[b];
        const pct = Math.round(((b) / batches.length) * 100);
        setProgress(pct);

        let attempt = 0;
        let settled = false;

        // Transient failures (timeouts, rate limits) previously wiped out a whole
        // batch of 150 rows — retry the batch a couple of times before giving up.
        while (attempt < MAX_BATCH_ATTEMPTS && !settled) {
          attempt++;
          setProgressLabel(
            `${isRetry ? 'Retrying' : 'Importing'} ${batch.length} patients` +
              (batches.length > 1 ? ` — batch ${b + 1} of ${batches.length}` : '') +
              (attempt > 1 ? ` (attempt ${attempt} of ${MAX_BATCH_ATTEMPTS})` : '') +
              '…',
          );

          try {
            const response = await supabase.functions.invoke('bulk-import-patients', {
              body: { clinicId, clinic_id: clinicId, patients: batch, rows: batch, finalChunk: b === batches.length - 1 },
            });

            const errorDetail = response.error
              ? await readEdgeFunctionError(response.error, 'Batch import failed')
              : response.data?.error
                ? String(response.data.error)
                : null;

            if (errorDetail) {
              if (attempt < MAX_BATCH_ATTEMPTS) {
                await new Promise((r) => setTimeout(r, 1200 * attempt));
                continue;
              }
              settled = true;
              aggregate.failed += batch.length;
              failedSourceRows.push(...batch);
              allOutcomes.push(
                ...batch.map((r, i) => ({
                  index: b * BATCH_SIZE + i,
                  name: r.name,
                  phone: r.phone,
                  email: r.email,
                  status: 'failed',
                  reason: errorDetail,
                })),
              );
              toast.error(`Batch ${b + 1} failed: ${errorDetail}`);
              continue;
            }

            settled = true;
            const data = response.data;
            notifyMissingReferrals(data?.referralMatch);
            const s = data?.summary || {
              created: data?.created ?? 0,
              linked_existing: data?.linked_existing ?? 0,
              skipped: data?.skipped ?? 0,
              failed: data?.failed ?? 0,
            };
            aggregate.created += s.created;
            aggregate.linked_existing += s.linked_existing;
            aggregate.skipped += s.skipped;
            aggregate.failed += s.failed;

            (data?.outcomes || []).forEach((o: any) => {
              const source = batch[o.index];
              allOutcomes.push({ ...o, index: b * BATCH_SIZE + (o.index ?? 0) });
              if (o.status === 'failed' && source) failedSourceRows.push(source);
            });
            if (data?.sessionId) lastSessionId = data.sessionId;
          } catch (batchErr: any) {
            if (attempt < MAX_BATCH_ATTEMPTS) {
              await new Promise((r) => setTimeout(r, 1200 * attempt));
              continue;
            }
            settled = true;
            aggregate.failed += batch.length;
            failedSourceRows.push(...batch);
            toast.error(`Batch ${b + 1} error: ${batchErr?.message || 'Unknown error'}`);
          }
        }
      }

      setProgress(100);
      setProgressLabel('');
      setResult({
        summary: aggregate,
        sessionId: lastSessionId || undefined,
        outcomes: allOutcomes,
      });
      setRetryRows(failedSourceRows);
      setRetryAttempt(isRetry ? retryAttempt + 1 : 0);
      toast.success(
        `Imported ${aggregate.created} · Linked ${aggregate.linked_existing} · Skipped ${aggregate.skipped} · Failed ${aggregate.failed}`,
      );
    } catch (e: any) {
      toast.error(e?.message || 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  const runImport = () => {
    if (effectiveSummary.needsReview > 0) {
      toast.error(`Please resolve all ${effectiveSummary.needsReview} shared-phone record(s) before importing.`);
      setReviewDialogOpen(true);
      return;
    }

    const readyRows: PatientRow[] = resolvedDedupRows
      .filter((c) => c.action === 'create' || c.action === 'create_family')
      .map((c) => ({
        clinic_patient_id: c.clinicPatientId,
        name: c.name,
        phone: c.phone,
        email: c.email,
        gender: c.gender,
        birth_date: c.birthDate || undefined,
        language: c.language,
        address: c.address,
        occupation: c.occupation,
        reference: c.reference,
        referredByPatient: c.referredByPatient,
        referredByDoctor: c.referredByDoctor,
        medical_conditions: c.medicalConditions?.join(', '),
        allergies: c.allergies?.join(', '),
        resolution: c.resolution,
        familyRelation: c.familyRelation
          ? {
              relatedPatientId: c.familyRelation.relatedPatientId,
              relationType: c.familyRelation.relationType,
            }
          : undefined,
      }));
    return importRows(readyRows, false);
  };

  const retryFailed = () => importRows(retryRows, true);

  const downloadCsv = (rowsToWrite: any[], fileName: string) => {
    const csv = Papa.unparse(rowsToWrite);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadSummary = () => {
    if (!result?.outcomes) return;
    downloadCsv(result.outcomes, 'import-summary.csv');
  };

  // Rows that did not land — the clinic must be able to see WHY, not just how many.
  const failureRows = useMemo(
    () => (result?.outcomes || []).filter((o: any) => o.status === 'failed' || o.status === 'skipped'),
    [result],
  );

  const failureGroups = useMemo(() => {
    const groups: Record<string, number> = {};
    failureRows.forEach((o: any) => {
      const key = String(o.reason || 'Unknown error')
        .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<id>')
        .replace(/\b\d{6,}\b/g, '<number>')
        .replace(/[\w.+-]+@[\w.-]+/g, '<email>')
        .slice(0, 180);
      groups[key] = (groups[key] || 0) + 1;
    });
    return Object.entries(groups).sort((a, b) => b[1] - a[1]);
  }, [failureRows]);

  const downloadFailures = () => {
    if (!failureRows.length) return;
    downloadCsv(
      failureRows.map((o: any) => ({
        spreadsheet_row: (o.index ?? 0) + 2,
        name: o.name,
        phone: o.phone || '',
        email: o.email || '',
        status: o.status,
        reason: o.reason || 'Unknown error',
      })),
      'import-failed-rows.csv',
    );
  };

  const PREVIEW_PAGE_SIZE = 10;
  const filteredDedupRows = useMemo(() => {
    if (previewTab === 'ready') return resolvedDedupRows.filter((r) => r.action === 'create' || r.action === 'create_family');
    if (previewTab === 'needs_review') return resolvedDedupRows.filter((r) => r.status === 'needs_review');
    if (previewTab === 'duplicates') return resolvedDedupRows.filter((r) => r.status === 'duplicate' || r.action === 'skip');
    return resolvedDedupRows;
  }, [resolvedDedupRows, previewTab]);

  const totalPreviewPages = Math.max(1, Math.ceil(filteredDedupRows.length / PREVIEW_PAGE_SIZE));
  const previewSlice = useMemo(() => {
    const start = (previewPage - 1) * PREVIEW_PAGE_SIZE;
    return filteredDedupRows.slice(start, start + PREVIEW_PAGE_SIZE);
  }, [filteredDedupRows, previewPage]);

  const canImport = !importing && effectiveSummary.ready > 0 && effectiveSummary.needsReview === 0 && consent;

  // Live preview of this clinic's patients so the import result is visible on screen (issue 7).
  const [clinicPatients, setClinicPatients] = useState<{ total: number; recent: { id: string; name: string; phone: string | null; at: string }[] }>({ total: 0, recent: [] });
  useEffect(() => {
    if (!clinicId) return;
    let cancelled = false;
    (async () => {
      const { data, count } = await (supabase as any)
        .from('clinic_patient_relationships')
        .select('patient_id, created_at', { count: 'exact' })
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false })
        .limit(10);
      const ids = ((data as any[]) || []).map((r) => r.patient_id).filter(Boolean);
      const { data: profs } = ids.length
        ? await supabase.from('profiles').select('id, full_name, phone').in('id', ids)
        : { data: [] as any[] };
      const byId = new Map(((profs as any[]) || []).map((p) => [p.id, p]));
      if (!cancelled) setClinicPatients({
        total: count || 0,
        recent: ((data as any[]) || []).map((r) => ({ id: r.patient_id, name: byId.get(r.patient_id)?.full_name || 'Patient', phone: byId.get(r.patient_id)?.phone || null, at: r.created_at })),
      });
    })();
    return () => { cancelled = true; };
  }, [clinicId, result]);

  return (
    <div className="space-y-4">
      <div className="text-center">
        <div className="inline-flex items-center justify-center gap-2">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Users className="h-5 w-5" /> Import Patients
          </h3>
          <SectionInfoTooltip
            title="Patient Registry & Bulk Migration"
            description="Bulk-upload existing patient records, demographics, UHIDs, and allergy notes."
            guidelines={[
              'Patients with a valid email get an instant patient portal login account',
              'Phone-only rows are securely staged and activate on first patient OTP verification',
              'Automatic deduplication prevents duplicate records against phone numbers'
            ]}
            example="Download standard Excel or CSV template, map columns, and click Import"
          />
        </div>
        <p className="text-sm text-muted-foreground">
          Bulk-upload the clinic's existing patient list. Rows with a valid email get a login account;
          phone-only rows are stored and activate on first OTP sign-in.
        </p>
      </div>

      <Tabs value={mode} onValueChange={(v) => setMode(v as any)}>
        <TabsList className="grid h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 w-full">
          <TabsTrigger value="csv"><FileSpreadsheet className="h-3.5 w-3.5 mr-1" />CSV Upload</TabsTrigger>
          <TabsTrigger value="paste"><Upload className="h-3.5 w-3.5 mr-1" />Paste</TabsTrigger>
          <TabsTrigger value="manual"><Plus className="h-3.5 w-3.5 mr-1" />Add Manually</TabsTrigger>
        </TabsList>

        <TabsContent value="csv" className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-muted/40 rounded-lg border">
            <div>
              <p className="text-xs font-semibold">Standard Patient Spreadsheet Template</p>
              <p className="text-[11px] text-muted-foreground">Download our 12-column standardized format with sample values</p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => downloadStandardPatientTemplate('xlsx')}>
                <Download className="h-3.5 w-3.5 mr-1" /> Template (.xlsx)
              </Button>
              <Button variant="outline" size="sm" onClick={() => downloadStandardPatientTemplate('csv')}>
                <Download className="h-3.5 w-3.5 mr-1" /> Template (.csv)
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Upload Spreadsheet (.csv or .xlsx)</Label>
            <Input type="file" accept=".csv,.xlsx,.xls" onChange={onFile} />
          </div>

          {headers.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Column Mapping ({rawRows.length} rows detected)</CardTitle>
              </CardHeader>
              <CardContent>
                <ExcelColumnMapper
                  fields={PATIENT_IMPORT_FIELDS}
                  detectedHeaders={headers}
                  sampleRows={rawRows.slice(0, 5)}
                  initialMapping={mapping}
                  onMappingChange={setMapping}
                />
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="paste" className="mt-4 space-y-2">
          <p className="text-xs text-muted-foreground">
            Paste rows with a header line. Supports standard columns (e.g. Clinic Patient ID, Full Name, Phone, Email, DOB, Gender, Language, Address, Occupation, Reference, Medical Conditions, Allergies).
          </p>
          <Textarea
            rows={8}
            value={pasteText}
            placeholder={"Clinic Patient ID,Full Name,Phone,Email\nCL-001,Ravi Kumar,9876543210,ravi@example.com"}
            onChange={handlePasteChange}
          />
          {pasteText.trim() && parsedPasteRows.length === 0 && (
            <p className="text-xs text-muted-foreground italic">Parsing…</p>
          )}
        </TabsContent>

        <TabsContent value="manual" className="mt-4 space-y-3">
          <p className="text-xs text-muted-foreground">
            Enter patients one by one. Full Name and Phone are required. All other fields are optional.
          </p>
          {manualRows.map((r) => (
            <ManualRowCard
              key={r._id}
              row={r}
              onUpdate={handleUpdateRow}
              onRemove={handleRemoveRow}
            />
          ))}
          <Button variant="outline" size="sm" onClick={handleAddRow} type="button">
            <Plus className="h-4 w-4 mr-1" /> Add another patient
          </Button>
        </TabsContent>
      </Tabs>

      {rows.length > 0 && (
        <Card className="border">
          <CardHeader className="pb-3 space-y-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm flex items-center gap-2">
                Pre-Import Filtering & Deduplication
              </CardTitle>
            </div>

            {/* Top Summary Metrics Banner */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 p-2.5 bg-muted/40 rounded-lg border text-xs">
              <div className="p-2 rounded bg-background border">
                <span className="text-muted-foreground block text-[11px]">Total in Sheet</span>
                <span className="text-base font-bold">{effectiveSummary.total}</span>
              </div>
              <div className="p-2 rounded bg-amber-500/10 border border-amber-500/30">
                <span className="text-amber-800 dark:text-amber-300 block text-[11px] font-medium">Duplicates Skipped</span>
                <span className="text-base font-bold text-amber-700 dark:text-amber-400">{effectiveSummary.duplicates}</span>
                <span className="block text-[10px] text-amber-700/80 dark:text-amber-400/80">Will not be added again</span>
              </div>
              <div className="p-2 rounded bg-blue-500/10 border border-blue-500/30">
                <span className="text-blue-800 dark:text-blue-300 block text-[11px] font-medium">Needs Review</span>
                <span className="text-base font-bold text-blue-700 dark:text-blue-400">{effectiveSummary.needsReview}</span>
                <span className="block text-[10px] text-blue-700/80 dark:text-blue-400/80">Shared phone / contact</span>
              </div>
              <div className="p-2 rounded bg-emerald-500/10 border border-emerald-500/30">
                <span className="text-emerald-800 dark:text-emerald-300 block text-[11px] font-medium">Remaining to Add</span>
                <span className="text-base font-bold text-emerald-700 dark:text-emerald-400">{effectiveSummary.ready}</span>
                <span className="block text-[10px] text-emerald-700/80 dark:text-emerald-400/80">Will be imported</span>
              </div>
              <div className="p-2 rounded bg-background border">
                <span className="text-muted-foreground block text-[11px]">Invalid / Missing</span>
                <span className={`text-base font-bold ${effectiveSummary.invalid > 0 ? 'text-destructive' : ''}`}>{effectiveSummary.invalid}</span>
              </div>
            </div>

            {/* Alert for shared phone review required */}
            {effectiveSummary.needsReview > 0 && (
              <div className="p-2.5 rounded-md bg-blue-500/10 border border-blue-500/30 flex flex-wrap items-center justify-between gap-2 text-xs text-blue-800 dark:text-blue-200">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold">{effectiveSummary.needsReview} record(s) share a phone number or contact</span> with existing patients.
                    Review each record before importing to choose family relation or separate profile.
                  </div>
                </div>
                <Button
                  size="sm"
                  className="bg-blue-600 hover:bg-blue-700 text-white gap-1 h-7 text-xs"
                  onClick={() => setReviewDialogOpen(true)}
                >
                  <Users className="h-3 w-3" />
                  Review Shared Contacts ({effectiveSummary.needsReview})
                </Button>
              </div>
            )}

            {/* Alert for duplicates */}
            {effectiveSummary.duplicates > 0 && (
              <div className="p-2.5 rounded-md bg-amber-500/10 border border-amber-500/30 flex items-start gap-2 text-xs text-amber-800 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">{effectiveSummary.duplicates} duplicate records found</span>
                  . These records are highlighted below and <strong>will not be added again</strong>.
                </div>
              </div>
            )}

            {/* Preview Filter Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                <Button
                  variant={previewTab === 'ready' ? 'default' : 'outline'}
                  size="sm"
                  className="h-7 text-xs px-2.5"
                  onClick={() => { setPreviewTab('ready'); setPreviewPage(1); }}
                >
                  Ready to Add ({effectiveSummary.ready})
                </Button>
                {effectiveSummary.needsReview > 0 && (
                  <Button
                    variant={previewTab === 'needs_review' ? 'default' : 'outline'}
                    size="sm"
                    className="h-7 text-xs px-2.5"
                    onClick={() => { setPreviewTab('needs_review'); setPreviewPage(1); }}
                  >
                    Needs Review ({effectiveSummary.needsReview})
                  </Button>
                )}
                <Button
                  variant={previewTab === 'duplicates' ? 'default' : 'outline'}
                  size="sm"
                  className="h-7 text-xs px-2.5"
                  onClick={() => { setPreviewTab('duplicates'); setPreviewPage(1); }}
                >
                  Duplicates Skipped ({effectiveSummary.duplicates})
                </Button>
                <Button
                  variant={previewTab === 'all' ? 'default' : 'outline'}
                  size="sm"
                  className="h-7 text-xs px-2.5"
                  onClick={() => { setPreviewTab('all'); setPreviewPage(1); }}
                >
                  All Rows ({effectiveSummary.total})
                </Button>
              </div>

              {reviewRows.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs gap-1"
                  onClick={() => setReviewDialogOpen(true)}
                >
                  <Users className="h-3 w-3" />
                  Review Contacts ({reviewRows.length})
                </Button>
              )}
            </div>
          </CardHeader>

          <CardContent>
            <div className="overflow-x-auto text-xs">
              <table className="w-full">
                <thead className="text-[11px] text-muted-foreground border-b">
                  <tr>
                    <th className="text-left p-1.5 w-12">Row</th>
                    <th className="text-left p-1.5 w-24">Patient ID</th>
                    <th className="text-left p-1.5">Name</th>
                    <th className="text-left p-1.5">Phone</th>
                    <th className="text-left p-1.5">Email</th>
                    <th className="text-left p-1.5">Status & Deduplication Info</th>
                  </tr>
                </thead>
                <tbody>
                  {previewSlice.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-6 text-muted-foreground text-xs">
                        No rows matching current filter.
                      </td>
                    </tr>
                  ) : (
                    previewSlice.map((c, i) => {
                      const isDup = c.status === 'duplicate';
                      const isInv = c.status === 'invalid';
                      const isReview = c.status === 'needs_review';
                      const isResolved = c.action === 'create_family' || c.resolution === 'unrelated_new_profile' || c.action === 'skip';
                      return (
                        <tr
                          key={i}
                          className={`border-b last:border-0 ${
                            isDup
                              ? 'bg-amber-500/10'
                              : isInv
                              ? 'bg-destructive/10'
                              : isReview && !isResolved
                              ? 'bg-blue-500/10'
                              : 'hover:bg-muted/40'
                          }`}
                        >
                          <td className="p-1.5 font-mono text-muted-foreground">{c.index}</td>
                          <td className="p-1.5 font-mono">
                            {c.clinicPatientId ? (
                              <span className={isDup && c.duplicateType?.includes('patient_id') ? 'font-bold text-amber-700 dark:text-amber-400' : ''}>
                                {c.clinicPatientId}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="p-1.5 font-medium">{c.name || <span className="text-muted-foreground">—</span>}</td>
                          <td className="p-1.5 font-mono">
                            <span className={isDup && c.duplicateType?.includes('phone') ? 'font-bold text-amber-700 dark:text-amber-400' : ''}>
                              {c.phone || '—'}
                            </span>
                          </td>
                          <td className="p-1.5">{c.email || '—'}</td>
                          <td className="p-1.5">
                            {isDup ? (
                              <div className="space-y-0.5">
                                <Badge variant="outline" className="text-[10px] bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700">
                                  Duplicate — Will not be added again
                                </Badge>
                                <p className="text-[10px] text-amber-700 dark:text-amber-400 leading-tight">
                                  {c.statusReason}
                                </p>
                              </div>
                            ) : isInv ? (
                              <Badge variant="destructive" className="text-[10px]">{c.statusReason}</Badge>
                            ) : isReview ? (
                              <div className="space-y-0.5">
                                {isResolved ? (
                                  <Badge variant="outline" className="text-[10px] bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-300">
                                    Resolved: {c.action === 'create_family' ? 'Family Link' : c.resolution === 'unrelated_new_profile' ? 'New Profile' : 'Skipped'}
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="text-[10px] bg-blue-500/15 text-blue-800 dark:text-blue-300 border-blue-300">
                                    Review Required
                                  </Badge>
                                )}
                                <p className="text-[10px] text-muted-foreground leading-tight">{c.statusReason}</p>
                              </div>
                            ) : (
                              <Badge variant="outline" className="text-[10px] bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700">
                                Ready to Add
                              </Badge>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {totalPreviewPages > 1 && (
              <div className="flex items-center justify-between text-xs text-muted-foreground pt-3 border-t mt-2">
                <div>
                  Showing {Math.min(filteredDedupRows.length, (previewPage - 1) * PREVIEW_PAGE_SIZE + 1)}–
                  {Math.min(filteredDedupRows.length, previewPage * PREVIEW_PAGE_SIZE)} of {filteredDedupRows.length} rows
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-6 px-2 text-xs"
                    onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                    disabled={previewPage === 1}
                  >
                    <ChevronLeft className="h-3 w-3 mr-1" /> Prev
                  </Button>
                  <span>Page {previewPage} of {totalPreviewPages}</span>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-6 px-2 text-xs"
                    onClick={() => setPreviewPage((p) => Math.min(totalPreviewPages, p + 1))}
                    disabled={previewPage === totalPreviewPages}
                  >
                    Next <ChevronRight className="h-3 w-3 ml-1" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {rows.length > 0 && !result && (
        <Card>
          <CardContent className="pt-4 space-y-3">
            <div className="flex items-start gap-2">
              <Checkbox id="consent" checked={consent} onCheckedChange={(v) => setConsent(!!v)} />
              <Label htmlFor="consent" className="text-sm leading-tight cursor-pointer">
                I confirm the clinic has consent to import these patient contacts and comply with the DPDP Act.
              </Label>
            </div>
            {importing && (
              <div className="space-y-1">
                <Progress value={progress} className="h-2" />
                {progressLabel && (
                  <p className="text-xs text-muted-foreground text-center">{progressLabel}</p>
                )}
              </div>
            )}
            <Button onClick={runImport} disabled={!canImport} className="w-full">
              {importing ? 'Importing…' : `Import Remaining ${effectiveSummary.ready} patients`}
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2"><Users className="h-4 w-4" /> Patients in this clinic: {clinicPatients.total}</CardTitle>
        </CardHeader>
        <CardContent>
          {clinicPatients.recent.length === 0 ? (
            <p className="text-xs text-muted-foreground">No patients yet.</p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {clinicPatients.recent.map((p) => (
                <li key={p.id} className="flex justify-between gap-3 py-1.5">
                  <span className="truncate">{p.name}</span>
                  <span className="text-xs text-muted-foreground shrink-0">{p.phone || ''} · {new Date(p.at).toLocaleDateString()}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {result && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Import complete</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-center text-sm">
              <div className="p-2 rounded bg-emerald-500/10">
                <div className="font-semibold text-emerald-600">{result.summary?.created ?? result.created ?? 0}</div>
                <div className="text-xs text-muted-foreground">Created</div>
              </div>
              <div className="p-2 rounded bg-blue-500/10">
                <div className="font-semibold text-blue-600">{result.summary?.linked_existing ?? result.linked_existing ?? 0}</div>
                <div className="text-xs text-muted-foreground">Linked</div>
              </div>
              <div className="p-2 rounded bg-amber-500/10">
                <div className="font-semibold text-amber-600">{result.summary?.skipped ?? result.skipped ?? 0}</div>
                <div className="text-xs text-muted-foreground">Skipped</div>
              </div>
              <div className="p-2 rounded bg-red-500/10">
                <div className="font-semibold text-red-600">{result.summary?.failed ?? result.failed ?? 0}</div>
                <div className="text-xs text-muted-foreground">Failed</div>
              </div>
            </div>

            {result.sessionId && (
              <div className="text-xs bg-muted/60 p-2.5 rounded border">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Import Session ID:</span>
                  <span className="font-mono font-semibold text-primary select-all">{result.sessionId}</span>
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Super Admins can use this session ID to inspect or roll back this import batch if required.
                </p>
              </div>
            )}

            {failureGroups.length > 0 && (
              <div className="rounded border border-red-500/30 bg-red-500/5 p-3 space-y-2">
                <p className="text-xs font-semibold text-red-600">
                  Why {failureRows.length} row{failureRows.length === 1 ? '' : 's'} did not import
                </p>
                <ul className="space-y-1">
                  {failureGroups.map(([reason, count]) => (
                    <li key={reason} className="flex items-start justify-between gap-3 text-xs">
                      <span className="text-muted-foreground break-words">{reason}</span>
                      <Badge variant="outline" className="shrink-0">{count}</Badge>
                    </li>
                  ))}
                </ul>
                <p className="text-[11px] text-muted-foreground">
                  Already imported patients are matched on phone/email, so retrying never creates duplicates.
                </p>
              </div>
            )}

            {retryRows.length > 0 && (
              <div className="rounded border border-primary/30 bg-primary/5 p-3 space-y-2">
                <p className="text-xs">
                  <span className="font-semibold">{retryRows.length}</span> row
                  {retryRows.length === 1 ? '' : 's'} failed and can be retried straight away — no need to
                  re-upload the file.
                  {retryAttempt > 0 && ` Retry ${retryAttempt} already run.`}
                </p>
                <Button size="sm" onClick={retryFailed} disabled={importing}>
                  <RefreshCw className={`h-4 w-4 mr-1 ${importing ? 'animate-spin' : ''}`} />
                  {importing ? 'Retrying…' : `Retry ${retryRows.length} failed patients`}
                </Button>
                {importing && progressLabel && (
                  <p className="text-[11px] text-muted-foreground">{progressLabel}</p>
                )}
              </div>
            )}

            {result.outcomes && (
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={downloadSummary}>
                  <Download className="h-4 w-4 mr-1" /> Download summary CSV
                </Button>
                {failureRows.length > 0 && (
                  <Button variant="outline" size="sm" onClick={downloadFailures}>
                    <Download className="h-4 w-4 mr-1" /> Download failed rows only
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Shared Phone Review Popup Dialog */}
      <SharedPhoneReviewDialog
        open={reviewDialogOpen}
        onOpenChange={setReviewDialogOpen}
        reviewRows={reviewRows}
        initialResolutions={resolutions}
        onApplyResolutions={(applied) => {
          setResolutions(applied);
          toast.success('Shared-phone resolutions applied.');
        }}
      />
      <BulkProgressDialog open={importing} title="Importing patients…" progress={progress} label={progressLabel} />
    </div>
  );
};
