/**
 * Historical prescription OCR — onboarding helper.
 * A deployment officer uploads old prescription photos one by one; each image is
 * read by the prescription OCR edge function, the extracted visit is shown for
 * confirmation, and saving writes a back-dated `consultation_notes` row
 * (one note per visit date) plus the scanned image in private storage.
 */
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Loader2, ScanLine, Upload, Save, UserSearch } from 'lucide-react';

interface HistoricalPrescriptionOCRProps {
  clinicId: string | null;
  onSaved: () => void;
}

interface DoctorOption {
  userId: string;
  label: string;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

const fileToBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BulkHistoricalPDFImporter } from './BulkHistoricalPDFImporter';

export function HistoricalPrescriptionOCR({ clinicId, onSaved }: HistoricalPrescriptionOCRProps) {
  const [activeTab, setActiveTab] = useState<'bulk' | 'single'>('bulk');
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [doctorId, setDoctorId] = useState('');
  const [phone, setPhone] = useState('');
  const [patient, setPatient] = useState<{ id: string; name: string } | null>(null);
  const [lookingUp, setLookingUp] = useState(false);

  const [file, setFile] = useState<File | null>(null);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);

  const [visitDate, setVisitDate] = useState(todayIso());
  const [diagnosis, setDiagnosis] = useState('');
  const [medications, setMedications] = useState('');
  const [instructions, setInstructions] = useState('');
  const [confidence, setConfidence] = useState<number | null>(null);

  useEffect(() => {
    if (!clinicId) return;
    let cancelled = false;
    (async () => {
      const { data: docs } = await supabase
        .from('doctor_profiles')
        .select('user_id')
        .eq('clinic_id', clinicId);
      const ids = (docs || []).map((d: any) => d.user_id).filter(Boolean);
      if (!ids.length) return;
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .in('id', ids);
      if (cancelled) return;
      setDoctors(
        (profiles || []).map((p: any) => ({
          userId: p.id,
          label: p.full_name || p.email || 'Doctor',
        }))
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [clinicId]);

  const canSave = useMemo(
    () => !!clinicId && !!patient && !!doctorId && !!visitDate && (!!diagnosis || !!medications || !!instructions),
    [clinicId, patient, doctorId, visitDate, diagnosis, medications, instructions]
  );

  const lookupPatient = async () => {
    const digits = phone.replace(/\D/g, '').slice(-10);
    if (digits.length !== 10 || !clinicId) {
      toast.error('Enter the 10-digit mobile of a registered patient');
      return;
    }
    setLookingUp(true);
    try {
      const { data: rels } = await supabase
        .from('clinic_patient_relationships')
        .select('patient_id')
        .eq('clinic_id', clinicId)
        .is('deleted_at', null);
      const ids = Array.from(new Set((rels || []).map((r: any) => r.patient_id).filter(Boolean)));
      if (!ids.length) {
        setPatient(null);
        toast.error('This clinic has no registered patients yet');
        return;
      }
      let found: { id: string; name: string } | null = null;
      for (let i = 0; i < ids.length && !found; i += 500) {
        const { data: profs } = await supabase
          .from('profiles')
          .select('id, full_name, phone')
          .in('id', ids.slice(i, i + 500));
        const hit = (profs || []).find(
          (p: any) => String(p.phone ?? '').replace(/\D/g, '').slice(-10) === digits
        );
        if (hit) found = { id: hit.id, name: hit.full_name || digits };
      }
      setPatient(found);
      if (!found) toast.error('No patient with that mobile in this clinic — register them first');
    } finally {
      setLookingUp(false);
    }
  };

  const runOcr = async () => {
    if (!file) {
      toast.error('Choose a prescription image first');
      return;
    }
    setScanning(true);
    try {
      const image_base64 = await fileToBase64(file);
      const { data, error } = await supabase.functions.invoke('parse-prescription-image', {
        body: { image_base64 },
      });
      if (error) throw error;
      const extracted = (data as any)?.data;
      if (!extracted) throw new Error('No data returned from the scan');

      const meds = (extracted.medications || [])
        .map((m: any) =>
          [m.name, m.dosage, m.frequency, m.duration, m.instructions].filter(Boolean).join(' - ')
        )
        .filter(Boolean)
        .join('\n');
      setDiagnosis(extracted.diagnosis || '');
      setMedications(meds);
      setInstructions(extracted.special_instructions || '');
      setConfidence(typeof extracted.confidence === 'number' ? extracted.confidence : null);
      toast.success('Prescription read — check the values before saving');
    } catch (e: any) {
      console.error('[historical-ocr] scan failed', e);
      toast.error(e?.message || 'Could not read this prescription image');
    } finally {
      setScanning(false);
    }
  };

  const save = async () => {
    if (!canSave || !clinicId || !patient) return;
    setSaving(true);
    try {
      let attachmentUrl: string | null = null;
      if (file) {
        const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
        const path = `${clinicId}/${patient.id}/${visitDate}-${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from('historical-records')
          .upload(path, file, { contentType: file.type || 'image/jpeg', upsert: false });
        if (!upErr) attachmentUrl = path;
      }

      const plan = [medications ? `Medications:\n${medications}` : '', instructions]
        .filter(Boolean)
        .join('\n\n');

      const { error } = await (supabase.from('consultation_notes') as any).insert({
        clinic_id: clinicId,
        patient_id: patient.id,
        doctor_id: doctorId,
        visit_date: visitDate,
        created_at: `${visitDate}T00:00:00Z`,
        chief_complaint: null,
        diagnosis: diagnosis
          ? diagnosis.split(/[|;,]/).map((d) => d.trim()).filter(Boolean)
          : [],
        treatment_plan: plan || null,
        status: 'signed',
        signed_at: `${visitDate}T00:00:00Z`,
        source: 'prescription_scan',
        attachment_url: attachmentUrl,
      });
      if (error) throw error;

      toast.success(`Historical visit saved for ${patient.name} (${visitDate})`);
      setFile(null);
      setDiagnosis('');
      setMedications('');
      setInstructions('');
      setConfidence(null);
      onSaved();
    } catch (e: any) {
      console.error('[historical-ocr] save failed', e);
      toast.error(e?.message || 'Could not save this historical note');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'bulk' | 'single')}>
        <TabsList className="mb-4">
          <TabsTrigger value="bulk">Bulk Batch PDF Upload</TabsTrigger>
          <TabsTrigger value="single">Single Prescription Scan</TabsTrigger>
        </TabsList>

        <TabsContent value="bulk">
          <BulkHistoricalPDFImporter clinicId={clinicId} onSaved={onSaved} />
        </TabsContent>

        <TabsContent value="single">
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Upload one old prescription at a time. Each scan is saved as a back-dated visit note for the
              patient, so the timeline shows the real history.
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Patient mobile *</Label>
                <div className="flex gap-2">
                  <Input
                    className="h-10"
                    inputMode="numeric"
                    placeholder="9876543210"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      setPatient(null);
                    }}
                  />
                  <Button variant="outline" className="h-10 shrink-0" onClick={lookupPatient} disabled={lookingUp}>
                    {lookingUp ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserSearch className="h-4 w-4" />}
                  </Button>
                </div>
                {patient ? (
                  <Badge variant="default" className="text-[11px]">{patient.name}</Badge>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Doctor *</Label>
                <Select value={doctorId} onValueChange={setDoctorId}>
                  <SelectTrigger className="h-10">
                    <SelectValue placeholder={doctors.length ? 'Select doctor' : 'Add doctors first'} />
                  </SelectTrigger>
                  <SelectContent>
                    {doctors.map((d) => (
                      <SelectItem key={d.userId} value={d.userId}>
                        {d.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Visit date *</Label>
                <Input
                  className="h-10"
                  type="date"
                  max={todayIso()}
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Prescription image</Label>
                <Input
                  className="h-10"
                  type="file"
                  accept="image/*"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" onClick={runOcr} disabled={scanning || !file}>
                {scanning ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <ScanLine className="mr-1.5 h-4 w-4" />
                )}
                Read prescription
              </Button>
              {confidence !== null ? (
                <Badge variant="outline" className="text-[11px]">
                  OCR confidence {Math.round(confidence)}%
                </Badge>
              ) : null}
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Diagnosis (separate multiple with | )</Label>
                <Input className="h-10" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Medications</Label>
                <Textarea rows={4} value={medications} onChange={(e) => setMedications(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Instructions / notes</Label>
                <Textarea rows={2} value={instructions} onChange={(e) => setInstructions(e.target.value)} />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button onClick={save} disabled={!canSave || saving}>
                {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
                Save historical visit
              </Button>
            </div>

            <p className="text-xs text-muted-foreground">
              <Upload className="mr-1 inline h-3 w-3" />
              Scanned images are stored privately and linked to the note for audit.
            </p>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
