/**
 * Case-sheet scan → patient profile (clinic staff & doctors)
 *
 * Upload a scanned case sheet (PDF or image). It is read by
 * `parse-casesheet-registry`, the reviewer confirms name / age / gender /
 * diagnosis / treatment / medications / date, picks an existing patient (or registers a new one,
 * or locks to pre-selected patient), and on save:
 * 1. The scan is filed in `patient_documents` under `historical-records` storage.
 * 2. Extracted clinical content becomes a signed, date-wise historical consultation note.
 * 3. Demographics and notes are linked directly to the patient profile.
 */
import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/shared/hooks/useClinicAdminAuth';
import { useClinic } from '@/hooks/useClinic';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { normalizePhone } from '@/lib/phone';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  CheckCircle2,
  FileText,
  Loader2,
  ScanLine,
  UploadCloud,
  UserCheck,
  UserPlus,
  Sparkles,
} from 'lucide-react';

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

const listText = (v: any): string => (Array.isArray(v) ? v.filter(Boolean).join(', ') : v ? String(v) : '');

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

const splitList = (v: string) => v.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);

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
  
  const clinicId = clinicIdProp ?? clinicAdminAuth.clinicId ?? clinic?.id;
  const user = userIdProp ? ({ id: userIdProp } as { id: string }) : clinicAdminAuth.user ?? authUser;
  const { toast } = useToast();
  const navigate = useNavigate();

  const [file, setFile] = useState<File | null>(null);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [scanned, setScanned] = useState(false);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [patientSearch, setPatientSearch] = useState('');
  const [patientId, setPatientId] = useState<string>(initialPatientId || '');
  const [savedPatientId, setSavedPatientId] = useState<string | null>(null);

  useEffect(() => {
    if (initialPatientId) {
      setPatientId(initialPatientId);
    }
  }, [initialPatientId]);

  const { data: patients = [] } = useQuery({
    queryKey: ['casesheet-scan-patients', clinicId],
    queryFn: async () => {
      if (!clinicId) return [] as { id: string; full_name: string; phone: string | null }[];
      const { data } = await (supabase as any)
        .from('clinic_patient_relationships')
        .select('patient_id')
        .eq('clinic_id', clinicId)
        .eq('status', 'active');
      const ids = (data || []).map((r: any) => r.patient_id).filter(Boolean);
      if (!ids.length) return [];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name, phone')
        .in('id', ids)
        .order('full_name');
      return (profiles || []) as any[];
    },
    enabled: !!clinicId && !initialPatientId,
  });

  const matches = useMemo(() => {
    if (initialPatientId) return [];
    const q = (patientSearch || fields.full_name).trim().toLowerCase();
    if (!q) return patients.slice(0, 20);
    return patients
      .filter(
        (p: any) =>
          p.full_name?.toLowerCase().includes(q) || String(p.phone || '').includes(q.replace(/\D/g, '')),
      )
      .slice(0, 20);
  }, [patients, patientSearch, fields.full_name, initialPatientId]);

  const setField = (key: keyof Fields, value: string) => setFields((f) => ({ ...f, [key]: value }));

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
        phone: String(d.phone || '').replace(/\D/g, '').slice(-10),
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
      toast({ title: 'Could not read this document', description: e?.message, variant: 'destructive' });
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
        description: [fields.visit_date ? `Visit: ${fields.visit_date}` : '', fields.diagnosis]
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
      toast({
        title: '✅ Successfully saved to patient records',
        description: 'Document filed under Patient Files and clinical data added date-wise to patient history.',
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
    setFields(EMPTY);
    setScanned(false);
    setConfidence(null);
    if (!initialPatientId) {
      setPatientId('');
      setPatientSearch('');
    }
    setSavedPatientId(null);
  };

  return (
    <div className="space-y-4">
      {!embedded && (
        <div>
          <h1 className="sr-only">Scan a case sheet</h1>
          <p className="text-body-sm text-muted-foreground">
            Upload a scanned case sheet (PDF or photo) — AI extracts the diagnosis, treatment, medications,
            and visit date, automatically filing it into the patient's historical records.
          </p>
        </div>
      )}

      {/* If pre-selected patient */}
      {initialPatientId && (
        <div className="flex items-center justify-between rounded-xl border border-primary/30 bg-primary/5 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-primary shrink-0" />
            <div>
              <span className="text-xs text-muted-foreground">Target Patient: </span>
              <span className="text-sm font-semibold text-foreground">
                {initialPatientName || fields.full_name || 'Selected Patient'}
              </span>
            </div>
          </div>
          <Badge variant="outline" className="border-primary/40 text-primary text-xs bg-primary/10">
            Pre-linked
          </Badge>
        </div>
      )}

      <div className={`grid gap-4 ${embedded ? 'lg:grid-cols-12' : 'lg:grid-cols-2'}`}>
        <Card className={`card-minimal ${embedded ? 'lg:col-span-5' : ''}`}>
          <CardHeader className="pb-3">
            <CardTitle className="text-body-md flex items-center gap-2">
              <UploadCloud className="h-4 w-4 text-primary" />
              1 · Upload Case Sheet PDF or Scan
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-dashed border-border bg-muted/40 p-6 text-center transition-colors hover:border-primary/50">
              <UploadCloud className="h-7 w-7 text-primary" />
              <span className="text-body-sm font-medium">
                {file ? file.name : 'Choose a PDF or photo of the case sheet'}
              </span>
              <span className="text-body-xs text-muted-foreground">PDF, JPG or PNG · historical case sheet</span>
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

            <div className="flex items-center gap-2">
              <Button onClick={scan} disabled={!file || scanning} className="flex-1 gap-1.5">
                {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-amber-300" />}
                {scanning ? 'OCR Reading in progress…' : 'AI Extract & Parse'}
              </Button>
              <Button variant="outline" onClick={reset} disabled={scanning || saving}>Clear</Button>
            </div>

            {confidence !== null && (
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <Badge variant="secondary" className="text-body-xs">
                  AI OCR Confidence: {Math.round(confidence)}%
                </Badge>
                {scanned && <span className="text-scoring-excellent font-medium">Data Extracted</span>}
              </div>
            )}

            <p className="text-body-xs text-muted-foreground">
              Review and adjust extracted diagnosis, medications, and visit date before saving.
            </p>
          </CardContent>
        </Card>

        <Card className={`card-minimal ${embedded ? 'lg:col-span-7' : ''}`}>
          <CardHeader className="pb-3">
            <CardTitle className="text-body-md flex items-center gap-2">
              <ScanLine className="h-4 w-4 text-amber-600" />
              2 · Review & Confirm Patient History Data
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {!scanned ? (
              <div className="py-12 text-center text-body-sm text-muted-foreground">
                <FileText className="h-8 w-8 mx-auto mb-2 opacity-40" />
                Upload a case sheet and click "AI Extract & Parse" to view structured fields here.
              </div>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-body-xs">Patient name</Label>
                    <Input value={fields.full_name} onChange={(e) => setField('full_name', e.target.value)} className="h-9" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-body-xs">Visit date (Historical)</Label>
                    <Input type="date" value={fields.visit_date} onChange={(e) => setField('visit_date', e.target.value)} className="h-9" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-body-xs">Age (years)</Label>
                    <Input value={fields.age} onChange={(e) => setField('age', e.target.value)} className="h-9" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-body-xs">Gender</Label>
                    <Select value={fields.gender || undefined} onValueChange={(v) => setField('gender', v)}>
                      <SelectTrigger className="h-9"><SelectValue placeholder="Select" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="male">Male</SelectItem>
                        <SelectItem value="female">Female</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-body-xs">Mobile Number</Label>
                    <Input value={fields.phone} onChange={(e) => setField('phone', e.target.value)} className="h-9" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-body-xs">UHID / Patient Code</Label>
                    <Input value={fields.patient_code} onChange={(e) => setField('patient_code', e.target.value)} className="h-9" placeholder="UHID from sheet" />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label className="text-body-xs font-semibold text-foreground">Diagnosis / Conditions</Label>
                    <Textarea
                      value={fields.diagnosis}
                      onChange={(e) => setField('diagnosis', e.target.value)}
                      rows={2}
                      placeholder="e.g. Melasma, Acne Vulgaris Grade 2"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label className="text-body-xs font-semibold text-foreground">Treatment / Procedure Done</Label>
                    <Textarea
                      value={fields.treatment}
                      onChange={(e) => setField('treatment', e.target.value)}
                      rows={2}
                      placeholder="e.g. Chemical Peel, Laser Toning session 1"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label className="text-body-xs font-semibold text-foreground">Medications Prescribed</Label>
                    <Textarea
                      value={fields.medications}
                      onChange={(e) => setField('medications', e.target.value)}
                      rows={2}
                      placeholder="e.g. Tab Doxycycline 100mg OD, Sunscreen SPF 50"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label className="text-body-xs">Clinical Notes / Advice</Label>
                    <Textarea value={fields.notes} onChange={(e) => setField('notes', e.target.value)} rows={2} />
                  </div>
                </div>

                {!initialPatientId && (
                  <div className="space-y-2 rounded-xl border border-border p-3">
                    <Label className="text-body-xs font-medium">3 · Attach to Patient</Label>
                    <Input
                      value={patientSearch}
                      onChange={(e) => setPatientSearch(e.target.value)}
                      placeholder="Search existing patients by name or phone…"
                      className="h-9"
                    />
                    <div className="max-h-36 space-y-1 overflow-y-auto">
                      <button
                        onClick={() => setPatientId('')}
                        className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-body-sm ${
                          !patientId ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'
                        }`}
                      >
                        <UserPlus className="h-4 w-4" />
                        Register “{fields.full_name || 'new patient'}” as a new patient
                      </button>
                      {matches.map((p: any) => (
                        <button
                          key={p.id}
                          onClick={() => setPatientId(p.id)}
                          className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-body-sm ${
                            patientId === p.id ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'
                          }`}
                        >
                          <span>{p.full_name}</span>
                          <span className="text-body-xs opacity-70">{p.phone || '—'}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <Button onClick={save} disabled={saving} className="w-full gap-2">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                  {saving ? 'Saving document & notes…' : 'Save to Patient Records'}
                </Button>

                {savedPatientId && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/40 p-3">
                    <span className="flex items-center gap-2 text-body-sm text-scoring-excellent font-medium">
                      <CheckCircle2 className="h-4 w-4" />
                      Saved — PDF filed & clinical note linked date-wise!
                    </span>
                    <div className="flex items-center gap-2">
                      {onClose && (
                        <Button size="sm" variant="outline" onClick={onClose}>
                          Done
                        </Button>
                      )}
                      {!embedded && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => navigate(`${patientProfileBasePath}/${savedPatientId}`)}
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
    </div>
  );
}
