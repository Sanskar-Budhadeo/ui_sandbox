import { notifyMissingReferrals } from "@/lib/patients/referralImportNotice";
import { downloadInvalidPatients } from '@/clinic-admin/lib/patientImportExport';
import { isImportEligible } from '@/clinic-admin/lib/patientImportEligibility';
import { ImportCorrections } from '@/clinic-admin/components/ImportCorrections';
import { usePatientDobRequirement } from '@/hooks/usePatientDobRequirement';
import { parseImportDate as validateImportDate } from '@/lib/supabase-shared/importSafety';
import { BulkProgressDialog } from '@/components/shared/BulkProgressDialog';
import { PasswordVerificationDialog } from '@/components/calendar/PasswordVerificationDialog';
/**
 * Patient Import Wizard (Safe bulk import & family-link review).
 *
 * Upload → Column Mapping (ExcelColumnMapper) → First-Check Filtering & Deduplication → Review & Summary → Batch Import.
 * Strictly protects patient identities: skips duplicate clinic IDs without overwriting profiles,
 * classifies shared-phone rows for explicit family / identity review, and imports reviewed family links.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PatientImportHistory } from '@/clinic-admin/components/PatientImportHistory';
import { notifyImportFinished, requestImportNotifyPermission } from '@/lib/importNotifier';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Upload,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Loader2,
  ArrowLeft,
  Search,
  ChevronLeft,
  ChevronRight,
  Users,
  UserCheck,
  RefreshCw,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { normalizePhone, validatePhone } from '@/lib/phone';
import { normalizeId } from '@/clinic-admin/lib/patientImportDeduplicator';
import { BulkConflictCleanupDialog } from '@/clinic-admin/components/import/BulkConflictCleanupDialog';
import { ShieldCheck } from 'lucide-react';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import {
  PATIENT_IMPORT_FIELDS,
  downloadStandardPatientTemplate,
} from '@/components/bulk-upload/patientImportUtils';
import { ExcelColumnMapper, autoMatchHeaders } from '@/components/bulk-upload/ExcelColumnMapper';
import { PatientImportPreviewPanel } from '@/clinic-admin/components/PatientImportPreviewPanel';
import {
  ClassifiedPatientRow,
  DeduplicationSummary,
  RawImportPatientRow,
  RowReviewResolution,
  deduplicatePatientRows,
  checkReplacementId,
  type ExistingClinicPatientIndex,
  scanExistingClinicPatientIndex,
  pickSafeNewIds,
} from '@/clinic-admin/lib/patientImportDeduplicator';
import { PatientFamilyReviewDialog } from '@/clinic-admin/components/PatientFamilyReviewDialog';
import { familyImportBatch, familyResolutionComplete } from '@/clinic-admin/lib/patientFamilyReview';
import { matchesPatientIdFormat } from '@/lib/patients/patientIdFormat';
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

const splitList = (raw: string): string[] =>
  raw.split(/[|;,]/).map((s) => s.trim()).filter(Boolean);

const PAGE_SIZE = 50;

export default function PatientImportWizard() {
  const { clinicId } = useClinicAdminAuth();
  const { requirePatientDob, dobPolicyLoading, dobPolicyError } = usePatientDobRequirement(clinicId);
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<'upload' | 'map' | 'review' | 'done'>('upload');
  const [reviewStage, setReviewStage] = useState(0);
  const reviewSteps = ['Duplicates', 'Patient details', 'Patient IDs', 'Email conflicts', 'Family links', 'Confirm import'];
  const reviewTabs = ['duplicates', 'invalid', 'id_conflicts', 'needs_review', 'needs_review', 'ready'] as const;
  const moveReview = (next: number) => { setReviewStage(next); setActiveTab(reviewTabs[next]); setCurrentPage(1); setSearchQuery(''); };
  const [fileName, setFileName] = useState('');
  const [rawRows, setRawRows] = useState<Record<string, any>[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [rows, setRows] = useState<ClassifiedPatientRow[]>([]);
  const [summary, setSummary] = useState<DeduplicationSummary>({
    total: 0,
    ready: 0,
    duplicates: 0,
    needsReview: 0,
    invalid: 0,
    duplicateById: 0,
    sharedPhone: 0,
    conflictEmail: 0,
    idConflicts: 0,
  });
  const [activeTab, setActiveTab] = useState<'ready' | 'needs_review' | 'id_conflicts' | 'duplicates' | 'invalid' | 'all'>('ready');
  const [searchQuery, setSearchQuery] = useState('');
  const [conflictEdits, setConflictEdits] = useState<Record<number, string>>({});
  const [invalidEdits, setInvalidEdits] = useState<Record<number, { phone: string; email: string; birthDate?: string }>>({});
  const existingIndexRef = useRef<ExistingClinicPatientIndex | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [formatWarning, setFormatWarning] = useState<{ pattern: string; rows: { index: number; id: string; name: string }[] } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [importing, setImporting] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  useEffect(() => {
    if (!importing) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [importing]);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [previewRefreshKey, setPreviewRefreshKey] = useState(0);

  // Review modal state
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [resolutions, setResolutions] = useState<Map<number, RowReviewResolution>>(new Map());

  const handleFile = async (file: File) => {
    if (!clinicId) {
      toast.error('No active clinic — cannot import patients.');
      return;
    }
    setFileName(file.name);
    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const sheetName = wb.SheetNames.find((n) => /patient/i.test(n)) || wb.SheetNames[0];
      const raw = XLSX.utils.sheet_to_json<Record<string, any>>(wb.Sheets[sheetName], { defval: '' });

      if (!raw.length) {
        toast.error('No data rows found in this file.');
        return;
      }

      const detected = Object.keys(raw[0] || {});
      setHeaders(detected);
      setRawRows(raw);

      const initial = autoMatchHeaders(detected, PATIENT_IMPORT_FIELDS);
      setMapping(initial);
      setStep('map');
    } catch (err: any) {
      toast.error(`Failed to read file: ${err?.message || err}`);
    }
  };

  /**
   * Pre-Import Filtering & Deduplication:
   * Identifies exact duplicate Patient IDs and shared contact records.
   */
  const processMappedData = async (activeMapping: Record<string, string>) => {
    if (!clinicId) return;
    if (dobPolicyLoading || dobPolicyError) { toast.error('Clinic settings unavailable. Please try again.'); return; }
    setScanning(true);

    try {
      // 2. Parse mapped rows
      const parsed: RawImportPatientRow[] = rawRows
        .filter((r) => Object.values(r).some((v) => String(v ?? '').trim() !== ''))
        .map((r, i) => {
          const name = String(r[activeMapping.patientName] ?? '').trim();
          const phoneRaw = String(r[activeMapping.phone] ?? '').trim();
          const clinicPatientId = activeMapping.clinicPatientId ? String(r[activeMapping.clinicPatientId] ?? '').trim() : undefined;
          const email = activeMapping.email ? String(r[activeMapping.email] ?? '').trim() : '';
          const rawBirthDate = activeMapping.birthDate ? String(r[activeMapping.birthDate] ?? '').trim() : '';
          const birthDate = validateImportDate(rawBirthDate);
          const ageNum = activeMapping.age ? parseInt(String(r[activeMapping.age] ?? '').trim(), 10) : NaN;
          const age = Number.isFinite(ageNum) && ageNum >= 0 && ageNum < 130 ? ageNum : null;
          const gender = activeMapping.gender ? String(r[activeMapping.gender] ?? '').trim().toLowerCase() : '';
          const language = activeMapping.language ? String(r[activeMapping.language] ?? '').trim() : undefined;
          const address = activeMapping.address ? String(r[activeMapping.address] ?? '').trim() : undefined;
          const occupation = activeMapping.occupation ? String(r[activeMapping.occupation] ?? '').trim() : undefined;
          const reference = activeMapping.reference ? String(r[activeMapping.reference] ?? '').trim() : undefined;
          const referredByPatient = activeMapping.referredByPatient ? String(r[activeMapping.referredByPatient] ?? '').trim() || undefined : undefined;
          const referredByDoctor = activeMapping.referredByDoctor ? String(r[activeMapping.referredByDoctor] ?? '').trim() || undefined : undefined;
          const medicalConditions = activeMapping.medicalConditions ? splitList(String(r[activeMapping.medicalConditions] ?? '')) : [];
          const allergies = activeMapping.allergies ? splitList(String(r[activeMapping.allergies] ?? '')) : [];

          return {
            index: i + 2, // 1-based sheet row number (row 1 is header)
            clinicPatientId: clinicPatientId || undefined,
            name,
            phone: phoneRaw || undefined,
            email: email || undefined,
            birthDate,
            rawBirthDate,
            age,
            gender: gender || undefined,
            language,
            address,
            occupation,
            reference,
            referredByPatient,
            referredByDoctor,
            medicalConditions,
            allergies,
          };
        });

      if (!parsed.length) {
        toast.error('No valid rows found to process.');
        setScanning(false);
        return;
      }

      // 3. Server compares the sheet with clinic patients (fails closed); only matches come back
      const existingIndex = await scanExistingClinicPatientIndex(clinicId, parsed);
      existingIndexRef.current = existingIndex;

      // 4. Deduplicate and classify every row
      const { classified, summary: dedupSummary } = deduplicatePatientRows(parsed, existingIndex, { requireBirthDate: requirePatientDob });

      setRows(classified);
      setSummary(dedupSummary);
      setResolutions(new Map());
      setCurrentPage(1);

      // Select default tab
      if (dedupSummary.idConflicts > 0) {
        setActiveTab('id_conflicts');
      } else if (dedupSummary.needsReview > 0) {
        setActiveTab('needs_review');
      } else if (dedupSummary.ready > 0) {
        setActiveTab('ready');
      } else if (dedupSummary.duplicates > 0) {
        setActiveTab('duplicates');
      } else {
        setActiveTab('all');
      }

      moveReview(0); setStep('review');
    } catch (e: any) {
      toast.error(`Filtering & Deduplication failed: ${e?.message || e}`);
    } finally {
      setScanning(false);
    }
  };

  /**
   * Apply user review resolutions for shared-phone rows.
   */
  const handleApplyResolutions = (appliedResolutions: Map<number, RowReviewResolution>) => {
    setResolutions(appliedResolutions);

    setRows((prev) => {
      const next = prev.map((r) => {
        const res = appliedResolutions.get(r.index);
        if (!res) return r;

        if (res.resolution === 'new_family_member') {
          if (!familyResolutionComplete(r, appliedResolutions) || !res.relationType) return r;
          return {
            ...r,
            action: 'create_family' as const,
            resolution: 'new_family_member' as const,
            familyRelation: {
              relatedPatientId: res.relatedPatientId,
              relatedRowIndex: res.relatedRowIndex,
              relatedPatientName: res.relatedPatientName,
              relationType: res.relationType,
            },
            statusReason: `New family member (${res.relationType} of ${res.relatedPatientName || 'existing patient'})`,
          };
        }
        if (res.resolution === 'unrelated_new_profile') {
          return {
            ...r,
            action: 'create' as const,
            resolution: 'unrelated_new_profile' as const,
            familyRelation: undefined,
            familyLink: undefined,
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

      // Recalculate summary metrics from updated rows
      let ready = 0;
      let needsReview = 0;
      let duplicates = 0;
      let invalid = 0;

      next.forEach((r) => {
        if (r.status === 'duplicate') duplicates++;
        else if (r.status === 'invalid') invalid++;
        else if (r.action === 'create' || r.action === 'create_family') ready++;
        else if (r.status === 'id_conflict') { /* counted separately */ }
        else if (r.action === 'review') needsReview++;
      });

      setSummary((s) => ({
        ...s,
        ready,
        needsReview,
        duplicates,
        invalid,
      }));

      return next;
    });

    toast.success('Shared-phone resolutions applied successfully.');
  };

  /** Give an ID-conflict row a new ID: typed by staff, or blank = auto-generate on import. */
  /** Re-check an invalid row after staff correct its phone/email inline. */
  const recheckRows = (fixes: Map<number, { phone: string; email: string; birthDate?: string }>) => {
    const index = existingIndexRef.current;
    if (!index) { toast.error('Re-upload the file to re-check rows.'); return 0; }
    let fixed = 0;
    let stillBad = 0;
    setRows((prev) => {
      const edited = prev.map((r) => {
        const f = fixes.get(r.index);
        return f ? { ...r, phone: f.phone || undefined, email: f.email || undefined,
          ...(f.birthDate !== undefined ? { rawBirthDate: f.birthDate, birthDate: validateImportDate(f.birthDate) } : {}) } : r;
      });
      // Include invalid rows too: fixing a contact must never conceal a repeated sheet ID.
      const { classified } = deduplicatePatientRows(edited.map((r) => ({ ...r })) as RawImportPatientRow[], index, { requireBirthDate: requirePatientDob });
      const byIndex = new Map(classified.filter((c) => fixes.has(c.index)).map((c) => [c.index, c]));
      const next = edited.map((r) => {
        const c = byIndex.get(r.index);
        if (!c) return r;
        if (c.status === 'invalid') stillBad++; else fixed++;
        return c;
      });
      setSummary((s) => ({
        ...s,
        ready: next.filter((r) => r.status !== 'duplicate' && r.status !== 'invalid' && (r.action === 'create' || r.action === 'create_family')).length,
        needsReview: next.filter((r) => r.status === 'needs_review').length,
        invalid: next.filter((r) => r.status === 'invalid').length,
        duplicates: next.filter((r) => r.status === 'duplicate').length,
        idConflicts: next.filter((r) => r.status === 'id_conflict').length,
      }));
      return next;
    });
    setTimeout(() => {
      if (fixed) toast.success(`${fixed} row(s) fixed and re-checked.`);
      if (stillBad) toast.error(`${stillBad} row(s) still have missing or invalid details.`);
    }, 0);
    return fixed;
  };

  const fixInvalidRow = (rowIndex: number) => {
    const row = rows.find((r) => r.index === rowIndex);
    if (!row) return;
    const e = invalidEdits[rowIndex] ?? { phone: row.phone ?? '', email: row.email ?? '' };
    recheckRows(new Map([[rowIndex, { phone: e.phone.trim(), email: e.email.trim().toLowerCase(), birthDate: e.birthDate ?? row.rawBirthDate ?? row.birthDate ?? '' }]]));
    setInvalidEdits((m) => { const n = { ...m }; delete n[rowIndex]; return n; });
  };

  /** Common format fixes: strip +91/0/spaces from phones, tidy emails, drop a broken email when the phone is valid. */
  const autoFixInvalid = () => {
    const fixes = new Map<number, { phone: string; email: string }>();
    rows.filter((r) => r.status === 'invalid' && r.name).forEach((r) => {
      const digits = normalizePhone(r.phone || '');
      let email = String(r.email || '').trim().toLowerCase().replace(/\s+/g, '').replace(/,/g, '.').replace(/\.+$/, '').replace(/^mailto:/, '');
      const emailOk = !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      if (!emailOk && validatePhone(digits).valid) email = '';
      fixes.set(r.index, { phone: digits, email });
    });
    if (!fixes.size) { toast.info('No invalid rows to fix.'); return; }
    recheckRows(fixes);
  };

  const saveAllInvalidEdits = () => {
    const fixes = new Map(Object.entries(invalidEdits).map(([key, edit]) => [Number(key), {
      phone: edit.phone.trim(), email: edit.email.trim().toLowerCase(), birthDate: edit.birthDate,
    }]));
    if (!fixes.size) return;
    recheckRows(fixes);
    setInvalidEdits({});
  };

  const saveAllIdEdits = () => {
    const edits = rows.filter((r) => r.status === 'id_conflict' && conflictEdits[r.index]?.trim());
    const proposed = rows.map((r) => edits.includes(r) ? { ...r, clinicPatientId: conflictEdits[r.index].trim() } : r);
    for (const r of edits) {
      const error = checkReplacementId(conflictEdits[r.index].trim(), r.index, proposed, existingIndexRef.current);
      if (error) { toast.error(`Row ${r.index}: ${error}`); return; }
    }
    setRows(rows.map((r) => !edits.includes(r) ? r : {
      ...r, originalPatientId: r.originalPatientId ?? r.clinicPatientId,
      clinicPatientId: conflictEdits[r.index].trim(), temporaryPatientId: false,
      status: 'ready' as const, action: 'create' as const,
      statusReason: `ID corrected from ${r.clinicPatientId} to ${conflictEdits[r.index].trim()}`,
    }));
    setSummary((s) => ({ ...s, idConflicts: s.idConflicts - edits.length, ready: s.ready + edits.length }));
    setConflictEdits({});
    toast.success(`${edits.length} patient ID correction(s) applied.`);
  };

  const resolveIdConflict = (rowIndex: number, mode: 'auto' | 'typed') => {
    const typed = (conflictEdits[rowIndex] || '').trim();
    if (mode === 'typed') {
      const err = checkReplacementId(typed, rowIndex, rows, existingIndexRef.current);
      if (err) { toast.error(err); return; }
    }
    const newId = mode === 'auto'
      ? pickSafeNewIds(1, rows.flatMap((x) => [x.clinicPatientId, x.originalPatientId]), existingIndexRef.current)[0]
      : typed;
    setRows((prev) => prev.map((r) => r.index !== rowIndex ? r : {
      ...r,
      originalPatientId: r.originalPatientId ?? r.clinicPatientId,
      clinicPatientId: newId,
      temporaryPatientId: mode === 'auto',
      status: 'ready' as const,
      action: 'create' as const,
      statusReason: mode === 'auto'
        ? `ID ${r.clinicPatientId} belonged to ${r.matchedPatientName} — new ID ${newId}`
        : `ID changed from ${r.clinicPatientId} to ${typed} (old ID belongs to ${r.matchedPatientName})`,
    }));
    setSummary((s) => ({ ...s, idConflicts: Math.max(0, s.idConflicts - 1), ready: s.ready + 1 }));
  };

  /** Delete the existing clinic patient holding this ID, only if they have no records; the row keeps its sheet ID. */
  const deleteConflictingPatient = async (rowIndex: number) => {
    const r = rows.find((x) => x.index === rowIndex);
    if (!r?.matchedProfileId || !clinicId) { toast.error('Existing patient not found'); await refreshConflicts(); return; }
    if (!window.confirm(`Delete ${r.matchedPatientName} (ID ${r.clinicPatientId}) from this clinic? Only allowed if they have no visits, bills or records. ${r.name} will then keep ID ${r.clinicPatientId}.`)) return;
    const { data, error } = await (supabase as any).rpc('delete_empty_conflicting_patient', { _clinic_id: clinicId, _patient_id: r.matchedProfileId });
    if (error) {
      toast.error(error.message);
      if (/not found/i.test(error.message)) await refreshConflicts();
      return;
    }
    if (!data?.deleted) {
      const list = (data?.blockers || []).map((b: any) => `${b.count} ${String(b.table).replace(/_/g, ' ')}`).join(', ');
      setForceTarget({ rowIndex, blockers: list });
      return;
    }
    markConflictFreed(rowIndex, `Empty record ${r.matchedPatientName} deleted — keeps ID ${r.clinicPatientId}`);
    toast.success(`${r.matchedPatientName} deleted; ID ${r.clinicPatientId} is free`);
  };

  const markConflictFreed = (rowIndex: number, reason: string) => {
    const r = rows.find((x) => x.index === rowIndex);
    if (r) existingIndexRef.current?.existingPatientIds.delete(normalizeId(r.clinicPatientId));
    setRows((prev) => prev.map((x) => x.index !== rowIndex ? x : {
      ...x, status: 'ready' as const, action: 'create' as const, statusReason: reason,
    }));
    setSummary((s) => ({ ...s, idConflicts: Math.max(0, s.idConflicts - 1), ready: s.ready + 1 }));
  };

  /** Admin, after password re-check: archive the existing patient with all their records, then free the ID. */
  const [forceTarget, setForceTarget] = useState<{ rowIndex: number; blockers: string } | null>(null);
  const [forcePwOpen, setForcePwOpen] = useState(false);
  const forceArchive = async () => {
    const t = forceTarget; setForceTarget(null);
    const r = t && rows.find((x) => x.index === t.rowIndex);
    if (!t || !r?.matchedProfileId || !clinicId) return;
    const { data, error } = await (supabase as any).rpc('force_archive_conflicting_patient', {
      _clinic_id: clinicId, _patient_id: r.matchedProfileId,
      _reason: `Wrong upload: ID ${r.clinicPatientId} reassigned to ${r.name} during import`,
    });
    if (error || !data?.deleted) {
      toast.error(error?.message || 'Could not archive');
      if (/not found/i.test(error?.message || '')) await refreshConflicts();
      return;
    }
    markConflictFreed(t.rowIndex, `${r.matchedPatientName} archived with records — ${r.name} keeps ID ${r.clinicPatientId}`);
    toast.success(`${r.matchedPatientName} and their records archived; ID ${r.clinicPatientId} is free`);
  };

  const unresolvedConflictCount = useMemo(() => rows.filter((r) => r.status === 'id_conflict').length, [rows]);

  /** One click: every remaining ID-conflict row gets a fresh auto-generated ID on import. */
  const autoAssignAllConflicts = () => {
    const n = rows.filter((r) => r.status === 'id_conflict').length;
    if (!n) return;
    if (!window.confirm(`Give new auto-generated IDs to all ${n} patient(s) whose sheet ID belongs to someone else? Existing patients stay unchanged.`)) return;
    const fresh = pickSafeNewIds(n, rows.flatMap((x) => [x.clinicPatientId, x.originalPatientId]), existingIndexRef.current);
    let k = 0;
    setRows((prev) => prev.map((r) => {
      if (r.status !== 'id_conflict') return r;
      const newId = fresh[k++];
      return {
        ...r,
        originalPatientId: r.originalPatientId ?? r.clinicPatientId,
        clinicPatientId: newId,
        temporaryPatientId: true,
        status: 'ready' as const,
        action: 'create' as const,
        statusReason: `ID ${r.clinicPatientId} belonged to ${r.matchedPatientName} — new ID ${newId}`,
      };
    }));
    setSummary((s) => ({ ...s, idConflicts: 0, ready: s.ready + n }));
    toast.success(`${n} patient(s) will get new IDs`);
  };

  const [bulkCleanupOpen, setBulkCleanupOpen] = useState(false);

  /**
   * The conflict list is built once at upload; patients may since have been archived,
   * deleted or imported. Re-read the clinic and re-classify only the ID-conflict rows.
   */
  const refreshConflicts = async () => {
    if (!clinicId || rechecking) return;
    setRechecking(true);
    try {
      const fresh = await scanExistingClinicPatientIndex(clinicId, rows);
      existingIndexRef.current = fresh;
      const conflictRows = rows.filter((r) => !r.result && !r.resolution);
      if (!conflictRows.length) return;
      const { classified } = deduplicatePatientRows(rows.map((r) => ({ ...r })) as RawImportPatientRow[], fresh, { requireBirthDate: requirePatientDob });
      const targets = new Set(conflictRows.map((r) => r.index));
      const byIndex = new Map(classified.filter((r) => targets.has(r.index)).map((c) => [c.index, c]));
      const next = rows.map((r) => byIndex.get(r.index) ?? r);
      setRows(next);
      setSummary((s) => ({
        ...s,
        ready: next.filter((r) => r.status !== 'duplicate' && r.status !== 'invalid' && (r.action === 'create' || r.action === 'create_family')).length,
        needsReview: next.filter((r) => r.status === 'needs_review').length,
        invalid: next.filter((r) => r.status === 'invalid').length,
        duplicates: next.filter((r) => r.status === 'duplicate').length,
        idConflicts: next.filter((r) => r.status === 'id_conflict').length,
      }));
      const left = next.filter((r) => r.status === 'id_conflict').length;
      toast.success(left ? `List refreshed — ${left} real ID conflict(s) remain.` : 'List refreshed — no ID conflicts remain.');
    } catch (e: any) {
      toast.error(`Could not refresh clinic patients: ${e?.message || e}`);
      throw e;
    } finally {
      setRechecking(false);
    }
  };
  const conflictItems = useMemo(() => rows
    .filter((r) => r.status === 'id_conflict' && r.matchedProfileId)
    .map((r) => ({ rowIndex: r.index, id: String(r.clinicPatientId ?? ''), incomingName: r.name, existingName: r.matchedPatientName || '', existingPatientId: r.matchedProfileId || '' })), [rows]);
  const onBulkArchived = (indexes: number[]) => {
    const set = new Set(indexes);
    rows.forEach((r) => { if (set.has(r.index)) existingIndexRef.current?.existingPatientIds.delete(normalizeId(r.clinicPatientId)); });
    setRows((prev) => prev.map((x) => !set.has(x.index) ? x : {
      ...x, status: 'ready' as const, action: 'create' as const,
      statusReason: `${x.matchedPatientName} archived (bulk cleanup) — ${x.name} keeps ID ${x.clinicPatientId}`,
    }));
    setSummary((s) => ({ ...s, idConflicts: Math.max(0, s.idConflicts - indexes.length), ready: s.ready + indexes.length }));
  };

  /** Rows whose email is already used by another clinic patient (resolved in the guided steps, not the family popup). */
  const emailConflictRows = useMemo(
    () => rows.filter((r) => r.status === 'needs_review' && r.action === 'review' && r.duplicateType?.startsWith('email')),
    [rows],
  );

  /** Rows needing family/shared-phone review */
  const reviewRows = useMemo(() => {
    return rows.filter((r) => r.status === 'needs_review' && !(r.action === 'review' && r.duplicateType?.startsWith('email')));
  }, [rows]);

  const unresolvedReviewCount = useMemo(() => {
    return rows.filter((r) => r.status === 'needs_review' && r.action === 'review' && !r.duplicateType?.startsWith('email')).length;
  }, [rows]);

  /** Email conflict: import the patient as their own profile without the shared email (phone stays). */
  const clearConflictingEmails = (indexes?: number[]) => {
    const target = indexes ? emailConflictRows.filter((r) => indexes.includes(r.index)) : emailConflictRows;
    if (!target.length) return;
    const noPhone = target.filter((r) => !validatePhone(r.phone || '').valid);
    if (noPhone.length) {
      toast.error(`${noPhone.length} row(s) have no valid phone — add a phone or a different email first.`);
    }
    const fixes = new Map(target.filter((r) => !noPhone.includes(r)).map((r) => [r.index, { phone: r.phone || '', email: '' }]));
    if (fixes.size) recheckRows(fixes);
  };

  /** Email conflict: give each row a plus alias (name+1@gmail.com) so mail still reaches the shared inbox. */
  const aliasConflictingEmails = () => {
    const used = new Set(rows.map((r) => String(r.email || '').trim().toLowerCase()).filter(Boolean));
    const fixes = new Map<number, { phone: string; email: string }>();
    for (const r of emailConflictRows) {
      const m = /^([^\s@+]+)(?:\+[^\s@]*)?@([^\s@]+\.[^\s@]+)$/.exec(String(r.email || '').trim().toLowerCase());
      if (!m) continue;
      let n = 1;
      while (used.has(`${m[1]}+${n}@${m[2]}`)) n++;
      const alias = `${m[1]}+${n}@${m[2]}`;
      used.add(alias);
      fixes.set(r.index, { phone: r.phone || '', email: alias });
    }
    if (fixes.size) { recheckRows(fixes); toast.success(`${fixes.size} email(s) changed to +alias — mail still reaches the same inbox.`); }
  };

  const [emailEdits, setEmailEdits] = useState<Record<number, string>>({});
  const saveConflictEmail = (r: ClassifiedPatientRow) => {
    const email = (emailEdits[r.index] ?? '').trim().toLowerCase();
    recheckRows(new Map([[r.index, { phone: r.phone || '', email }]]));
  };

  /**
   * Submit reviewed family rows and clean new profiles.
   */
  const runImport = async (formatAccepted = false) => {
    if (!clinicId || importing || bulkCleanupOpen || rechecking) return;
    if (dobPolicyLoading || dobPolicyError) { toast.error('Clinic settings unavailable. Please try again.'); return; }

    // Require all shared-phone rows to be resolved before submission
    if (unresolvedReviewCount > 0) {
      toast.error(`Please resolve all ${unresolvedReviewCount} shared-phone record(s) before importing.`);
      moveReview(4); setReviewDialogOpen(true);
      return;
    }

    if (unresolvedConflictCount > 0) {
      toast.error(`Give a new ID to ${unresolvedConflictCount} patient(s) whose ID belongs to someone else before importing.`);
      moveReview(2);
      return;
    }

    if (emailConflictRows.length > 0) {
      toast.error(`Step 3: ${emailConflictRows.length} patient(s) use an email that belongs to another patient. Go back to the Email conflicts step.`);
      return;
    }

    // Only import actionable rows: clean new profiles & reviewed family members
    const todo = rows.filter(isImportEligible);
    if (!todo.length) {
      toast.warning('No new patients to import.');
      return;
    }

    // Warn when Excel patient IDs don't follow the clinic's ID format. Never change them silently.
    if (!formatAccepted) {
      const { data: rule } = await supabase
        .from('clinic_patient_id_rules')
        .select('pattern')
        .eq('clinic_id', clinicId)
        .is('branch_id', null)
        .eq('is_active', true)
        .maybeSingle();
      const pattern = rule?.pattern || null;
      const mismatched = pattern
        ? todo.filter((r) => r.clinicPatientId && !matchesPatientIdFormat(r.clinicPatientId, pattern))
        : [];
      if (mismatched.length) {
        setFormatWarning({ pattern: pattern || '', rows: mismatched.map((r) => ({ index: r.index, id: r.clinicPatientId || '', name: r.name })) });
        return;
      }
    }
    setFormatWarning(null);

    setImporting(true);
    setProgress(0);
    setProgressLabel('');

    requestImportNotifyPermission();
    const next = [...rows];
    const batchSize = 50;
    let processed = 0;
    let successCount = 0;
    let failCount = 0;
    let familyLinkedCount = 0;
    const completedPatients = new Map<number, string>();
    let pending = [...todo];

    while (pending.length > 0) {
      const activeChunk = familyImportBatch(pending, completedPatients, batchSize);
      if (!activeChunk.length) {
        pending.forEach(r => { r.result = 'failed'; r.resultMessage = 'Selected family member was not imported successfully; no family link was created.'; failCount++; });
        processed += pending.length;
        setProgress(100);
        break;
      }
      pending = pending.filter(r => !activeChunk.includes(r));
      const batchNum = Math.floor(processed / batchSize) + 1;
      const totalBatches = Math.ceil(todo.length / batchSize);

      setProgressLabel(`Batch ${batchNum} of ${totalBatches}: processing ${activeChunk.length} patients…`);

      try {
        // Long imports outlive the sign-in token; refresh it before each batch and retry once on 401.
        const ensureFreshSession = async (force = false) => {
          const { data: s } = await supabase.auth.getSession();
          const exp = s.session?.expires_at ? s.session.expires_at * 1000 : 0;
          if (force || !s.session || exp - Date.now() < 5 * 60 * 1000) {
            const { error: refreshErr } = await supabase.auth.refreshSession();
            if (refreshErr) throw new Error('Your sign-in expired. Please sign in again and press Import to continue.');
          }
        };
        await ensureFreshSession();
        const invokeBatch = (payload: any) => supabase.functions.invoke('bulk-import-patients', { body: payload });
        const batchBody = {
            clinicId,
            requireBirthDate: requirePatientDob,
            finalChunk: pending.length === 0,
            rows: activeChunk.map((r) => ({
              clinicPatientId: r.clinicPatientId,
              temporaryPatientId: r.temporaryPatientId === true,
              originalPatientId: r.originalPatientId,
              patientName: r.name,
              phone: r.phone,
              email: r.email || undefined,
              birthDate: r.birthDate || undefined,
              age: r.age ?? undefined,
              gender: r.gender || undefined,
              language: r.language || undefined,
              address: r.address || undefined,
              occupation: r.occupation || undefined,
              reference: r.reference || undefined,
              referredByPatient: (r as any).referredByPatient || undefined,
              referredByDoctor: (r as any).referredByDoctor || undefined,
              medicalConditions: r.medicalConditions?.length ? r.medicalConditions : undefined,
              allergies: r.allergies?.length ? r.allergies : undefined,
              resolution: r.resolution,
              familyRelation: r.familyRelation
                ? {
                    relatedPatientId: r.familyRelation.relatedRowIndex === undefined ? r.familyRelation.relatedPatientId : completedPatients.get(r.familyRelation.relatedRowIndex),
                    relationType: r.familyRelation.relationType,
                  }
                : undefined,
              familyLink: r.familyRelation
                ? {
                    primaryProfileId: r.familyRelation.relatedRowIndex === undefined ? r.familyRelation.relatedPatientId : completedPatients.get(r.familyRelation.relatedRowIndex),
                    relationship: r.familyRelation.relationType,
                  }
                : undefined,
            })),
        };
        let { data, error } = await invokeBatch(batchBody);
        if (error && (error as any)?.context?.status === 401) {
          await ensureFreshSession(true);
          ({ data, error } = await invokeBatch(batchBody));
        }

        if (error) {
          const { readEdgeFunctionError } = await import('@/lib/edgeFunctionError');
          throw new Error(await readEdgeFunctionError(error, 'Import batch failed'));
        }
        if (data?.sessionId) setSessionId(data.sessionId);
        notifyMissingReferrals(data?.referralMatch);

        activeChunk.forEach((r, idx) => {
          const outcome = data?.results?.[idx];
          const status = outcome?.status;
          if (status === 'error' || status === 'failed') {
            r.result = 'failed';
            r.resultMessage = outcome?.error || outcome?.reason || 'Import failed';
            failCount++;
          } else if (status === 'skipped') {
            r.result = 'skipped';
            r.resultMessage = outcome?.reason || 'Skipped';
          } else if ((status === 'inserted' || status === 'linked') && outcome?.patientId) {
            r.result = 'success';
            completedPatients.set(r.index, outcome.patientId);
            if (outcome?.familyRelationCreated) {
              familyLinkedCount++;
            }
            r.resultMessage = outcome?.familyRelationCreated
              ? 'Registered (family linked)'
              : 'Registered';
            successCount++;
          } else {
            r.result = 'failed';
            r.resultMessage = 'The import did not confirm a saved patient.';
            failCount++;
          }
        });
      } catch (e: any) {
        activeChunk.forEach((r) => {
          r.result = 'failed';
          r.resultMessage = e?.message || 'Import batch failed';
          failCount++;
        });
      }

      processed += activeChunk.length;
      setProgress(Math.round((processed / todo.length) * 100));

      if (pending.length > 0) {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
      setRows([...next]);
    }

    // Mark all skipped, duplicate and invalid rows in results
    next.forEach((r) => {
      if (r.status === 'duplicate') {
        r.result = 'skipped';
        r.resultMessage = r.statusReason;
      } else if (r.status === 'invalid') {
        r.result = 'failed';
        r.resultMessage = r.statusReason;
      } else if (r.action === 'skip' && !r.result) {
        r.result = 'skipped';
        r.resultMessage = r.statusReason;
      }
    });

    setImporting(false);
    setProgressLabel('');
    setStep('done');
    setPreviewRefreshKey((k) => k + 1);

    const duplicatesSkipped = summary.duplicates;
    notifyImportFinished('Patient import finished', `${successCount} added, ${duplicatesSkipped} duplicates skipped, ${failCount} not added.`);
    if (failCount > 0) {
      toast.warning(`${successCount} patient(s) registered (${familyLinkedCount} family members linked), ${duplicatesSkipped} exact duplicates skipped, ${failCount} failed.`);
    } else {
      toast.success(`${successCount} new patient(s) registered, ${familyLinkedCount} family member(s) linked, ${duplicatesSkipped} exact duplicate(s) skipped.`);
    }
  };

  const reset = () => {
    setReviewStage(0); setRows([]);
    setRawRows([]);
    setHeaders([]);
    setMapping({});
    setSummary({
      total: 0,
      ready: 0,
      duplicates: 0,
      needsReview: 0,
      invalid: 0,
      duplicateById: 0,
      sharedPhone: 0,
      conflictEmail: 0,
    idConflicts: 0,
    });
    setResolutions(new Map());
    setStep('upload');
    setProgress(0);
    setProgressLabel('');
    setSessionId(null);
    setCurrentPage(1);
    setSearchQuery('');
  };

  // Filter rows based on active tab and search query
  const filteredRows = useMemo(() => {
    let list = rows;
    if (activeTab === 'ready') {
      list = list.filter((r) => r.action === 'create' || r.action === 'create_family');
    } else if (activeTab === 'id_conflicts') {
      list = list.filter((r) => r.status === 'id_conflict');
    } else if (activeTab === 'needs_review') {
      list = list.filter((r) => r.status === 'needs_review');
    } else if (activeTab === 'duplicates') {
      list = list.filter((r) => r.status === 'duplicate' || r.action === 'skip');
    } else if (activeTab === 'invalid') {
      list = list.filter((r) => r.status === 'invalid');
    }

    if (step === 'review' && reviewStage === 3) list = emailConflictRows;
    if (step === 'review' && reviewStage === 4) list = reviewRows;
    if (!searchQuery.trim()) return list;

    const query = searchQuery.trim().toLowerCase();
    return list.filter(
      (r) =>
        r.name?.toLowerCase().includes(query) ||
        r.phone?.includes(query) ||
        r.clinicPatientId?.toLowerCase().includes(query) ||
        r.email?.toLowerCase().includes(query) ||
        r.statusReason?.toLowerCase().includes(query)
    );
  }, [rows, activeTab, searchQuery, step, reviewStage, emailConflictRows, reviewRows]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, currentPage]);

  return (
    <div className="space-y-6">
      <BulkProgressDialog open={importing} title="Importing patients…" progress={progress} label={progressLabel} />
      {clinicId && (
        <BulkConflictCleanupDialog open={bulkCleanupOpen} onOpenChange={setBulkCleanupOpen}
          clinicId={clinicId} conflicts={conflictItems} onArchived={onBulkArchived} onStale={refreshConflicts} onComplete={refreshConflicts} />
      )}
      <AlertDialog open={!!forceTarget && !forcePwOpen} onOpenChange={(o) => { if (!o) setForceTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Patient has existing records</AlertDialogTitle>
            <AlertDialogDescription>
              {(() => { const r = rows.find((x) => x.index === forceTarget?.rowIndex); return r
                ? `${r.matchedPatientName} (ID ${r.clinicPatientId}) has ${forceTarget?.blockers}. If these were uploaded by mistake, you can archive this patient with all their records and files. A full copy is kept in the archive and the action is logged. ${r.name} will then keep ID ${r.clinicPatientId}.`
                : ''; })()}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={(e) => { e.preventDefault(); setForcePwOpen(true); }}>
              Archive &amp; delete (admin)
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <PasswordVerificationDialog
        open={forcePwOpen}
        onOpenChange={(o) => { setForcePwOpen(o); if (!o && forceTarget) { /* cancelled */ } }}
        onVerified={() => { setForcePwOpen(false); forceArchive(); }}
        title="Admin password required"
        description="Enter your password to archive this patient and their records."
      />
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-heading-md font-bold tracking-tight flex items-center gap-2">
            <Users className="h-6 w-6 text-primary" /> Patient Import
          </h2>
          <p className="text-body-sm text-muted-foreground">
            Bulk-import your clinic&apos;s patient registry with safe deduplication and family-link review.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => downloadStandardPatientTemplate('xlsx')}>
            <Download className="h-4 w-4 mr-1.5" /> Template (.xlsx)
          </Button>
          <Button variant="outline" size="sm" onClick={() => downloadStandardPatientTemplate('csv')}>
            <Download className="h-4 w-4 mr-1.5" /> Template (.csv)
          </Button>
        </div>
      </div>

      {clinicId && (step === 'upload' || step === 'done') && <PatientImportPreviewPanel clinicId={clinicId} refreshKey={previewRefreshKey} />}
      {clinicId && (step === 'upload' || step === 'done') && <PatientImportHistory clinicId={clinicId} refreshKey={previewRefreshKey} />}

      {/* Step 1: Upload */}
      {step === 'upload' && (
        <Card className="card-minimal border-dashed">
          <CardHeader className="text-center pb-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary mb-2">
              <FileSpreadsheet className="h-6 w-6" />
            </div>
            <CardTitle className="text-heading-sm">Upload Patient Spreadsheet</CardTitle>
            <CardDescription>
              Select an .xlsx, .xls, or .csv file containing patient contacts, UHIDs, and clinical details.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 max-w-lg mx-auto pb-8">
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
              }}
            />
            <Button
              className="w-full h-24 flex-col gap-2"
              variant="outline"
              onClick={() => fileRef.current?.click()}
              disabled={scanning}
            >
              <Upload className="h-6 w-6 text-primary" />
              <span>Choose Excel or CSV file</span>
              <span className="text-body-xs text-muted-foreground">Up to 10,000 rows supported</span>
            </Button>
            {scanning && (
              <div className="flex items-center justify-center gap-2 text-body-xs text-muted-foreground py-2">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                <span>Running first-check filtering & duplicate scan…</span>
              </div>
            )}
            {!clinicId && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>No active clinic found for your account.</AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      )}

      {/* Step 2: Map Columns */}
      {step === 'map' && (
        <Card className="card-minimal">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-heading-sm">Map Columns</CardTitle>
                <CardDescription>
                  {fileName} · {rawRows.length} rows found. Match your spreadsheet columns to standard patient fields.
                </CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setStep('upload')}>
                <ArrowLeft className="h-4 w-4 mr-1.5" /> Back
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {scanning ? (
              <div className="py-12 text-center space-y-3">
                <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
                <p className="text-sm font-medium">Running duplicate filter check across existing records…</p>
                <p className="text-xs text-muted-foreground">Checking Patient IDs, shared phones, and emails safely.</p>
              </div>
            ) : (
              <ExcelColumnMapper
                fileHeaders={headers}
                fields={PATIENT_IMPORT_FIELDS}
                mapping={mapping}
                onMappingChange={setMapping}
                sampleRows={rawRows.slice(0, 5)}
                onProceed={(m) => {
                  setMapping(m);
                  processMappedData(m);
                }}
                onCancel={() => setStep('upload')}
              />
            )}
          </CardContent>
        </Card>
      )}

      {/* Step 3: Review & First-Check Deduplication Results */}
      {(step === 'review' || step === 'done') && (
        <Card className="card-minimal">
          <CardHeader className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-heading-sm">
                  {step === 'done' ? 'Import Summary' : `Step ${reviewStage + 1} of 6 — ${reviewSteps[reviewStage]}`} 
                </CardTitle>
                <CardDescription>
                  {fileName}
                  {sessionId ? ` · Session ID: ${sessionId.slice(0, 8)}…` : ''}
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" disabled={summary.invalid === 0 || importing || rechecking || bulkCleanupOpen} onClick={() => downloadInvalidPatients(rows, rawRows)}>
                  <Download className="h-4 w-4 mr-1.5" />Download invalid data ({summary.invalid})
                </Button>
                {step === 'review' && <Button variant="outline" size="sm" disabled={importing || rechecking || bulkCleanupOpen} onClick={() => void refreshConflicts().catch(() => undefined)}>
                  {rechecking ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-1.5" />}
                  {rechecking ? 'Re-checking conflicts…' : 'Re-check all conflicts'}
                </Button>}
                <Button variant="ghost" size="sm" onClick={() => setStep('map')} disabled={importing || rechecking || bulkCleanupOpen || step === 'done'}>
                  <ArrowLeft className="h-4 w-4 mr-1.5" /> Adjust Mapping
                </Button>
                <Button variant="outline" size="sm" onClick={reset} disabled={importing || rechecking || bulkCleanupOpen}>
                  {step === 'done' ? 'Import another file' : 'Cancel'}
                </Button>
              </div>
            </div>

            {/* Top Summary Metrics Banner */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-3 bg-muted/40 rounded-lg border">
              <div className="p-2.5 rounded bg-background border">
                <p className="text-[11px] font-medium text-muted-foreground">Total in Sheet</p>
                <p className="text-xl font-bold">{summary.total}</p>
                <p className="text-[10px] text-muted-foreground">Rows parsed</p>
              </div>
              <div className="p-2.5 rounded bg-amber-500/10 border border-amber-500/30">
                <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300">Duplicates Skipped</p>
                <p className="text-xl font-bold text-amber-700 dark:text-amber-400">{summary.duplicates}</p>
                <p className="text-[10px] text-amber-700/80 dark:text-amber-400/80 font-medium">Will not be added again</p>
              </div>
              <div className="p-2.5 rounded bg-blue-500/10 border border-blue-500/30">
                <p className="text-[11px] font-medium text-blue-800 dark:text-blue-300">Needs Review</p>
                <p className="text-xl font-bold text-blue-700 dark:text-blue-400">{summary.needsReview}</p>
                <p className="text-[10px] text-blue-700/80 dark:text-blue-400/80 font-medium">Shared phone / contact</p>
              </div>
              <div className="p-2.5 rounded bg-emerald-500/10 border border-emerald-500/30">
                <p className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300">New Profiles to Add</p>
                <p className="text-xl font-bold text-emerald-700 dark:text-emerald-400">{summary.ready}</p>
                <p className="text-[10px] text-emerald-700/80 dark:text-emerald-400/80 font-medium">Will be imported</p>
              </div>
              <div className="p-2.5 rounded bg-background border">
                <p className="text-[11px] font-medium text-muted-foreground">Invalid / Missing</p>
                <p className={`text-xl font-bold ${summary.invalid > 0 ? 'text-destructive' : ''}`}>{summary.invalid}</p>
                <p className="text-[10px] text-muted-foreground">Missing name/contact</p>
              </div>
            </div>

            {step === 'review' && (
              <div className="space-y-4 border-b border-border pb-4" aria-label="Patient review wizard">
                <Progress value={(reviewStage + 1) / reviewSteps.length * 100} />
                <p className="text-body-sm text-muted-foreground">{[
                  `${summary.duplicates} exact duplicates will be skipped. Existing clinic patients stay unchanged.`,
                  `${summary.invalid} rows have missing or invalid details. Correct them below, or leave them out of this import.`,
                  `${unresolvedConflictCount} IDs need a decision. Keep existing patients with new IDs, or archive incorrect records to retain sheet IDs.`,
                  `${emailConflictRows.length} shared emails need a decision.`,
                  `${unresolvedReviewCount} shared-phone rows need your relationship decision.`,
                  `${summary.ready} patients ready to add · ${summary.duplicates} duplicates skipped · ${summary.invalid} invalid rows left out.`
                ][reviewStage]}</p>
                <div className="flex flex-wrap gap-2">
                  {reviewStage === 1 && summary.invalid > 0 && <Button variant="outline" onClick={autoFixInvalid}>Fix contact formats</Button>}
                  {reviewStage === 1 && <Button variant="outline" disabled={!Object.keys(invalidEdits).length || rechecking} onClick={saveAllInvalidEdits}>Save all corrections</Button>}
                  {reviewStage === 2 && unresolvedConflictCount > 0 && <>
                    <Button variant="destructive" onClick={() => setBulkCleanupOpen(true)}><ShieldCheck className="h-4 w-4 mr-2" />Archive incorrect records</Button>
                    <Button variant="outline" onClick={autoAssignAllConflicts}>Keep existing — use new IDs</Button>
                    <Button variant="outline" disabled={!Object.values(conflictEdits).some((value) => value.trim()) || rechecking} onClick={saveAllIdEdits}>Apply all ID corrections</Button>
                  </>}
                  {reviewStage === 3 && emailConflictRows.length > 0 && <>
                    <Button variant="outline" onClick={() => clearConflictingEmails()}>Continue without shared email</Button>
                    <Button variant="outline" onClick={aliasConflictingEmails}>Use email aliases</Button>
                  </>}
                  {reviewStage === 4 && unresolvedReviewCount > 0 && <Button onClick={() => setReviewDialogOpen(true)}>Review family links ({unresolvedReviewCount})</Button>}
                </div>
                {(reviewStage === 0 || reviewStage === 2) && clinicId && <ImportCorrections key={`${clinicId}-${previewRefreshKey}`} clinicId={clinicId} rows={rows} disabled={importing || rechecking || bulkCleanupOpen} onSaved={() => { setPreviewRefreshKey(k => k + 1); void refreshConflicts().catch(() => undefined); }} />}
                {reviewStage === 3 && emailConflictRows.length > 0 && <div className="overflow-x-auto border border-border rounded-md"><Table>
                  <TableHeader><TableRow><TableHead>Patient</TableHead><TableHead>Shared email</TableHead><TableHead>New email</TableHead><TableHead /></TableRow></TableHeader>
                  <TableBody>{emailConflictRows.map((r) => <TableRow key={r.index}>
                    <TableCell>{r.name}</TableCell><TableCell>{r.email} · {r.matchedPatientName}</TableCell>
                    <TableCell><Input aria-label={`New email for row ${r.index}`} value={emailEdits[r.index] ?? ''} onChange={(e) => setEmailEdits((p) => ({ ...p, [r.index]: e.target.value }))} /></TableCell>
                    <TableCell><Button variant="outline" onClick={() => saveConflictEmail(r)}>Save</Button></TableCell>
                  </TableRow>)}</TableBody>
                </Table></div>}
              </div>
            )}

            {/* Progress bar when importing */}
            {importing && (
              <div className="space-y-1.5 pt-1">
                <Progress value={progress} className="h-2.5" />
                <p className="text-xs text-muted-foreground text-center font-medium">{progressLabel}</p>
              </div>
            )}

            {/* Filter Tabs & Search Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              {step === 'done' && <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v as any); setCurrentPage(1); }}>
                <TabsList className="h-8">
                  <TabsTrigger value="ready" className="text-xs gap-1.5">
                    Ready to Import
                    <Badge variant="secondary" className="h-4 px-1.5 text-[10px] bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                      {summary.ready}
                    </Badge>
                  </TabsTrigger>
                  {(summary.idConflicts > 0 || rows.some((r) => r.originalPatientId)) && (
                    <TabsTrigger value="id_conflicts" className="text-xs gap-1.5">
                      ID Conflicts
                      <Badge variant="destructive" className="h-4 px-1.5 text-[10px]">
                        {summary.idConflicts}
                      </Badge>
                    </TabsTrigger>
                  )}
                  {summary.needsReview > 0 && (
                    <TabsTrigger value="needs_review" className="text-xs gap-1.5">
                      Family Review Needed
                      <Badge variant="secondary" className="h-4 px-1.5 text-[10px] bg-amber-500/20 text-amber-700 dark:text-amber-300">
                        {summary.needsReview}
                      </Badge>
                    </TabsTrigger>
                  )}
                  <TabsTrigger value="duplicates" className="text-xs gap-1.5">
                    Exact Duplicates (Skipped)
                    <Badge variant="secondary" className="h-4 px-1.5 text-[10px] bg-amber-500/20 text-amber-700 dark:text-amber-300">
                      {summary.duplicates}
                    </Badge>
                  </TabsTrigger>
                  <TabsTrigger value="all" className="text-xs gap-1.5">
                    All Rows
                    <Badge variant="outline" className="h-4 px-1.5 text-[10px]">
                      {summary.total}
                    </Badge>
                  </TabsTrigger>
                  {summary.invalid > 0 && (
                    <TabsTrigger value="invalid" className="text-xs gap-1.5">
                      Invalid Data
                      <Badge variant="destructive" className="h-4 px-1.5 text-[10px]">
                        {summary.invalid}
                      </Badge>
                    </TabsTrigger>
                  )}
                </TabsList>
              </Tabs>}

              <div className="flex items-center gap-2">
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    placeholder="Filter name, ID, phone…"
                    value={searchQuery}
                    onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                    className="h-8 pl-8 text-xs"
                  />
                </div>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-3" aria-busy={rechecking}>
            {/* Paginated Review Table */}
            <ScrollArea className="h-[420px] rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">Row</TableHead>
                    <TableHead className="w-28">Patient ID</TableHead>
                    <TableHead>Patient Name</TableHead>
                    <TableHead>Phone / Email</TableHead>
                    <TableHead>Demographics</TableHead>
                    <TableHead className="w-72">Status & Deduplication Info</TableHead>
                    <TableHead className="w-28 text-right">Result</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-muted-foreground text-xs">
                        No rows found matching current tab/search filter.
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedRows.map((r, i) => {
                      const isDup = r.status === 'duplicate';
                      const isInv = r.status === 'invalid';
                      const isReview = r.status === 'needs_review';
                      const isResolved = r.action === 'create_family' || r.resolution === 'unrelated_new_profile' || r.action === 'skip';

                      return (
                        <TableRow
                          key={`${r.index}-${i}`}
                          className={
                            isDup
                              ? 'bg-amber-500/5 hover:bg-amber-500/10 border-l-4 border-l-amber-500'
                              : isInv
                              ? 'bg-destructive/5 hover:bg-destructive/10 border-l-4 border-l-destructive'
                              : isReview && !isResolved
                              ? 'bg-blue-500/5 hover:bg-blue-500/10 border-l-4 border-l-blue-500'
                              : 'hover:bg-muted/50 border-l-4 border-l-emerald-500/40'
                          }
                        >
                          <TableCell className="text-body-xs text-muted-foreground font-mono">{r.index}</TableCell>
                          <TableCell className="text-body-xs font-mono font-medium">
                            {r.clinicPatientId ? (
                              <span className={isDup && r.duplicateType?.includes('patient_id') ? 'text-amber-700 dark:text-amber-400 font-bold' : ''}>
                                {r.clinicPatientId}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-body-sm font-medium">
                            <div>{r.name || '—'}</div>
                            {r.birthDate && <div className="text-[11px] text-muted-foreground">DOB: {r.birthDate}</div>}
                          </TableCell>
                          <TableCell className="text-body-xs">
                            <div className={isDup && r.duplicateType?.includes('phone') ? 'text-amber-700 dark:text-amber-400 font-bold' : ''}>
                              {r.phone || '—'}
                            </div>
                            {r.email && <div className="text-muted-foreground truncate max-w-[140px] text-[11px]">{r.email}</div>}
                          </TableCell>
                          <TableCell className="text-body-xs">
                            <div>{r.gender ? r.gender.toUpperCase() : '—'} {r.language ? `· ${r.language}` : ''}</div>
                            {r.address && <div className="text-muted-foreground truncate max-w-[140px] text-[11px]">{r.address}</div>}
                          </TableCell>
                          <TableCell className="text-body-xs">
                            {r.status === 'id_conflict' ? (
                              <div className="space-y-1.5">
                                <Badge variant="destructive" className="text-[10px]">ID belongs to another patient</Badge>
                                <p className="text-[11px] text-destructive leading-tight">{r.statusReason}</p>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <Input
                                    value={conflictEdits[r.index] || ''}
                                    onChange={(e) => setConflictEdits((m) => ({ ...m, [r.index]: e.target.value }))}
                                    onKeyDown={(e) => { if (e.key === 'Enter') resolveIdConflict(r.index, 'typed'); }}
                                    placeholder="Type new ID"
                                    className="h-7 text-xs font-mono w-28"
                                  />
                                  <Button size="sm" variant="outline" className="h-7 text-[11px] px-2" onClick={() => resolveIdConflict(r.index, 'typed')}>Use</Button>
                                  <Button size="sm" className="h-7 text-[11px] px-2" onClick={() => resolveIdConflict(r.index, 'auto')}>Auto-generate</Button>
                                  {r.matchedProfileId ? (
                                    <Button size="sm" variant="destructive" className="h-7 text-[11px] px-2" onClick={() => deleteConflictingPatient(r.index)}>Delete existing</Button>
                                  ) : (
                                    <Button size="sm" variant="outline" className="h-7 text-[11px] px-2" onClick={() => refreshConflicts()}>Re-check</Button>
                                  )}
                                </div>
                              </div>
                            ) : isDup ? (
                              <div className="space-y-1">
                                <Badge variant="outline" className="text-[10px] bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700">
                                  Duplicate — Will not be added again
                                </Badge>
                                <p className="text-[11px] text-amber-700 dark:text-amber-400 leading-tight">
                                  {r.statusReason}
                                </p>
                              </div>
                            ) : isInv ? (
                              <div className="space-y-1.5">
                                <Badge variant="destructive" className="text-[10px]">
                                  Invalid Row
                                </Badge>
                                <p className="text-[11px] text-destructive leading-tight">
                                  {r.statusReason}
                                </p>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <Input
                                    aria-label={`Phone for row ${r.index}`}
                                    value={invalidEdits[r.index]?.phone ?? r.phone ?? ''}
                                    onChange={(e) => setInvalidEdits((m) => ({ ...m, [r.index]: { ...m[r.index], phone: e.target.value, email: m[r.index]?.email ?? r.email ?? '' } }))}
                                    placeholder="Phone"
                                    className="h-7 text-xs w-28"
                                  />
                                  <Input
                                    aria-label={`Email for row ${r.index}`}
                                    value={invalidEdits[r.index]?.email ?? r.email ?? ''}
                                    onChange={(e) => setInvalidEdits((m) => ({ ...m, [r.index]: { ...m[r.index], phone: m[r.index]?.phone ?? r.phone ?? '', email: e.target.value } }))}
                                    placeholder="Email (optional)"
                                    className="h-7 text-xs w-40"
                                  />
                                  <Input
                                    aria-label={`Birth date for row ${r.index}`}
                                    value={invalidEdits[r.index]?.birthDate ?? r.rawBirthDate ?? r.birthDate ?? ''}
                                    onChange={(e) => setInvalidEdits((m) => ({ ...m, [r.index]: { ...m[r.index], phone: m[r.index]?.phone ?? r.phone ?? '', email: m[r.index]?.email ?? r.email ?? '', birthDate: e.target.value } }))}
                                    placeholder="DD/MM/YYYY"
                                    className="h-7 text-xs w-32"
                                  />
                                  <Button size="sm" className="h-7 text-[11px] px-2" onClick={() => fixInvalidRow(r.index)}>Save</Button>
                                </div>
                              </div>
                            ) : isReview ? (
                              <div className="space-y-1">
                                {isResolved ? (
                                  <>
                                    <Badge variant="outline" className="text-[10px] bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-300">
                                      Resolved: {r.action === 'create_family' ? 'New Family Member' : r.resolution === 'unrelated_new_profile' ? 'Unrelated Profile' : 'Skipped'}
                                    </Badge>
                                    <p className="text-[11px] text-muted-foreground leading-tight">
                                      {r.statusReason}
                                    </p>
                                  </>
                                ) : (
                                  <>
                                    <Badge variant="outline" className="text-[10px] bg-blue-500/15 text-blue-800 dark:text-blue-300 border-blue-300 flex items-center gap-1 w-fit">
                                      <Users className="h-3 w-3" /> Shared Contact Review Required
                                    </Badge>
                                    <p className="text-[11px] text-blue-700 dark:text-blue-300 leading-tight">
                                      {r.statusReason}
                                    </p>
                                    <Button
                                      variant="link"
                                      size="sm"
                                      className="h-auto p-0 text-[11px] text-primary"
                                      onClick={() => setReviewDialogOpen(true)}
                                    >
                                      Resolve in Review Popup →
                                    </Button>
                                  </>
                                )}
                              </div>
                            ) : (
                              <div className="space-y-1">
                                <Badge variant="outline" className="text-[10px] bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700">
                                  Ready to Add
                                </Badge>
                                <p className="text-[11px] text-muted-foreground">
                                  Will be imported as a new patient profile
                                </p>
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-body-xs text-right">
                            {r.result === 'success' && (
                              <span className="inline-flex items-center gap-1 text-primary font-medium text-xs">
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                {r.resultMessage || 'Imported'}
                              </span>
                            )}
                            {r.result === 'failed' && (
                              <span className="inline-flex items-center gap-1 text-destructive font-medium text-xs">
                                <XCircle className="h-3.5 w-3.5 shrink-0" />
                                {r.resultMessage || 'Failed'}
                              </span>
                            )}
                            {r.result === 'skipped' && (
                              <span className="text-muted-foreground text-[11px]">Skipped</span>
                            )}
                            {!r.result && (
                              <span className="text-muted-foreground text-[11px]">
                                {r.action === 'create' || r.action === 'create_family'
                                  ? 'Pending'
                                  : r.action === 'review'
                                  ? 'Needs Review'
                                  : 'Skipped'}
                              </span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </ScrollArea>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
                <div>
                  Showing {Math.min(filteredRows.length, (currentPage - 1) * PAGE_SIZE + 1)}–
                  {Math.min(filteredRows.length, currentPage * PAGE_SIZE)} of {filteredRows.length} rows
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                  >
                    <ChevronLeft className="h-3.5 w-3.5 mr-1" /> Previous
                  </Button>
                  <span>Page {currentPage} of {totalPages}</span>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                  >
                    Next <ChevronRight className="h-3.5 w-3.5 ml-1" />
                  </Button>
                </div>
              </div>
            )}

            {/* Bottom Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t">
              <div className="text-xs text-muted-foreground">
                {summary.duplicates > 0 && (
                  <span>
                    <strong>{summary.duplicates}</strong> duplicate(s) will be excluded from the import payload.
                  </span>
                )}
                {unresolvedReviewCount > 0 && (
                  <span className="ml-2 text-amber-700 dark:text-amber-400 font-medium">
                    ({unresolvedReviewCount} shared-phone record(s) must be resolved first).
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {step === 'review' && <>
                  <Button variant="outline" disabled={importing || bulkCleanupOpen || rechecking} onClick={() => reviewStage > 0 ? moveReview(reviewStage - 1) : setStep('map')}><ArrowLeft className="h-4 w-4 mr-2" />Back</Button>
                  {reviewStage < 5 ? <Button
                    disabled={importing || bulkCleanupOpen || rechecking || (reviewStage === 2 && unresolvedConflictCount > 0) || (reviewStage === 3 && emailConflictRows.length > 0) || (reviewStage === 4 && unresolvedReviewCount > 0)}
                    onClick={() => moveReview(reviewStage + 1)}>
                    {reviewStage === 1 && summary.invalid > 0 ? `Next — leave out ${summary.invalid} invalid rows` : 'Next'}<ChevronRight className="h-4 w-4 ml-2" />
                  </Button> : <Button onClick={() => runImport()} disabled={importing || bulkCleanupOpen || summary.ready === 0 || unresolvedReviewCount > 0 || unresolvedConflictCount > 0 || emailConflictRows.length > 0}>
                    <Upload className="h-4 w-4 mr-2" />Confirm — import {summary.ready} patient(s)
                  </Button>}
                </>}

              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Patient Family & Shared-Phone Review Popup Dialog */}
      <PatientFamilyReviewDialog
        open={reviewDialogOpen}
        onOpenChange={setReviewDialogOpen}
        reviewRows={reviewRows}
        initialResolutions={resolutions}
        onApplyResolutions={handleApplyResolutions}
      />

      <AlertDialog open={!!formatWarning} onOpenChange={(o) => !o && setFormatWarning(null)}>
        <AlertDialogContent className="max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Patient IDs don't match your clinic format</AlertDialogTitle>
            <AlertDialogDescription>
              {formatWarning?.rows.length} patient ID(s) in the Excel sheet don't follow your clinic format
              ({formatWarning?.pattern}). Keep the Excel IDs exactly as they are, or cancel and correct the sheet.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="max-h-48 overflow-y-auto rounded-md border border-border text-sm">
            {formatWarning?.rows.slice(0, 50).map((r) => (
              <div key={r.index} className="flex justify-between gap-2 border-b border-border px-3 py-1.5 last:border-0">
                <span className="text-muted-foreground">Row {r.index} · {r.name}</span>
                <span className="font-mono">{r.id}</span>
              </div>
            ))}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel, I'll fix the sheet</AlertDialogCancel>
            <AlertDialogAction onClick={() => runImport(true)}>Keep Excel IDs</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
