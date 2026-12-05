import { useRxSectionLayout } from '@/lib/prescriptions/rxSectionLayout';
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { ensureMicrophoneAccess } from '@/lib/media/microphone';
import {
  Mic, Loader2, Check, X, RotateCcw,
  Pill, AlertTriangle, Square, Plus, ChevronDown, ChevronRight
} from 'lucide-react';
import { CaseSheetData } from './index';

type ScribePhase = 'idle' | 'recording' | 'transcribing' | 'parsing' | 'review' | 'error';

interface ParsedCaseSheet {
  chief_complaint: string;
  history_of_present_illness: string;
  past_medical_history: string;
  family_history: string;
  social_history: string;
  general_examination: string;
  skin_examination: string;
  primary_diagnosis: string;
  differential_diagnoses: string[];
  severity_assessment: string;
  treatment_plan: string;
  patient_education: string;
  follow_up_instructions: string;
  follow_up_date: string | null;
  vital_signs: Record<string, string>;
  icd_codes: string[];
}

interface ParsedPrescription {
  detected: boolean;
  template_name: string | null;
  medications: Array<{
    name: string; dosage: string; frequency: string;
    duration: string; route: string; instructions: string;
  }>;
  diagnosis: string;
  instructions: string;
  follow_up: string;
}

interface ConsultationScribeOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  patientContext: {
    age: number | null;
    gender?: string;
    allergies?: string[];
    medical_conditions?: string[];
  };
  onApply: (fields: Partial<CaseSheetData>, transcript: string) => void | Promise<void>;
  onPrescriptionDetected: (prescription: ParsedPrescription) => void;
  patientId?: string;
  doctorId?: string;
  clinicId?: string;
  caseSheetId?: string;
  sessionId?: string;
  appointmentId?: string;
}

const FIELD_LABELS: Record<string, string> = {
  chief_complaint: 'Chief Complaint',
  history_of_present_illness: 'History of Present Illness',
  past_medical_history: 'Past Medical History',
  family_history: 'Family History',
  social_history: 'Social History',
  general_examination: 'General Examination',
  skin_examination: 'Skin Examination',
  primary_diagnosis: 'Primary Diagnosis',
  differential_diagnoses: 'Differential Diagnoses',
  severity_assessment: 'Severity Assessment',
  treatment_plan: 'Treatment Plan',
  patient_education: 'Patient Education',
  follow_up_instructions: 'Follow-up Instructions',
  follow_up_date: 'Follow-up Date',
  vital_signs: 'Vital Signs',
  icd_codes: 'ICD Codes',
};

type EditedField = string;
type EditedSheet = Record<string, EditedField>;

const toEdited = (cs: ParsedCaseSheet): EditedSheet => {
  const out: EditedSheet = {};
  Object.entries(cs).forEach(([k, v]) => {
    if (Array.isArray(v)) out[k] = v.join(', ');
    else if (v && typeof v === 'object') {
      out[k] = Object.entries(v).filter(([, vv]) => vv).map(([kk, vv]) => `${kk}: ${vv}`).join('\n');
    } else out[k] = String(v ?? '');
  });
  return out;
};

const fromEdited = (key: string, val: string): any => {
  if (key === 'differential_diagnoses' || key === 'icd_codes') {
    return val.split(',').map(s => s.trim()).filter(Boolean);
  }
  if (key === 'vital_signs') {
    const obj: Record<string, string> = {};
    val.split('\n').forEach(line => {
      const [k, ...rest] = line.split(':');
      if (k && rest.length) obj[k.trim()] = rest.join(':').trim();
    });
    return obj;
  }
  return val;
};

const mergeNonEmpty = (existing: EditedSheet, incoming: EditedSheet): EditedSheet => {
  const out = { ...existing };
  Object.entries(incoming).forEach(([k, v]) => {
    if (v && v.trim()) out[k] = v;
  });
  return out;
};

export const ConsultationScribeOverlay: React.FC<ConsultationScribeOverlayProps> = ({
  isOpen,
  onClose,
  patientContext,
  onApply,
  onPrescriptionDetected,
  patientId,
  doctorId,
  clinicId,
  caseSheetId,
  sessionId,
  appointmentId,
}) => {
  const [phase, setPhase] = useState<ScribePhase>('idle');
  const { layout: rxLayout } = useRxSectionLayout(clinicId);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [editedSheet, setEditedSheet] = useState<EditedSheet>({});
  const [parsedPrescription, setParsedPrescription] = useState<ParsedPrescription | null>(null);
  const [selectedFields, setSelectedFields] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [appendMode, setAppendMode] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Reset on first open only (preserve state across re-records)
  useEffect(() => {
    if (isOpen) {
      setPhase('idle');
      setRecordingDuration(0);
      setTranscript('');
      setEditedSheet({});
      setParsedPrescription(null);
      setSelectedFields(new Set());
      setError(null);
      setShowTranscript(false);
      setAppendMode(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const startRecording = useCallback(async (append = false) => {
    try {
      setError(null);
      audioChunksRef.current = [];
      setAppendMode(append);

      const micAccess = await ensureMicrophoneAccess();
      if (!micAccess.ok) {
        setError(micAccess.message || 'Microphone access blocked');
        setPhase('error');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, sampleRate: 44100 }
      });
      streamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';

      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) audioChunksRef.current.push(e.data); };
      mediaRecorder.start(1000);
      setPhase('recording');
      setRecordingDuration(0);
      timerRef.current = setInterval(() => setRecordingDuration(p => p + 1), 1000);
    } catch (err: any) {
      setError(err.name === 'NotAllowedError' ? 'Microphone permission denied.' : 'Failed to start recording: ' + err.message);
      setPhase('error');
    }
  }, []);

  const stopRecording = useCallback(() => {
    if (!mediaRecorderRef.current || phase !== 'recording') return;
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    if (recordingDuration < 3) {
      toast.error('Please record for at least 3 seconds.');
      return;
    }
    const mediaRecorder = mediaRecorderRef.current;
    mediaRecorder.onstop = async () => {
      if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
      const audioBlob = new Blob(audioChunksRef.current, { type: mediaRecorder.mimeType });
      if (audioBlob.size < 1000) { setError('Recording too short or empty'); setPhase('error'); return; }
      await processAudio(audioBlob, mediaRecorder.mimeType);
    };
    mediaRecorder.stop();
  }, [phase, recordingDuration]);

  const cancelRecording = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    if (mediaRecorderRef.current && phase === 'recording') {
      try { mediaRecorderRef.current.onstop = null as any; mediaRecorderRef.current.stop(); } catch {}
    }
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
    audioChunksRef.current = [];
    // If we already have parsed content, go back to review; else close
    if (Object.keys(editedSheet).length > 0) {
      setPhase('review');
    } else {
      onClose();
    }
  }, [phase, onClose, editedSheet]);

  const handleDialogClose = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    if (mediaRecorderRef.current && phase === 'recording') {
      try { mediaRecorderRef.current.onstop = null as any; mediaRecorderRef.current.stop(); } catch {}
    }
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
    audioChunksRef.current = [];
    onClose();
  }, [phase, onClose]);

  const uploadAudio = async (audioBlob: Blob, mimeType: string): Promise<string | null> => {
    if (!patientId) return null;
    try {
      const ext = mimeType.includes('mp4') ? 'mp4' : mimeType.includes('webm') ? 'webm' : 'audio';
      const docId = (crypto as any).randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
      const filePath = `patient-documents/${patientId}/scribe-${docId}.${ext}`;
      const { error: upErr } = await supabase.storage.from('scans').upload(filePath, audioBlob, {
        cacheControl: '3600', upsert: false, contentType: mimeType,
      });
      if (upErr) throw upErr;
      const { data: urlData } = supabase.storage.from('scans').getPublicUrl(filePath);
      const fileUrl = urlData?.publicUrl || null;
      const ts = new Date().toISOString().replace(/[:.]/g, '-');
      const { error: dbErr } = await supabase.from('patient_documents').insert({
        id: docId,
        patient_id: patientId,
        doctor_id: doctorId || null,
        clinic_id: clinicId || null,
        session_id: sessionId || null,
        case_sheet_id: caseSheetId || null,
        document_name: `Consultation audio ${ts}.${ext}`,
        document_type: 'audio',
        document_category: caseSheetId ? 'case_sheet_audio' : 'consultation_audio',
        file_url: fileUrl,
        file_size: audioBlob.size,
        mime_type: mimeType,
        is_active: true,
      } as any);
      if (dbErr) throw dbErr;
      toast.success('Consultation audio saved');
      return fileUrl;
    } catch (e: any) {
      console.error('Audio upload failed:', e);
      toast.error('Could not save audio recording');
      return null;
    }
  };

  const processAudio = async (audioBlob: Blob, mimeType: string) => {
    setPhase('transcribing');
    try {
      // Fire-and-forget save to documents so it shows up in patient files / case sheet
      uploadAudio(audioBlob, mimeType);

      const reader = new FileReader();
      const base64Promise = new Promise<string>((resolve, reject) => {
        reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = reject;
      });
      reader.readAsDataURL(audioBlob);
      const base64Audio = await base64Promise;

      const { data, error: transcribeError } = await supabase.functions.invoke('transcribe-audio', {
        body: { audio: base64Audio, mimeType, durationSeconds: recordingDuration }
      });
      if (transcribeError || !data?.success) {
        throw new Error(data?.error || transcribeError?.message || 'Transcription failed');
      }
      const newTranscript = data.text as string;
      const combinedTranscript = appendMode && transcript ? `${transcript}\n\n${newTranscript}` : newTranscript;
      setTranscript(combinedTranscript);

      setPhase('parsing');
      const { data: parseData, error: parseError } = await supabase.functions.invoke('parse-consultation-scribe', {
        body: { transcript: combinedTranscript, patientContext, reportType: 'dermatology', sectionLayout: rxLayout.map(({ key, title, enabled, custom }) => ({ key, title, enabled, custom })) }
      });
      if (parseError || !parseData?.success) {
        throw new Error(parseData?.error || parseError?.message || 'Parsing failed');
      }
      const caseSheet = parseData.case_sheet as ParsedCaseSheet;
      const prescription = parseData.prescription as ParsedPrescription;

      const incomingEdited = toEdited(caseSheet);
      const finalEdited = appendMode ? mergeNonEmpty(editedSheet, incomingEdited) : incomingEdited;
      setEditedSheet(finalEdited);
      setParsedPrescription(prescription);

      const updates: Partial<CaseSheetData> = {};
      Object.entries(finalEdited).forEach(([field, raw]) => {
        if (!raw || !raw.trim()) return;
        const value = fromEdited(field, raw);
        if (value !== undefined && value !== '' && !(Array.isArray(value) && value.length === 0)) {
          (updates as any)[field] = value;
        }
      });

      const appliedCount = Object.keys(updates).length;
      if (appliedCount > 0 || prescription?.detected) {
        if (appliedCount > 0) {
          await Promise.resolve(onApply(updates, combinedTranscript));
          toast.success('Case sheet updated from consultation');
        }
        if (prescription?.detected) {
          onPrescriptionDetected(prescription);
        }
      } else {
        toast.info('No clinical fields detected in recording');
      }
      setAppendMode(false);
      onClose();
    } catch (err: any) {
      console.error('Processing error:', err);
      setError(err.message);
      setPhase('error');
    }
  };

  const handleApply = async () => {
    if (!editedSheet || selectedFields.size === 0) return;
    setApplying(true);
    try {
      const updates: Partial<CaseSheetData> = {};
      selectedFields.forEach(field => {
        const raw = editedSheet[field];
        if (raw === undefined) return;
        const value = fromEdited(field, raw);
        if (value !== undefined && value !== '' && !(Array.isArray(value) && value.length === 0)) {
          (updates as any)[field] = value;
        }
      });
      await Promise.resolve(onApply(updates, transcript));
      toast.success('Case sheet updated from consultation');
      if (parsedPrescription?.detected) {
        onPrescriptionDetected(parsedPrescription);
      }
      onClose();
    } catch (e: any) {
      toast.error(e?.message || 'Failed to apply');
    } finally {
      setApplying(false);
    }
  };

  const toggleField = (field: string) => {
    setSelectedFields(prev => {
      const next = new Set(prev);
      if (next.has(field)) next.delete(field); else next.add(field);
      return next;
    });
  };

  const updateField = (field: string, val: string) => {
    setEditedSheet(prev => ({ ...prev, [field]: val }));
    if (val && val.trim() && !selectedFields.has(field)) {
      setSelectedFields(prev => new Set(prev).add(field));
    }
  };

  const formatDuration = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  const orderedKeys = Object.keys(FIELD_LABELS);

  const isBusy = phase === 'recording' || phase === 'transcribing' || phase === 'parsing';

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open && !isBusy) handleDialogClose(); }}>
      <DialogContent
        className="max-w-3xl w-[95vw] h-[90vh] sm:h-[85vh] flex flex-col overflow-hidden p-0 gap-0"
        onPointerDownOutside={(e) => { if (isBusy) e.preventDefault(); }}
        onInteractOutside={(e) => { if (isBusy) e.preventDefault(); }}
        onEscapeKeyDown={(e) => { if (isBusy) e.preventDefault(); }}
      >
        <DialogHeader className="px-6 py-4 border-b shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <Mic className="h-5 w-5 text-primary" />
            Consultation Voice Scribe
            {phase === 'recording' && (
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                — Recording protected. Use Stop or Cancel to close.
              </span>
            )}
          </DialogTitle>
        </DialogHeader>

        {/* Idle Phase */}
        {phase === 'idle' && (
          <div className="flex-1 flex flex-col items-center justify-center py-12 space-y-6 px-6">
            <div className="h-24 w-24 rounded-full bg-primary/10 flex items-center justify-center">
              <Mic className="h-10 w-10 text-primary" />
            </div>
            <div className="text-center space-y-1 max-w-md">
              <p className="text-lg font-semibold text-foreground">Ready to Record Consultation</p>
              <p className="text-sm text-muted-foreground">
                Click below to begin dictating or recording the patient consultation. MediKno AI will automatically generate SOAP notes and extract prescription details.
              </p>
            </div>
            <div className="flex gap-3">
              <Button size="lg" onClick={() => startRecording(false)} className="gap-2">
                <Mic className="h-4 w-4" /> Start Recording
              </Button>
              <Button variant="outline" onClick={handleDialogClose}>
                Cancel
              </Button>
            </div>
          </div>
        )}

        {/* Recording Phase */}
        {phase === 'recording' && (
          <div className="flex-1 flex flex-col items-center justify-center py-12 space-y-6 px-6">
            <div className="relative">
              <div className="h-24 w-24 rounded-full bg-destructive/10 flex items-center justify-center animate-pulse">
                <Mic className="h-10 w-10 text-destructive" />
              </div>
              <div className="absolute -bottom-2 left-1/2 -translate-x-1/2">
                <Badge variant="destructive" className="text-sm font-mono">{formatDuration(recordingDuration)}</Badge>
              </div>
            </div>
            <div className="text-center space-y-1">
              <p className="text-lg font-medium">{appendMode ? 'Appending to recording...' : 'Recording Consultation...'}</p>
              <p className="text-sm text-muted-foreground">Speak naturally with the patient. Click stop when done.</p>
            </div>
            <div className="flex gap-3">
              <Button variant="destructive" size="lg" onClick={stopRecording}>
                <Square className="h-4 w-4 mr-2 fill-current" /> Stop Recording
              </Button>
              <Button variant="outline" onClick={cancelRecording}>
                <X className="h-4 w-4 mr-2" /> Cancel
              </Button>
            </div>
          </div>
        )}

        {(phase === 'transcribing' || phase === 'parsing') && (
          <div className="flex-1 flex flex-col items-center justify-center py-12 space-y-4 px-6">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <p className="text-lg font-medium">
              {phase === 'transcribing' ? 'Converting speech to text...' : 'Analyzing consultation...'}
            </p>
            <p className="text-sm text-muted-foreground">
              {phase === 'transcribing' ? 'This may take a moment for longer recordings.' : 'Extracting SOAP data and prescription info.'}
            </p>
          </div>
        )}

        {/* Review Phase — scrollable body + sticky footer */}
        {phase === 'review' && (
          <>
            <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4 space-y-3">
              {parsedPrescription?.detected && (
                <div className="p-3 rounded-lg border border-primary/30 bg-primary/5 flex items-start gap-2">
                  <Pill className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <div className="flex-1 text-sm">
                    <span className="font-medium">Prescription detected</span>
                    {parsedPrescription.template_name && (
                      <span className="text-muted-foreground"> — Template: "{parsedPrescription.template_name}"</span>
                    )}
                    {parsedPrescription.medications.length > 0 && (
                      <span className="text-muted-foreground"> — {parsedPrescription.medications.length} medication(s)</span>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">Quick Rx will open after you apply.</p>
                  </div>
                </div>
              )}

              {/* Transcript collapsible */}
              {transcript && (
                <div className="rounded-lg border bg-muted/30">
                  <button
                    type="button"
                    onClick={() => setShowTranscript(s => !s)}
                    className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium"
                  >
                    {showTranscript ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    Transcript ({transcript.length} chars)
                  </button>
                  {showTranscript && (
                    <Textarea
                      value={transcript}
                      onChange={(e) => setTranscript(e.target.value)}
                      className="text-xs min-h-[120px] m-2 mt-0"
                    />
                  )}
                </div>
              )}

              <div className="flex items-center justify-between sticky top-0 bg-background z-10 py-1">
                <p className="text-sm text-muted-foreground">Edit fields and select what to apply:</p>
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => {
                    const all = new Set(Object.keys(editedSheet).filter(k => editedSheet[k]?.trim()));
                    setSelectedFields(all);
                  }}>Select All</Button>
                  <Button variant="ghost" size="sm" onClick={() => setSelectedFields(new Set())}>Clear</Button>
                </div>
              </div>

              <div className="space-y-2">
                {orderedKeys.map((key) => {
                  const val = editedSheet[key] ?? '';
                  const checked = selectedFields.has(key);
                  return (
                    <div
                      key={key}
                      className={`flex items-start gap-3 p-3 rounded-lg border transition-colors ${checked ? 'border-primary/40 bg-primary/[0.03]' : 'border-border'}`}
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={() => toggleField(key)}
                        className="mt-1"
                      />
                      <div className="flex-1 min-w-0">
                        <label className="text-sm font-medium cursor-pointer" onClick={() => toggleField(key)}>
                          {FIELD_LABELS[key] || key}
                        </label>
                        <Textarea
                          value={val}
                          onChange={(e) => updateField(key, e.target.value)}
                          placeholder={`Add ${FIELD_LABELS[key]?.toLowerCase() || key}...`}
                          className="mt-1 text-sm min-h-[60px]"
                          rows={key === 'history_of_present_illness' || key === 'treatment_plan' ? 4 : 2}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-between items-center gap-3 px-6 py-3 border-t bg-background shrink-0">
              <Button variant="outline" size="sm" onClick={() => startRecording(true)} disabled={applying}>
                <Plus className="h-4 w-4 mr-2" /> Record again
              </Button>
              <div className="flex gap-2">
                <Button variant="outline" onClick={handleDialogClose} disabled={applying}>Close</Button>
                <Button onClick={handleApply} disabled={selectedFields.size === 0 || applying}>
                  {applying ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Check className="h-4 w-4 mr-2" />}
                  Apply {selectedFields.size} Field{selectedFields.size !== 1 ? 's' : ''}
                </Button>
              </div>
            </div>
          </>
        )}

        {phase === 'error' && (
          <div className="flex-1 flex flex-col items-center justify-center py-12 space-y-4 px-6">
            <AlertTriangle className="h-12 w-12 text-destructive" />
            <p className="text-lg font-medium">Something went wrong</p>
            <p className="text-sm text-muted-foreground text-center max-w-md">{error}</p>
            <div className="flex gap-3">
              <Button onClick={() => startRecording(false)}>
                <RotateCcw className="h-4 w-4 mr-2" /> Try Again
              </Button>
              {Object.keys(editedSheet).length > 0 && (
                <Button variant="secondary" onClick={() => setPhase('review')}>Back to review</Button>
              )}
              <Button variant="outline" onClick={handleDialogClose}>Close</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
