/**
 * Case-sheet scan → patient profile (clinic staff, clinic admin & doctors)
 *
 * Upload a scanned case sheet (PDF or image). It is read by
 * `parse-casesheet-registry`, the reviewer confirms name / age / gender /
 * diagnosis / treatment / medications / date, picks an existing patient (or registers a new one,
 * or locks to pre-selected patient), and on save:
 * 1. The scan is filed in `patient_documents` under `historical-records` storage.
 * 2. Extracted clinical content becomes a signed, date-wise historical consultation note.
 * 3. Demographics and notes are linked directly to the patient profile.
 */
import { useDeferredValue, useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/shared/hooks/useClinicAdminAuth';
import { useClinic } from '@/hooks/useClinic';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { normalizePhone } from '@/lib/phone';
import { searchClinicPatients } from '@/lib/patients/searchClinicPatients';
import { openDocumentInNewTab } from '@/lib/storage/viewDocument';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Calendar,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Loader2,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Search,
  Sparkles,
  UploadCloud,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface Fields {
  full_name: string;
  age: string;
  gender: string;
  phone: string;
  diagnosis: string;
  treatment: string;
  medications: string;
  visit_date: string;
  address: string;
  occupation: string;
  reference: string;
  allergies: string;
  medical_conditions: string;
  patient_code: string;
  notes: string;
}

const EMPTY: Fields = {
  full_name: '',
  age: '',
  gender: '',
  phone: '',
  diagnosis: '',
  treatment: '',
  medications: '',
  visit_date: '',
  address: '',
  occupation: '',
  reference: '',
  allergies: '',
  medical_conditions: '',
  patient_code: '',
  notes: '',
};

const listText = (v: any): string =>
  Array.isArray(v) ? v.filter(Boolean).join(', ') : v ? String(v) : '';

const fileToBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

const ageToBirthDate = (age: string) => {
  const years = Number(String(age || '').replace(/\D/g, ''));
  if (!years || years > 120) return null;
  return `${new Date().getFullYear() - years}-01-01`;
};

const splitList = (v: string) =>
  v
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

export interface CasesheetScanImportProps {
  /** Override the clinic context (staff portal passes the staff member's clinic). */
  clinicId?: string | null;
  /** Override the acting user (staff portal passes the signed-in staff user). */
  userId?: string | null;
  /** Where the "open patient profile" button should go. */
  patientProfileBasePath?: string;
  /** Pre-selected patient ID (locks the upload to this patient) */
  initialPatientId?: string | null;
  /** Pre-selected patient name for display */
  initialPatientName?: string | null;
  /** Callback fired when save succeeds */
  onSaved?: (patientId: string) => void;
  /** Optional callback to close dialog if embedded */
  onClose?: () => void;
  /** Compact or modal mode */
  embedded?: boolean;
}

export default function CasesheetScanImport({
  clinicId: clinicIdProp,
  userId: userIdProp,
  patientProfileBasePath = '/clinic-admin/patients',
  initialPatientId = null,
  initialPatientName = null,
  onSaved,
  onClose,
  embedded = false,
}: CasesheetScanImportProps = {}) {
  const clinicAdminAuth = useClinicAdminAuth();
  const { clinic } = useClinic();
  const { user: authUser } = useAuth();
  const queryClient = useQueryClient();

  const clinicId = clinicIdProp ?? clinicAdminAuth.clinicId ?? clinic?.id;
  const user = userIdProp ? ({ id: userIdProp } as { id: string }) : clinicAdminAuth.user ?? authUser;
  const { toast } = useToast();
  const navigate = useNavigate();

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [scanned, setScanned] = useState(false);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [patientSearch, setPatientSearch] = useState('');
  const [patientId, setPatientId] = useState<string>(initialPatientId || '');
  const [savedPatientId, setSavedPatientId] = useState<string | null>(null);
  const [historySearch, setHistorySearch] = useState('');
  const deferredHistorySearch = useDeferredValue(historySearch);

  useEffect(() => {
    if (initialPatientId) {
      setPatientId(initialPatientId);
    }
  }, [initialPatientId]);

  useEffect(() => {
    if (!file || !file.type.startsWith('image/')) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const effectivePatientQuery = useDeferredValue((patientSearch || fields.full_name).trim());

  const { data: matches = [], isFetching: searchingPatients } = useQuery({
    queryKey: ['casesheet-scan-patients', clinicId, effectivePatientQuery],
    enabled: !!clinicId && !initialPatientId && scanned,
    queryFn: () =>
      clinicId ? searchClinicPatients(clinicId, effectivePatientQuery, 20) : Promise.resolve([]),
  });

  const {
    data: recentScans = [],
    isLoading: loadingScans,
    isFetching: fetchingScans,
    refetch: refetchScans,
  } = useQuery({
    queryKey: ['casesheet-scan-recent', clinicId],
    enabled: !!clinicId && !embedded,
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await (supabase.from('patient_documents') as any)
        .select('id, patient_id, document_name, document_type, file_url, mime_type, description, created_at')
        .eq('clinic_id', clinicId)
        .eq('document_category', 'historical_case_sheet')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(30);
      if (error) throw error;
      const rows = (data || []) as any[];
      const pids = [...new Set(rows.map((r) => r.patient_id).filter(Boolean))];
      const names = new Map<string, string>();
      if (pids.length > 0) {
        const { data: profs } = await supabase
          .from('profiles')
          .select('id, full_name')
          .in('id', pids);
        (profs || []).forEach((p: any) => names.set(p.id, p.full_name || 'Patient'));
      }
      return rows.map((r) => ({ ...r, patient_name: names.get(r.patient_id) || 'Patient' }));
    },
  });

  const filteredScans = recentScans.filter((r: any) => {
    const q = deferredHistorySearch.trim().toLowerCase();
    if (!q) return true;
    return (
      r.patient_name?.toLowerCase().includes(q) ||
      r.document_name?.toLowerCase().includes(q) ||
      r.description?.toLowerCase().includes(q)
    );
  });

  const setField = (key: keyof Fields, value: string) =>
    setFields((f) => ({ ...f, [key]: value }));

  const scan = async () => {
    if (!file) return;
    setScanning(true);
    try {
      const file_base64 = await fileToBase64(file);
      const { data, error } = await supabase.functions.invoke('parse-casesheet-registry', {
        body: { file_base64, mime_type: file.type || 'application/pdf' },
      });
      if (error) throw new Error(error.message);
      if (!data?.success) throw new Error(data?.error || 'Extraction failed');
      const d = data.data || {};
      setConfidence(typeof d.confidence === 'number' ? d.confidence : null);
      setFields({
        full_name: d.full_name || initialPatientName || '',
        age: d.age ? String(d.age).replace(/\D/g, '') : '',
        gender: String(d.gender || '').toLowerCase(),
        phone: String(d.phone || '')
          .replace(/\D/g, '')
          .slice(-10),
        diagnosis: listText(d.diagnosis),
        treatment: listText(d.treatment),
        medications: listText(d.medications),
        visit_date: d.visit_date || '',
        address: d.address || '',
        occupation: d.occupation || '',
        reference: d.reference || '',
        allergies: listText(d.allergies),
        medical_conditions: listText(d.medical_conditions),
        patient_code: d.patient_code || '',
        notes: d.notes || '',
      });
      setScanned(true);
      setSavedPatientId(null);
      toast({
        title: 'Document parsed successfully',
        description: `Extracted patient details and visit notes${typeof d.confidence === 'number' ? ` (${Math.round(d.confidence)}% confidence)` : ''}.`,
      });
    } catch (e: any) {
      toast({
        title: 'Could not read this document',
        description: e?.message,
        variant: 'destructive',
      });
    } finally {
      setScanning(false);
    }
  };

  const save = async () => {
    if (!clinicId || !user?.id || !file) return;

    let targetPatientId = initialPatientId || patientId;

    if (!targetPatientId && !fields.full_name.trim()) {
      toast({ title: 'Patient name is required', variant: 'destructive' });
      return;
    }
    if (!targetPatientId && fields.phone.replace(/\D/g, '').length < 10) {
      toast({
        title: 'Pick a patient or add a 10-digit mobile',
        description: 'A new patient can only be registered with a mobile number.',
        variant: 'destructive',
      });
      return;
    }

    setSaving(true);
    try {
      if (!targetPatientId) {
        const { data, error } = await supabase.functions.invoke('invite-patient', {
          body: {
            patientName: fields.full_name.trim(),
            phone: normalizePhone(fields.phone),
            birthDate: ageToBirthDate(fields.age),
            gender: fields.gender || null,
            clinicId,
            doctorId: user.id,
            forceCreate: true,
          },
        });
        if (error) throw new Error(error.message);
        if (!data?.success) throw new Error(data?.error || 'Could not register this patient');
        targetPatientId = data.userId;
      }

      if (!targetPatientId) throw new Error('No patient ID returned');

      // Update patient profile demographics from sheet if available
      const birthDate = ageToBirthDate(fields.age);
      const updates: Record<string, any> = {};
      if (birthDate) updates.birth_date = birthDate;
      if (fields.gender) updates.gender = fields.gender;
      if (fields.address) updates.address_line1 = fields.address;
      if (fields.occupation) updates.occupation = fields.occupation;
      if (fields.reference) updates.reference = fields.reference;
      if (fields.allergies) updates.allergies = splitList(fields.allergies);
      if (fields.medical_conditions) updates.medical_conditions = splitList(fields.medical_conditions);
      if (Object.keys(updates).length > 0) {
        await (supabase.from('profiles') as any).update(updates).eq('id', targetPatientId);
      }

      // File the scan PDF in storage bucket `historical-records`
      const ext = (file.name.split('.').pop() || 'pdf').toLowerCase();
      const path = `${clinicId}/${targetPatientId}/casesheet-${Date.now()}.${ext}`;
      const mime = file.type || (ext === 'pdf' ? 'application/pdf' : 'image/jpeg');
      let attachmentUrl: string | null = null;

      const { error: upErr } = await supabase.storage
        .from('historical-records')
        .upload(path, file, { contentType: mime, upsert: false });
      if (upErr) throw new Error(`Upload failed: ${upErr.message}`);
      attachmentUrl = path;

      // Insert record in `patient_documents`
      const { error: docErr } = await (supabase.from('patient_documents') as any).insert({
        patient_id: targetPatientId,
        doctor_id: user.id,
        clinic_id: clinicId,
        document_name: file.name,
        document_type: mime.startsWith('image/') ? 'image' : 'pdf',
        document_category: 'historical_case_sheet',
        file_url: path,
        file_size: file.size,
        mime_type: mime,
        description:
          [fields.visit_date ? `Visit: ${fields.visit_date}` : '', fields.diagnosis]
            .filter(Boolean)
            .join(' · ') || 'Historical Scanned Case Sheet',
        source: 'casesheet_scan',
        is_external: true,
        is_active: true,
      });
      if (docErr) throw new Error(docErr.message);

      // Insert date-wise consultation note if clinical content exists
      if (fields.diagnosis || fields.treatment || fields.medications || fields.notes) {
        const visitDate = fields.visit_date || new Date().toISOString().slice(0, 10);
        const treatmentPlanParts = [
          fields.treatment ? `Treatment / Procedure:\n${fields.treatment}` : '',
          fields.medications ? `Medications Prescribed:\n${fields.medications}` : '',
          fields.notes ? `Clinical Notes:\n${fields.notes}` : '',
        ].filter(Boolean);

        const { error: noteErr } = await (supabase.from('consultation_notes') as any).insert({
          clinic_id: clinicId,
          patient_id: targetPatientId,
          doctor_id: user.id,
          visit_date: visitDate,
          created_at: `${visitDate}T00:00:00Z`,
          diagnosis: splitList(fields.diagnosis),
          treatment_plan: treatmentPlanParts.join('\n\n') || null,
          status: 'signed',
          signed_at: `${visitDate}T00:00:00Z`,
          source: 'casesheet_scan',
          attachment_url: attachmentUrl,
        });
        if (noteErr) throw new Error(noteErr.message);
      }

      setSavedPatientId(targetPatientId);
      void queryClient.invalidateQueries({ queryKey: ['casesheet-scan-recent', clinicId] });
      toast({
        title: 'Successfully saved to patient records',
        description:
          'Document filed under Patient Files and clinical data added date-wise to patient history.',
      });
      onSaved?.(targetPatientId);
    } catch (e: any) {
      toast({ title: 'Save failed', description: e?.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    setFile(null);
    setScanned(false);
    setConfidence(null);
    setFields(EMPTY);
    if (!initialPatientId) {
      setPatientId('');
      setPatientSearch('');
    }
    setSavedPatientId(null);
  };

  const exportCsv = () => {
    if (!filteredScans.length) return;
    const header = ['Patient', 'Document', 'Summary', 'Scanned At'];
    const rows = filteredScans.map((r: any) => [
      r.patient_name || '',
      r.document_name || '',
      r.description || '',
      r.created_at ? format(new Date(r.created_at), 'yyyy-MM-dd HH:mm') : '',
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `casesheet-scans-${format(new Date(), 'yyyyMMdd')}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };

  const confidenceBadgeClass =
    confidence === null
      ? ''
      : confidence >= 80
        ? 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-300'
        : confidence >= 55
          ? 'bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-300'
          : 'bg-rose-500/15 text-rose-700 border-rose-500/30 dark:text-rose-300';

  return (
    <div className={cn('space-y-5', !embedded && 'max-w-7xl mx-auto pb-10')}>
      {!embedded && (
        <section className="relative overflow-hidden rounded-2xl bg-[#0a0a0a] border border-emerald-500/20 p-5 sm:p-6 shadow-xl">
          <div className="pointer-events-none absolute -top-14 -right-10 h-48 w-48 rounded-full bg-emerald-500/20 blur-3xl" />
          <div className="relative flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-emerald-400">
                  Historical Case Sheet OCR &amp; Digitizer
                </p>
              </div>
              <h1 className="text-xl sm:text-2xl font-semibold text-white flex items-center gap-2.5">
                <ScanLine className="h-6 w-6 text-emerald-400 shrink-0" />
                <span>Scan &amp; File Paper Case Sheets</span>
              </h1>
              <p className="text-xs sm:text-sm text-white/65 max-w-2xl">
                Upload a scanned case sheet (PDF or photo) — AI extracts diagnosis, procedures, medications, and visit date directly into the patient profile.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => void refetchScans()}
                disabled={fetchingScans}
                className="min-h-[48px] lg:min-h-[38px] px-3.5 rounded-xl border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 hover:text-emerald-200 text-xs"
              >
                <RefreshCw className={cn('h-4 w-4 mr-1.5', fetchingScans && 'animate-spin')} />
                Refresh
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={exportCsv}
                disabled={!filteredScans.length}
                className="min-h-[48px] lg:min-h-[38px] px-3.5 rounded-xl border-white/15 bg-white/5 text-white/90 hover:bg-white/10 text-xs"
              >
                <Download className="h-4 w-4 mr-1.5 text-emerald-400" />
                Export CSV
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* Pre-selected patient banner */}
      {initialPatientId && (
        <div className="flex items-center justify-between rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <UserCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <span className="text-xs text-muted-foreground">Target Patient: </span>
              <span className="text-sm font-semibold text-foreground">
                {initialPatientName || fields.full_name || 'Selected Patient'}
              </span>
            </div>
          </div>
          <Badge
            variant="outline"
            className="border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-xs bg-emerald-500/10"
          >
            Pre-linked
          </Badge>
        </div>
      )}

      <div className={cn('grid gap-5', embedded ? 'lg:grid-cols-12' : 'lg:grid-cols-12')}>
        {/* Left Column: Upload & OCR */}
        <Card
          className={cn(
            'rounded-2xl border-border/80 bg-card shadow-xs',
            embedded ? 'lg:col-span-5' : 'lg:col-span-5',
          )}
        >
          <CardHeader className="pb-3 border-b border-border/60">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <span className="h-6 w-6 rounded-lg bg-[#0a0a0a] text-emerald-400 flex items-center justify-center text-xs font-bold">
                1
              </span>
              Upload Case Sheet PDF or Photo
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4 space-y-4">
            <label className="flex cursor-pointer flex-col items-center gap-2.5 rounded-2xl border-2 border-dashed border-border hover:border-emerald-500/60 bg-muted/30 p-6 text-center transition-colors min-h-[160px] justify-center">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Selected scan preview"
                  className="max-h-40 rounded-xl border border-border object-contain"
                />
              ) : (
                <div className="h-12 w-12 rounded-2xl bg-[#0a0a0a] border border-emerald-500/30 flex items-center justify-center">
                  <UploadCloud className="h-6 w-6 text-emerald-400" />
                </div>
              )}
              <span className="text-sm font-medium text-foreground break-all">
                {file ? file.name : 'Tap to choose PDF or photo of case sheet'}
              </span>
              <span className="text-xs text-muted-foreground">
                Supports PDF, JPG, or PNG historical records
              </span>
              <input
                type="file"
                accept="application/pdf,image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setFile(f);
                  setScanned(false);
                  setSavedPatientId(null);
                }}
              />
            </label>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <Button
                type="button"
                onClick={scan}
                disabled={!file || scanning}
                className="flex-1 min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs sm:text-sm gap-2"
              >
                {scanning ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {scanning ? 'Extracting Clinical Data…' : 'AI Extract & Parse'}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={reset}
                disabled={scanning || saving}
                className="min-h-[48px] px-4 rounded-xl text-xs sm:text-sm gap-1.5"
              >
                <RotateCcw className="h-4 w-4" />
                Reset
              </Button>
            </div>

            {confidence !== null && (
              <div className="flex items-center justify-between text-xs pt-1">
                <Badge variant="outline" className={cn('text-xs font-medium', confidenceBadgeClass)}>
                  AI OCR Confidence: {Math.round(confidence)}%
                </Badge>
                {scanned && (
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Extracted
                  </span>
                )}
              </div>
            )}

            <p className="text-xs text-muted-foreground leading-relaxed">
              Review and adjust extracted diagnosis, medications, and visit date before saving to patient history.
            </p>
          </CardContent>
        </Card>

        {/* Right Column: Review & Save */}
        <Card
          className={cn(
            'rounded-2xl border-border/80 bg-card shadow-xs',
            embedded ? 'lg:col-span-7' : 'lg:col-span-7',
          )}
        >
          <CardHeader className="pb-3 border-b border-border/60">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <span className="h-6 w-6 rounded-lg bg-[#0a0a0a] text-emerald-400 flex items-center justify-center text-xs font-bold">
                2
              </span>
              Review &amp; Confirm Extracted History
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4 space-y-4">
            {!scanned ? (
              <div className="py-16 text-center text-sm text-muted-foreground">
                <FileText className="h-9 w-9 mx-auto mb-2.5 opacity-40" />
                Upload a case sheet and tap &ldquo;AI Extract &amp; Parse&rdquo; to inspect and confirm fields here.
              </div>
            ) : (
              <>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Patient name</Label>
                    <Input
                      value={fields.full_name}
                      onChange={(e) => setField('full_name', e.target.value)}
                      className="min-h-[44px] lg:min-h-[38px] rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Visit date (Historical)</Label>
                    <Input
                      type="date"
                      value={fields.visit_date}
                      onChange={(e) => setField('visit_date', e.target.value)}
                      className="min-h-[44px] lg:min-h-[38px] rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Age (years)</Label>
                    <Input
                      value={fields.age}
                      onChange={(e) => setField('age', e.target.value)}
                      className="min-h-[44px] lg:min-h-[38px] rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Gender</Label>
                    <Select
                      value={fields.gender || undefined}
                      onValueChange={(v) => setField('gender', v)}
                    >
                      <SelectTrigger className="min-h-[44px] lg:min-h-[38px] rounded-xl">
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="male">Male</SelectItem>
                        <SelectItem value="female">Female</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Mobile Number</Label>
                    <Input
                      value={fields.phone}
                      onChange={(e) => setField('phone', e.target.value)}
                      className="min-h-[44px] lg:min-h-[38px] rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">UHID / Patient Code</Label>
                    <Input
                      value={fields.patient_code}
                      onChange={(e) => setField('patient_code', e.target.value)}
                      className="min-h-[44px] lg:min-h-[38px] rounded-xl"
                      placeholder="UHID from sheet"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs font-semibold text-foreground">
                      Diagnosis / Conditions
                    </Label>
                    <Textarea
                      value={fields.diagnosis}
                      onChange={(e) => setField('diagnosis', e.target.value)}
                      rows={2}
                      placeholder="e.g. Melasma, Acne Vulgaris Grade 2"
                      className="rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs font-semibold text-foreground">
                      Treatment / Procedure Done
                    </Label>
                    <Textarea
                      value={fields.treatment}
                      onChange={(e) => setField('treatment', e.target.value)}
                      rows={2}
                      placeholder="e.g. Chemical Peel, Laser Toning session 1"
                      className="rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs font-semibold text-foreground">
                      Medications Prescribed
                    </Label>
                    <Textarea
                      value={fields.medications}
                      onChange={(e) => setField('medications', e.target.value)}
                      rows={2}
                      placeholder="e.g. Tab Doxycycline 100mg OD, Sunscreen SPF 50"
                      className="rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs font-medium">Clinical Notes / Advice</Label>
                    <Textarea
                      value={fields.notes}
                      onChange={(e) => setField('notes', e.target.value)}
                      rows={2}
                      className="rounded-xl"
                    />
                  </div>
                </div>

                {!initialPatientId && (
                  <div className="space-y-2.5 rounded-2xl border border-border/80 bg-muted/20 p-3.5">
                    <Label className="text-xs font-semibold flex items-center gap-2">
                      <span className="h-5 w-5 rounded-md bg-[#0a0a0a] text-emerald-400 flex items-center justify-center text-[11px] font-bold">
                        3
                      </span>
                      Link to Clinic Patient
                    </Label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        value={patientSearch}
                        onChange={(e) => setPatientSearch(e.target.value)}
                        placeholder="Search existing patients by name, phone, or UHID…"
                        className="pl-9 min-h-[44px] lg:min-h-[38px] rounded-xl bg-background"
                      />
                    </div>
                    <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                      <button
                        type="button"
                        onClick={() => setPatientId('')}
                        className={cn(
                          'flex w-full min-h-[48px] items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs sm:text-sm font-medium transition-colors border',
                          !patientId
                            ? 'bg-[#0a0a0a] text-emerald-400 border-emerald-500/40'
                            : 'bg-background hover:bg-muted border-border/70',
                        )}
                      >
                        <UserPlus className="h-4 w-4 shrink-0" />
                        <span>
                          Register &ldquo;{fields.full_name || 'new patient'}&rdquo; as a new patient
                        </span>
                      </button>

                      {searchingPatients ? (
                        <div className="py-3 text-center text-xs text-muted-foreground flex items-center justify-center gap-1.5">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Searching patients…
                        </div>
                      ) : (
                        matches.map((p) => (
                          <button
                            type="button"
                            key={p.id}
                            onClick={() => setPatientId(p.id)}
                            className={cn(
                              'flex w-full min-h-[48px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs sm:text-sm transition-colors border',
                              patientId === p.id
                                ? 'bg-emerald-600 text-white border-emerald-500 font-medium'
                                : 'bg-background hover:bg-muted border-border/70',
                            )}
                          >
                            <div className="min-w-0">
                              <span className="font-medium truncate block">{p.full_name}</span>
                              {p.clinic_patient_id && (
                                <span
                                  className={cn(
                                    'text-[11px] font-mono',
                                    patientId === p.id ? 'text-white/80' : 'text-muted-foreground',
                                  )}
                                >
                                  {p.clinic_patient_id}
                                </span>
                              )}
                            </div>
                            <span
                              className={cn(
                                'text-xs tabular-nums shrink-0',
                                patientId === p.id ? 'text-white/90' : 'text-muted-foreground',
                              )}
                            >
                              {p.phone || '—'}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}

                <Button
                  type="button"
                  onClick={save}
                  disabled={saving}
                  className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm gap-2"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileText className="h-4 w-4" />
                  )}
                  {saving ? 'Saving document & notes…' : 'Save to Patient Records'}
                </Button>

                {savedPatientId && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3.5">
                    <span className="flex items-center gap-2 text-xs sm:text-sm text-emerald-800 dark:text-emerald-300 font-semibold">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      Saved — PDF filed &amp; clinical note linked date-wise!
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {onClose && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={onClose}
                          className="min-h-[44px] lg:min-h-[34px] rounded-xl"
                        >
                          Done
                        </Button>
                      )}
                      {!embedded && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => navigate(`${patientProfileBasePath}/${savedPatientId}`)}
                          className="min-h-[44px] lg:min-h-[34px] rounded-xl border-emerald-500/40"
                        >
                          Open patient profile
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Scanned Case Sheets Register (Responsive Table on Desktop / Cards on Mobile & Tablet) */}
      {!embedded && (
        <Card className="rounded-2xl border-border/80 bg-card shadow-xs">
          <CardHeader className="pb-3 border-b border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <FileText className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Recent Scanned Case Sheets ({filteredScans.length})
              </CardTitle>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Filter scans by patient or summary..."
                className="pl-9 min-h-[44px] lg:min-h-[38px] rounded-xl"
              />
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {loadingScans ? (
              <div className="py-10 flex items-center justify-center text-sm text-muted-foreground gap-2">
                <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
                Loading recent scans…
              </div>
            ) : filteredScans.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground border border-dashed rounded-2xl">
                No scanned case sheets found.
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden lg:block rounded-xl border border-border/80 overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-[#0a0a0a] hover:bg-[#0a0a0a]">
                        <TableHead className="text-[11px] uppercase tracking-wider text-emerald-400">
                          Patient
                        </TableHead>
                        <TableHead className="text-[11px] uppercase tracking-wider text-white/75">
                          Document
                        </TableHead>
                        <TableHead className="text-[11px] uppercase tracking-wider text-white/75">
                          Extracted Summary
                        </TableHead>
                        <TableHead className="text-[11px] uppercase tracking-wider text-white/75">
                          Date
                        </TableHead>
                        <TableHead className="text-right text-[11px] uppercase tracking-wider text-white/75">
                          Actions
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredScans.map((doc: any) => (
                        <TableRow key={doc.id} className="hover:bg-emerald-500/5">
                          <TableCell className="font-medium">{doc.patient_name}</TableCell>
                          <TableCell className="max-w-[200px] truncate text-xs text-muted-foreground">
                            {doc.document_name}
                          </TableCell>
                          <TableCell className="max-w-[260px] truncate text-xs">
                            {doc.description || 'Historical Case Sheet'}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground tabular-nums">
                            {format(new Date(doc.created_at), 'dd MMM yyyy')}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={!doc.file_url}
                                onClick={() => {
                                  const win = window.open('about:blank', '_blank');
                                  void openDocumentInNewTab(doc, win);
                                }}
                                className="h-8 px-2.5 text-xs rounded-lg"
                              >
                                <Eye className="h-3.5 w-3.5 mr-1" />
                                View Scan
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => navigate(`${patientProfileBasePath}/${doc.patient_id}`)}
                                className="h-8 px-2.5 text-xs rounded-lg bg-[#0a0a0a] hover:bg-emerald-700 text-white"
                              >
                                Profile
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile & Tablet Touch-Optimized Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 lg:hidden">
                  {filteredScans.map((doc: any) => (
                    <div
                      key={doc.id}
                      className="rounded-2xl border border-border/80 bg-background p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground truncate">
                            {doc.patient_name}
                          </p>
                          <p className="text-xs text-muted-foreground truncate mt-0.5">
                            {doc.document_name}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums shrink-0">
                          <Calendar className="h-3 w-3 text-emerald-600" />
                          {format(new Date(doc.created_at), 'dd MMM')}
                        </span>
                      </div>
                      <p className="text-xs text-foreground/85 line-clamp-2">
                        {doc.description || 'Historical Scanned Case Sheet'}
                      </p>
                      <div className="flex items-center gap-2 pt-1">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={!doc.file_url}
                          onClick={() => {
                            const win = window.open('about:blank', '_blank');
                            void openDocumentInNewTab(doc, win);
                          }}
                          className="flex-1 min-h-[48px] text-xs rounded-xl"
                        >
                          <Eye className="h-4 w-4 mr-1.5" />
                          View Scan
                        </Button>
                        <Button
                          type="button"
                          onClick={() => navigate(`${patientProfileBasePath}/${doc.patient_id}`)}
                          className="flex-1 min-h-[48px] bg-[#0a0a0a] hover:bg-emerald-700 text-white text-xs rounded-xl"
                        >
                          Open Profile
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
