import { useClinic } from '@/hooks/useClinic';
import { DiagnosisPicker } from '@/shared/components/prescriptions/DiagnosisPicker';
import { useTrainingWorkflowSettings } from '@/hooks/useTrainingWorkflowSettings';
import { findMappedDiagnosisTemplate } from '@/lib/clinical/diagnosisTemplate';
import React, { useState, useEffect, useRef } from 'react';
import { normalizePrescriptionData, normalizeWarnings } from '@/lib/prescriptionNormalize';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { UnavailableMedicinesDialog, type UnavailableMedicine } from '@/shared/components/prescriptions/UnavailableMedicinesDialog';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { readEdgeFunctionError } from '@/lib/edgeFunctionError';
import { Loader2, Mic, FileText, Sparkles, Send, Pill, Star, Copy, History, Eye, Download, MessageCircle, CheckCircle2, Plus, PencilLine } from 'lucide-react';
import { PrescriptionPreviewEditor, type PrescriptionSaveAction } from './PrescriptionPreviewEditor';
import { useVoicePrescription, PrescriptionData } from '@/doctor/hooks/useVoicePrescription';
import { extractDiagnosisFromHtml } from '@/utils/prescriptionHtml';
import { useRxWorkspacePrefs } from '@/lib/prescriptions/rxWorkspacePrefs';
import { buildLastMedicationSettingsRows, mergeWithExistingClinicDefaults } from '@/lib/prescriptions/lastMedicationSettings';
import { LayoutPanelLeft, ListOrdered } from 'lucide-react';

interface QuickPrescriptionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  patientName: string;
  doctorId: string;
  sessionId?: string;
  analysisContext?: string;
  reportType?: 'facial' | 'hair' | 'skin';
  diagnosisFromAnalysis?: string; // Primary diagnosis detected from AI analysis
  clinicId?: string;
  appointmentId?: string | null;
  initialTab?: 'saved' | 'template' | 'ai' | 'voice' | 'manual';
  /** Opens this saved prescription in preview/edit straight away (Rx register). */
  initialRxId?: string;
  clinical?: { vitals?: Record<string, any>; assessment?: string; diagnosis?: string };
  onClinicalChange?: (patch: { vitals?: Record<string, any>; assessment?: string; diagnosis?: string }) => void;
}

interface PrescriptionTemplate {
  id: string;
  template_name: string;
  description: string | null;
  condition_keywords: string[] | null;
  medications: any;
  instructions: string | null;
  special_notes: string | null;
  follow_up_instructions: string | null;
  is_system_template: boolean;
  usage_count?: number;
  is_default_for_condition?: boolean;
  default_condition_name?: string | null;
}

export const QuickPrescriptionDialog: React.FC<QuickPrescriptionDialogProps> = ({
  open,
  onOpenChange,
  patientId,
  patientName,
  doctorId,
  sessionId,
  analysisContext,
  reportType = 'skin',
  diagnosisFromAnalysis,
  clinicId: clinicIdProp,
  appointmentId,
  initialTab,
  initialRxId,
  clinical,
  onClinicalChange,
}) => {
  const { toast } = useToast();
  const { clinic: activeClinic } = useClinic();
  const contextClinicId = clinicIdProp || activeClinic?.id;
  // Launchers (reports, calendar, scans) don't always mount clinicId. Resolve it
  // from the visit, else the clinic shared by this doctor and patient, so clinic
  // procedures/labs/templates load and the Rx saves with the right clinic.
  const [resolvedClinicId, setResolvedClinicId] = useState<string | undefined>(contextClinicId);
  useEffect(() => {
    if (contextClinicId) { setResolvedClinicId(contextClinicId); return; }
    setResolvedClinicId(undefined);
    if (!open) return;
    let cancelled = false;
    (async () => {
      const db = supabase as any;
      let found: string | undefined;
      if (appointmentId) {
        const { data } = await db.from('appointments').select('clinic_id').eq('id', appointmentId).eq('patient_id', patientId).eq('doctor_id', doctorId).maybeSingle();
        found = data?.clinic_id || undefined;
      }
      if (!found && doctorId) {
        const [dp, ca, bs] = await Promise.all([
          db.from('doctor_profiles').select('clinic_id').eq('user_id', doctorId),
          db.from('clinic_admins').select('clinic_id').eq('user_id', doctorId),
          db.from('branch_staff').select('clinic_id').eq('user_id', doctorId).eq('is_active', true),
        ]);
        const mine = Array.from(new Set([...(dp.data || []), ...(ca.data || []), ...(bs.data || [])]
          .map((r: any) => r.clinic_id).filter(Boolean))) as string[];
        if (mine.length === 1) found = mine[0];
        else if (mine.length > 1 && patientId) {
          const { data: rel } = await db.from('clinic_patient_relationships').select('clinic_id')
            .eq('patient_id', patientId).in('clinic_id', mine).limit(2);
          if (rel?.length === 1) found = rel[0].clinic_id;
        }
      }
      if (!cancelled) setResolvedClinicId(found);
    })();
    return () => { cancelled = true; };
  }, [open, contextClinicId, appointmentId, doctorId, patientId]);
  const clinicId = resolvedClinicId;
  const rxPrefs = useRxWorkspacePrefs(clinicId);
  const singlePage = rxPrefs.mode === 'single';
  const { settings: workflowSettings, isLoading: workflowLoading, error: workflowError } = useTrainingWorkflowSettings(clinicId);
  const [activeTab, setActiveTab] = useState<'saved' | 'template' | 'ai' | 'voice'>(initialTab && initialTab !== 'manual' ? initialTab : 'template');
  const [templates, setTemplates] = useState<PrescriptionTemplate[]>([]);
  const [templateSearch, setTemplateSearch] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [aiPrompt, setAiPrompt] = useState('');
  const [unavailableMedicines, setUnavailableMedicines] = useState<UnavailableMedicine[]>([]);
  const [isLoadingTemplates, setIsLoadingTemplates] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [prescriptionData, setPrescriptionData] = useState<PrescriptionData | null>(null);
  const [prescriptionHtml, setPrescriptionHtml] = useState<string>('');
  const [showPreview, setShowPreview] = useState(false);
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [autoPopulatedTemplateName, setAutoPopulatedTemplateName] = useState<string | null>(null);
  const [savedPrescriptions, setSavedPrescriptions] = useState<any[]>([]);
  const [isLoadingSaved, setIsLoadingSaved] = useState(false);
  const [savedFetched, setSavedFetched] = useState(false);
  const [busyRxId, setBusyRxId] = useState<string | null>(null);
  // Rx currently being edited (saved record) — save updates it in place
  const [editingRxId, setEditingRxId] = useState<string | null>(null);
  const savingRef = useRef(false);
  // When a prescription already exists for this visit the authoring tabs stay
  // hidden until the doctor explicitly asks to add another one.
  const [showAuthoring, setShowAuthoring] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [editorInitialViewMode, setEditorInitialViewMode] = useState<'edit' | 'preview'>('edit');

  const visitPrescriptions = sessionId
    ? savedPrescriptions.filter((rx) => rx.session_id === sessionId)
    : [];
  const visitComplete = visitPrescriptions.length > 0 && !showAuthoring;

  // Voice prescription hook
  const {
    state: voiceState,
    prescription: voicePrescriptionData,
    prescriptionHtml: voicePrescriptionHtml,
    isRecording,
    transcript,
    startRecording,
    stopRecording,
    cancelRecording,
    reset: resetVoice
  } = useVoicePrescription({
    doctorId,
    patientId,
    sessionId,
    analysisContext,
    onComplete: (data, html) => {
      setPrescriptionData(data);
      setPrescriptionHtml(html);
      setShowPreview(true);
    }
  });

  // Manual mode: open a blank, editable prescription straight away
  const startManual = () => {
    setEditingRxId(null);
    setShowAuthoring(true);
    setPrescriptionData(normalizePrescriptionData({
      medications: [], procedures: [], diagnosis: diagnosisFromAnalysis || '',
      instructions: '', followUp: '', notes: '',
    } as any));
    setPrescriptionHtml('');
    setEditorInitialViewMode('edit');
    setEditorKey((k) => k + 1);
    setShowPreview(true);
  };
  useEffect(() => {
    if (open && initialTab === 'manual') startManual();
  }, [open, initialTab]);
  const switchMode = async (mode: 'single' | 'steps') => {
    const err = await rxPrefs.save({ mode });
    if (err) toast({ title: 'Setting not changed', description: err.message, variant: 'destructive' });
  };

  // Fetch templates
  useEffect(() => {
    if (open) {
      fetchTemplates();
      fetchSavedPrescriptions();
    }
  }, [open, doctorId, patientId, sessionId, clinicId]);

  const fetchSavedPrescriptions = async () => {
    if (!clinicId) { setSavedPrescriptions([]); return; }
    setIsLoadingSaved(true);
    setSavedFetched(false);
    try {
      const { data, error } = await supabase
        .from('prescriptions')
        .select('id, prescription_number, created_at, source_type, medications, procedures, prescription_html, prescription_metadata, is_active, session_id')
        .eq('patient_id', patientId)
        .eq('clinic_id', clinicId)
        .eq('doctor_id', doctorId)
        .order('created_at', { ascending: false })
        .limit(10);
      if (error) throw error;
      const rows = data || [];
      setSavedPrescriptions(rows);
      if (initialRxId) {
        let target: any = rows.find((r: any) => r.id === initialRxId);
        if (!target) {
          const { data: one } = await supabase
            .from('prescriptions')
            .select('id, prescription_number, created_at, source_type, medications, procedures, prescription_html, prescription_metadata, is_active, session_id')
            .eq('id', initialRxId).eq('clinic_id', clinicId).maybeSingle();
          target = one;
        }
        if (target) { setActiveTab('saved'); handleViewSaved(target); return; }
      }
      // Respect explicit initialTab; otherwise auto-switch
      if (!initialTab) {
        if (sessionId && rows.some((r: any) => r.session_id === sessionId)) {
          setActiveTab('saved');
        } else if (rows.length > 0 && !diagnosisFromAnalysis) {
          setActiveTab('saved');
        }
      }
    } catch (e) {
      console.error('Failed to load saved prescriptions:', e);
    } finally {
      setSavedFetched(true);
      setIsLoadingSaved(false);
    }
  };

  const handleViewSaved = (rx: any) => {
    const meds = Array.isArray(rx.medications) ? rx.medications : [];
    const procs = Array.isArray(rx.procedures) ? rx.procedures : [];
    const meta = (rx.prescription_metadata || {}) as any;
    const html = rx.prescription_html || '';
    // Metadata first; fall back to the stored HTML for older records that were
    // saved before clinical fields were persisted in prescription_metadata.
    const diagnosis =
      meta.diagnosis || extractDiagnosisFromHtml(html) || meta.analysis_context || '';
    setPrescriptionData(normalizePrescriptionData({
      medications: meds,
      procedures: procs,
      diagnosis,
      instructions: meta.instructions || '',
      warnings: meta.warnings,
      followUp: meta.follow_up || meta.followUp || '',
      notes: meta.notes || '',
      customSections: meta.customSections || meta.custom_sections,
    }));
    setPrescriptionHtml(html);
    setEditingRxId(rx.id);
    setEditorInitialViewMode('preview');
    setEditorKey((k) => k + 1);
    setShowPreview(true);
  };


  const handleDownloadSaved = async (rx: any) => {
    setBusyRxId(rx.id);
    try {
      const { downloadPrescriptionPdf } = await import('@/lib/prescriptions/prescriptionPdf');
      await downloadPrescriptionPdf(rx.id, patientName);
      toast({ title: 'PDF downloaded', description: 'Prescription saved to your device' });
    } catch (e: any) {
      toast({ title: 'Download failed', description: e?.message || 'Could not generate PDF', variant: 'destructive' });
    } finally {
      setBusyRxId(null);
    }
  };

  const handleSendSaved = async (rxId: string) => {
    setBusyRxId(rxId);
    try {
      const { sendPrescriptionOnWhatsApp, shortWhatsAppReason } = await import('@/lib/prescriptions/prescriptionPdf');
      const res = await sendPrescriptionOnWhatsApp(rxId, patientName);
      if (res.whatsAppSent) {
        toast({ title: 'Sent on WhatsApp' });
      } else {
        toast({
          title: 'WhatsApp not sent',
          description: shortWhatsAppReason(res.whatsAppError),
          variant: 'destructive',
        });
      }
    } catch (e: any) {
      toast({ title: 'Failed', description: e?.message || 'Could not send prescription', variant: 'destructive' });
    } finally {
      setBusyRxId(null);
    }
  };


  // Auto-populate default template when diagnosis is detected
  useEffect(() => {
    if (open && clinicId && !workflowLoading && !workflowError && workflowSettings.auto_populate_rx_template_on_diagnosis && diagnosisFromAnalysis && templates.length > 0 && !showPreview && !isGenerating) {
      // Pre-fill the AI tab with diagnosis
      if (!aiPrompt) {
        setAiPrompt(diagnosisFromAnalysis);
      }

      const matchedTemplate = findDefaultTemplateForDiagnosis(diagnosisFromAnalysis);
      if (matchedTemplate) {
        // Auto-select the matched template
        handleTemplateSelect(matchedTemplate.id);
        setAutoPopulatedTemplateName(matchedTemplate.template_name);
        toast({
          title: 'Template Auto-Populated',
          description: `"${matchedTemplate.template_name}" matched for "${diagnosisFromAnalysis}"`,
        });
      }
    }
  }, [open, diagnosisFromAnalysis, templates.length, clinicId, workflowLoading, workflowError, workflowSettings.auto_populate_rx_template_on_diagnosis]);

  // Find default template for a diagnosis
  const findDefaultTemplateForDiagnosis = (diagnosis: string): PrescriptionTemplate | undefined => {
    return findMappedDiagnosisTemplate(templates, diagnosis);
  };

  const fetchTemplates = async () => {
    setIsLoadingTemplates(true);
    try {
      // Fetch doctor's templates
      const { data: doctorTemplates } = await supabase
        .from('prescription_templates')
        .select('*')
        .eq('doctor_id', doctorId)
        .eq('is_active', true)
        .order('is_default_for_condition', { ascending: false })
        .order('usage_count', { ascending: false });

      // Fetch clinic-wide templates (no doctor_id, scoped to this clinic)
      const { data: clinicTemplates } = clinicId
        ? await supabase
          .from('prescription_templates')
          .select('*')
          .eq('clinic_id', clinicId)
          .is('doctor_id', null)
          .eq('is_active', true)
          .order('is_default_for_condition', { ascending: false })
          .order('usage_count', { ascending: false })
        : { data: [] as any[] };

      // Fetch system templates
      const { data: systemTemplates } = await supabase
        .from('prescription_templates')
        .select('*')
        .eq('is_system_template', true)
        .eq('is_active', true);

      // Dedupe by id (doctor query could overlap with clinic query)
      const merged = new Map<string, PrescriptionTemplate>();
      [...(doctorTemplates || []), ...(clinicTemplates || []), ...(systemTemplates || [])].forEach(
        (t: any) => merged.set(t.id, t as PrescriptionTemplate)
      );

      setTemplates(Array.from(merged.values()));
    } catch (error) {
      console.error('Error fetching templates:', error);
    } finally {
      setIsLoadingTemplates(false);
    }
  };


  const handleTemplateSelect = async (templateId: string) => {
    setSelectedTemplateId(templateId);
    const template = templates.find(t => t.id === templateId);
    if (!template) return;

    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-prescription-from-template', {
        body: {
          templateId,
          patientId,
          doctorId,
          sessionId,
          analysisContext
        }
      });

      if (error) throw error;

      setPrescriptionData(data.prescriptionData);
      setPrescriptionHtml(data.prescriptionHtml);
      setTemplateId(templateId);
      setEditingRxId(null);
      setEditorInitialViewMode('edit');
      setEditorKey((k) => k + 1);
      setShowPreview(true);

      // Increment usage count
      await supabase
        .from('prescription_templates')
        .update({ usage_count: (template.usage_count || 0) + 1 })
        .eq('id', templateId);

    } catch (error) {
      console.error('Error generating from template:', error);
      const description = await readEdgeFunctionError(error, 'Failed to generate prescription from template');
      toast({
        title: 'Error',
        description,
        variant: 'destructive'
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAIGenerate = async (_legacyFallback = false) => {
    if (isGenerating) return;
    if (!aiPrompt.trim() || !clinicId) {
      toast({ title: 'Condition and clinic required', variant: 'destructive' });
      return;
    }
    setIsGenerating(true);
    try {
      // The authenticated service owns catalog loading and final eligibility checks.
      const { data, error } = await supabase.functions.invoke('suggest-prescription-from-condition', {
        body: {
          condition: aiPrompt,
          doctorId,
          patientId,
          sessionId: sessionId || undefined,
          analysisContext: analysisContext ? analysisContext.slice(0, 20000) : undefined,
          clinicId,
        }
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'AI suggestion failed');
      setUnavailableMedicines(data.unavailable_medications || []);
      setPrescriptionData(normalizePrescriptionData(data.prescription));
      setPrescriptionHtml(data.prescriptionHtml || '');
      setEditingRxId(null);
      setEditorInitialViewMode('edit');
      setEditorKey(k => k + 1);
      setShowPreview(true);
      toast({ title: 'Prescription suggested from clinic medicines', description: 'Review and edit before saving.' });
    } catch (error: any) {
      console.error('Error generating prescription:', error);
      const description = await readEdgeFunctionError(error, 'Please retry.');
      toast({ title: 'Failed to generate prescription', description, variant: 'destructive' });
    } finally { setIsGenerating(false); }
  };

  const handleVoiceStart = () => {
    startRecording();
  };

  const handleVoiceStop = async () => {
    await stopRecording();
  };

  const buildMetadata = (editedData: PrescriptionData) => ({
    source: 'quick_rx',
    report_type: reportType,
    analysis_context: analysisContext || null,
    diagnosis: (editedData as any).diagnosis || diagnosisFromAnalysis || null,
    instructions: (editedData as any).instructions || null,
    // Always persist as an array so editors never receive a bare string.
    warnings: normalizeWarnings((editedData as any).warnings),
    follow_up: (editedData as any).followUp || null,
    follow_up_date: (editedData as any).followUp || null,
    notes: (editedData as any).notes || null,
    lab_tests: editedData.lab_tests || [],
    products: editedData.products || [],
  });

  const runAfterSave = async (rxId: string, action: PrescriptionSaveAction, lang: string) => {
    if (action === 'print') {
      try {
        const { printPrescriptionDocument } = await import('@/lib/prescriptions/prescriptionTemplate');
        await printPrescriptionDocument(rxId, lang);
        toast({ title: 'Saved · Print opened' });
      } catch (e: any) {
        toast({ title: 'Saved · could not print', description: e?.message, variant: 'destructive' });
      }
    } else if (action === 'whatsapp') {
      try {
        const { sendPrescriptionOnWhatsApp, shortWhatsAppReason } = await import('@/lib/prescriptions/prescriptionPdf');
        const waResult = await sendPrescriptionOnWhatsApp(rxId, patientName, lang);
        if (waResult.whatsAppSent) toast({ title: 'Saved · Sent on WhatsApp' });
        else toast({ title: 'Saved · WhatsApp not sent', description: shortWhatsAppReason(waResult.whatsAppError) });
      } catch {
        toast({ title: 'Saved · WhatsApp not sent', description: 'Not delivered' });
      }
    } else if (action === 'end') {
      if (appointmentId) {
        const { error } = await supabase.from('appointments').update({ status: 'completed' } as any).eq('id', appointmentId).eq('clinic_id', clinicId).eq('patient_id', patientId);
        if (error) toast({ title: 'Saved · could not end consultation', description: error.message, variant: 'destructive' });
        else {
          toast({ title: 'Prescription saved · Consultation ended' });
          window.dispatchEvent(new CustomEvent('medikno:appointments-changed', { detail: { appointmentId } }));
        }
      }
    } else {
      toast({ title: 'Prescription saved' });
    }
  };

  const persistLastMedicationSettings = (medications: any[] | undefined) => {
    if (!clinicId) return;
    const medRows = buildLastMedicationSettingsRows(medications || [], clinicId);
    if (!medRows.length) return;

    void (async () => {
      try {
        const keys = medRows.map((r) => r.medicine_key);
        const { data: existingRows } = await supabase
          .from('clinic_medication_defaults' as any)
          .select('*')
          .eq('clinic_id', clinicId)
          .in('medicine_key', keys);

        const existingByKey = new Map<string, any>(
          ((existingRows as any[]) || []).map((r) => [r.medicine_key, r]),
        );

        const mergedRows = mergeWithExistingClinicDefaults(medRows, existingByKey);

        const { error: upsertErr } = await supabase
          .from('clinic_medication_defaults' as any)
          .upsert(mergedRows as any, { onConflict: 'clinic_id,medicine_key' });
        if (upsertErr) console.warn('medicine defaults mapping skipped', upsertErr);

        if (doctorId) {
          for (const r of medRows) {
            await supabase
              .from('doctor_favorite_medications' as any)
              .update({
                default_dosage: r.default_dosage,
                default_frequency: r.default_frequency,
                default_frequency_label: r.default_frequency_label ?? null,
                default_timing: r.default_timing,
                default_duration: r.default_duration,
                default_instructions: r.default_instructions,
              } as any)
              .eq('doctor_id', doctorId)
              .ilike('brand_name', r.medicine_name);
          }
        }

        window.dispatchEvent(new CustomEvent('medikno:medication-defaults-changed'));
      } catch (err) {
        console.warn('medicine defaults mapping skipped', err);
      }
    })();
  };

  const handleSaveAndSend = async (editedData: PrescriptionData, editedHtml: string, action: PrescriptionSaveAction = 'save', lang = 'en') => {
    // Idempotency guard: a second click (or a retry after a slow PDF step) must not
    // create a duplicate prescription + treatment_suggestion pair.
    if (savingRef.current) {
      toast({ title: 'Already saving', description: 'Please wait for the current save to finish.' });
      return;
    }
    if (!clinicId) { toast({ title: 'Select a clinic before saving', variant: 'destructive' }); return; }
    savingRef.current = true;

    try {
      // Editing an existing saved prescription — update it in place
      if (editingRxId) {
        const { data: updatedRows, error: updateError } = await supabase
          .from('prescriptions')
          .update({
            prescription_html: editedHtml,
            medications: editedData.medications as any,
            procedures: editedData.procedures as any,
            prescription_metadata: buildMetadata(editedData) as any,
            ...(appointmentId ? { appointment_id: appointmentId } : {}),
          } as any)
          .eq('id', editingRxId).eq('clinic_id', clinicId).eq('patient_id', patientId).eq('doctor_id', doctorId)
          .select('id');

        if (updateError) throw new Error(`prescriptions: ${updateError.message}`);
        if (!updatedRows || updatedRows.length === 0) {
          throw new Error('prescriptions: nothing was saved — you do not have permission to edit this prescription');
        }


        await runAfterSave(editingRxId, action, lang);
        persistLastMedicationSettings(editedData.medications as any[]);
        window.dispatchEvent(new CustomEvent('medikno:prescriptions-changed', { detail: { patientId } }));
        setShowPreview(false);
        setPrescriptionData(null);
        setEditingRxId(null);
        await fetchSavedPrescriptions();
        return;
      }

      if (!clinicId) throw new Error('Select a clinic before saving a prescription');
      const { data: link, error: linkError } = await supabase.from('clinic_patient_relationships')
        .select('id').eq('clinic_id', clinicId).eq('patient_id', patientId).is('deleted_at', null).maybeSingle();
      if (linkError || !link) throw new Error('Patient is not registered in this clinic');

      // Validate sessionId actually references a patient_scan_sessions row
      // (treatment_suggestions.session_id has a FK to patient_scan_sessions).
      // If the dialog was opened from an appointment/visit/treatment-plan context,
      // sessionId won't match — drop it to null to avoid FK violation.
      let safeSessionId: string | null = null;
      if (sessionId) {
        const { data: scanSession } = await supabase
          .from('patient_scan_sessions')
          .select('id')
          .eq('id', sessionId).eq('patient_id', patientId).eq('clinic_id', clinicId)
          .maybeSingle();
        safeSessionId = scanSession?.id ?? null;
      }

      // Create treatment suggestion
      const { data: treatment, error: treatmentError } = await supabase
        .from('treatment_suggestions')
        .insert({
          doctor_id: doctorId,
          patient_id: patientId,
          session_id: safeSessionId,
          ...(clinicId ? { clinic_id: clinicId } : {}),
          suggested_treatments: {
            medications: editedData.medications,
            procedures: editedData.procedures,
            diagnosis: editedData.diagnosis,
            instructions: editedData.instructions,
            warnings: editedData.warnings,
            followUp: editedData.followUp,
            notes: editedData.notes,
            source: 'quick_rx'
          },
          approval_status: 'approved',
          treatment_context: analysisContext || reportType || 'general'
        } as any)
        .select('id')
        .single();

      if (treatmentError) throw new Error(`treatment_suggestions: ${treatmentError.message}`);

      // Create prescription linked to treatment with structured medications
      const { data: prescription, error: prescriptionError } = await supabase
        .from('prescriptions')
        .insert({
          treatment_plan_id: treatment.id,
          doctor_id: doctorId,
          patient_id: patientId,
          appointment_id: appointmentId || null,
          session_id: safeSessionId,
          ...(clinicId ? { clinic_id: clinicId } : {}),
          prescription_html: editedHtml,

          medications: editedData.medications,
          procedures: editedData.procedures,
          template_id: templateId,
          source_type: 'manual',
          prescription_metadata: buildMetadata(editedData),
          is_active: true
        } as any)
        .select('id')
        .single();

      if (prescriptionError) throw new Error(`prescriptions: ${prescriptionError.message}`);

      // Remember the created row so any retry after this point updates instead of re-inserting.
      setEditingRxId(prescription.id);
      window.dispatchEvent(new CustomEvent('medikno:prescriptions-changed', { detail: { patientId } }));

      // Save doctor-entered medication defaults (Dosage, Frequency, When, Duration, Where, Instructions)
      // so the next time the medication is selected, its last-prescribed settings prefill.
      persistLastMedicationSettings(editedData.medications as any[]);

      // Auto-record prescription follow-up date into patient_followups & Follow-Up Calendar
      if (clinicId && patientId && editedData.followUp) {
        const dueDate = editedData.followUp.trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
          void supabase
            .from('patient_followups')
            .insert({
              clinic_id: clinicId,
              patient_id: patientId,
              appointment_id: appointmentId || null,
              assigned_to: doctorId || null,
              due_date: dueDate,
              note: `Prescription follow-up: ${editedData.diagnosis || 'Consultation follow-up'}${editedData.instructions ? ` — ${editedData.instructions}` : ''}`,
              source: 'prescription',
              source_ref: prescription.id,
              status: 'pending',
              created_by: doctorId || null,
            })
            .then(({ error: fuError }) => {
              if (fuError) console.warn('Could not auto-create patient_followup:', fuError);
            });
        }
      }

      await runAfterSave(prescription.id, action, lang);

      onOpenChange(false);
      resetState();

    } catch (error: any) {
      console.error('Error saving prescription:', error);
      toast({
        title: 'Failed to save prescription',
        description: error?.message || error?.error_description || 'Unknown error',
        variant: 'destructive'
      });
    } finally {
      savingRef.current = false;
    }
  };

  const resetState = () => {
    setUnavailableMedicines([]);
    setActiveTab('template');
    setSelectedTemplateId('');
    setAiPrompt('');
    setPrescriptionData(null);
    setPrescriptionHtml('');
    setShowPreview(false);
    setTemplateId(null);
    setAutoPopulatedTemplateName(null);
    setEditingRxId(null);
    setShowAuthoring(false);
    resetVoice();
  };

  const handleClose = () => {
    resetState();
    onOpenChange(false);
  };

  const aiFallbackDialog = <UnavailableMedicinesDialog medicines={unavailableMedicines} clinicId={clinicId}
    doctorId={doctorId} onClose={() => setUnavailableMedicines([])} />;

  if (showPreview && prescriptionData) {
    return (
      <>
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="w-screen max-w-none h-[100dvh] max-h-[100dvh] sm:rounded-none p-0 gap-0 overflow-hidden flex flex-col z-popup" overlayClassName="z-popup">
          <DialogHeader className="px-6 py-4 border-b">
            <DialogTitle className="flex items-center gap-2">
              <Pill className="h-5 w-5 text-primary" />
              Preview & Edit Prescription - {patientName}
              {!rxPrefs.locked && (
                <Button size="sm" variant="outline" className="ml-auto mr-8" onClick={() => void switchMode(singlePage ? 'steps' : 'single')}>
                  {singlePage ? <ListOrdered className="h-4 w-4 mr-1" /> : <LayoutPanelLeft className="h-4 w-4 mr-1" />}
                  {singlePage ? 'Step by step' : 'Single page'}
                </Button>
              )}
            </DialogTitle>
          </DialogHeader>
          <div className={singlePage ? 'flex-1 min-h-0 flex' : 'flex-1 min-h-0 flex'}>
            {singlePage && (
              <aside className="hidden md:flex w-80 shrink-0 flex-col gap-4 border-r border-border overflow-y-auto p-4 bg-muted/30" aria-label="Templates, AI and past prescriptions">
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1"><FileText className="h-3.5 w-3.5" />Templates</h3>
                  <Input className="h-9" placeholder="Search templates" value={templateSearch} onChange={(e) => setTemplateSearch(e.target.value)} />
                  <div className="space-y-1 max-h-60 overflow-y-auto">
                    {templates.filter((t) => !templateSearch.trim() || (t.template_name || '').toLowerCase().includes(templateSearch.trim().toLowerCase())).slice(0, 30).map((t) => (
                      <Button key={t.id} size="sm" variant={selectedTemplateId === t.id ? 'secondary' : 'ghost'} className="w-full justify-start font-normal" disabled={isGenerating} onClick={() => handleTemplateSelect(t.id)}>
                        <span className="truncate">{t.template_name}</span>
                      </Button>
                    ))}
                    {!templates.length && <p className="text-xs text-muted-foreground">No templates yet.</p>}
                  </div>
                </section>
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1"><Sparkles className="h-3.5 w-3.5" />AI Generate</h3>
                  <Input className="h-9" placeholder="Describe the condition" value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void handleAIGenerate(false)} />
                  <Button size="sm" className="w-full" disabled={isGenerating || !aiPrompt.trim()} onClick={() => void handleAIGenerate(false)}>
                    {isGenerating ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Sparkles className="h-4 w-4 mr-1" />}Generate with AI
                  </Button>
                </section>
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1"><History className="h-3.5 w-3.5" />Past prescriptions</h3>
                  {savedPrescriptions.length === 0 ? <p className="text-xs text-muted-foreground">None for this patient.</p> : savedPrescriptions.map((rx) => (
                    <div key={rx.id} className="rounded-md border border-border bg-background p-2 text-xs flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium truncate">{rx.prescription_number || 'Prescription'}</div>
                        <div className="text-muted-foreground">{rx.created_at ? new Date(rx.created_at).toLocaleDateString('en-IN') : ''} · {Array.isArray(rx.medications) ? rx.medications.length : 0} medicines</div>
                      </div>
                      <Button size="sm" variant="ghost" onClick={() => handleViewSaved(rx)}><Eye className="h-4 w-4" /></Button>
                    </div>
                  ))}
                </section>
              </aside>
            )}
            <div className="flex-1 min-h-0 overflow-y-auto px-6 pt-4">
              <PrescriptionPreviewEditor
                rxInstanceKey={editorKey}
                initialViewMode={editorInitialViewMode}
                clinical={clinical}
                onClinicalChange={onClinicalChange}
                prescriptionData={prescriptionData}
                prescriptionHtml={prescriptionHtml}
                patientName={patientName}
                patientId={patientId}
                doctorId={doctorId}
                clinicId={clinicId}
                sessionId={sessionId}
                onSave={handleSaveAndSend}
                canEndConsultation={!!appointmentId}
                appointmentId={appointmentId}
                editingRxId={editingRxId}
                onTemplateSaved={fetchTemplates}
                diagnosisTemplates={templates}
                onCancel={() => {
                  setShowPreview(false);
                  setPrescriptionData(null);
                  setEditingRxId(null);
                }}
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>
      {aiFallbackDialog}
      </>
    );
  }

  // Prescription step already completed for this visit — show the generated
  // prescription(s) instead of the authoring tabs.
  if (visitComplete) {
    return (
      <>
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col z-popup" overlayClassName="z-popup">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 flex-wrap">
              <CheckCircle2 className="h-5 w-5 text-primary" />
              <span>Prescription completed — {patientName}</span>
              <Badge variant="outline" className="ml-auto bg-primary/10 text-primary border-primary/20 font-normal">
                {visitPrescriptions.length} generated
              </Badge>
            </DialogTitle>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto space-y-3">
            {visitPrescriptions.map((rx) => {
              const meds = Array.isArray(rx.medications) ? rx.medications : [];
              const procs = Array.isArray(rx.procedures) ? rx.procedures : [];
              const meta = (rx.prescription_metadata || {}) as any;
              const diagnosis = meta.diagnosis || extractDiagnosisFromHtml(rx.prescription_html) || '';
              return (
                <div key={rx.id} className="border border-primary/30 bg-primary/5 rounded-lg p-3 space-y-3">
                  <div className="flex items-start gap-3 flex-wrap">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm">{rx.prescription_number || 'Prescription'}</span>
                        <Badge variant="outline" className="text-xs capitalize">{rx.source_type || 'manual'}</Badge>
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {new Date(rx.created_at).toLocaleString()} · {meds.length} med{meds.length === 1 ? '' : 's'}
                        {procs.length ? ` · ${procs.length} proc${procs.length === 1 ? '' : 's'}` : ''}
                      </div>
                      {diagnosis && (
                        <div className="text-xs mt-1">
                          <span className="text-muted-foreground">Diagnosis: </span>
                          <span className="text-primary font-medium">{diagnosis}</span>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="outline" onClick={() => handleViewSaved(rx)}>
                        <Eye className="h-4 w-4 mr-1" /> View / Edit
                      </Button>
                      <Button size="sm" variant="ghost" disabled={busyRxId === rx.id} onClick={() => handleDownloadSaved(rx)} title="Download PDF">
                        {busyRxId === rx.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                      </Button>
                      <Button size="sm" variant="ghost" disabled={busyRxId === rx.id} onClick={() => handleSendSaved(rx.id)} title="Send on WhatsApp">
                        <MessageCircle className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {rx.prescription_html && (
                    <div className="bg-background border border-border rounded-md p-3 max-h-[320px] overflow-auto">
                      <div
                        className="prescription-preview text-xs"
                        dangerouslySetInnerHTML={{ __html: rx.prescription_html }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 pt-3 border-t border-border">
            <Button variant="outline" size="sm" onClick={() => { setShowAuthoring(true); setActiveTab('template'); }}>
              <Plus className="h-4 w-4 mr-1" /> Add another prescription
            </Button>
            <Button size="sm" onClick={handleClose}>Done</Button>
          </div>
        </DialogContent>
      </Dialog>
      {aiFallbackDialog}
      </>
    );
  }

  return (
    <>
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl z-popup" overlayClassName="z-popup">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 flex-wrap">
            <Pill className="h-5 w-5 text-primary" />
            <span>Quick Rx for {patientName}</span>
            {!rxPrefs.locked && (
              <Button size="sm" variant="ghost" className="h-7" onClick={() => void switchMode('single')} title="Show everything on one screen">
                <LayoutPanelLeft className="h-4 w-4 mr-1" />Single page
              </Button>
            )}
            {diagnosisFromAnalysis && (
              <Badge variant="outline" className="ml-auto bg-primary/10 text-primary border-primary/20 gap-1 font-normal">
                <Sparkles className="h-3 w-3" />
                From AI Scan · {reportType === 'facial' ? 'Facial Scan' : reportType === 'hair' ? 'Hair Scan' : 'Skin Scan'}
              </Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={(v) => { if (v === 'manual') { startManual(); return; } setActiveTab(v as any); }}>
          <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
            <TabsTrigger value="saved" className="flex items-center gap-2">
              <History className="h-4 w-4" />
              Saved {savedPrescriptions.length > 0 && <Badge variant="secondary" className="ml-1 h-5 px-1.5">{savedPrescriptions.length}</Badge>}
            </TabsTrigger>
            <TabsTrigger value="template" className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Template
            </TabsTrigger>
            <TabsTrigger value="ai" className="flex items-center gap-2">
              <Sparkles className="h-4 w-4" />
              AI Generate
            </TabsTrigger>
            <TabsTrigger value="voice" className="flex items-center gap-2">
              <Mic className="h-4 w-4" />
              Voice
            </TabsTrigger>
            <TabsTrigger value="manual" className="flex items-center gap-2">
              <PencilLine className="h-4 w-4" />
              Manual
            </TabsTrigger>
          </TabsList>

          <TabsContent value="saved" className="space-y-3 mt-4">
            {isLoadingSaved ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : savedPrescriptions.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                No saved prescriptions yet for this patient.
              </div>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto">
                {savedPrescriptions.map((rx) => {
                  const medCount = Array.isArray(rx.medications) ? rx.medications.length : 0;
                  const procCount = Array.isArray(rx.procedures) ? rx.procedures.length : 0;
                  const isThisSession = sessionId && rx.session_id === sessionId;
                  return (
                    <div key={rx.id} className={`border rounded-lg p-3 flex items-center gap-3 ${isThisSession ? 'border-primary/40 bg-primary/5' : 'border-border'}`}>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-sm">{rx.prescription_number || 'Prescription'}</span>
                          {isThisSession && <Badge variant="default" className="text-xs">This visit</Badge>}
                          <Badge variant="outline" className="text-xs capitalize">{rx.source_type || 'manual'}</Badge>
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {new Date(rx.created_at).toLocaleString()} · {medCount} med{medCount === 1 ? '' : 's'}{procCount ? ` · ${procCount} proc${procCount === 1 ? '' : 's'}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button size="sm" variant="ghost" onClick={() => handleViewSaved(rx)} title="View / Edit">
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button size="sm" variant="ghost" disabled={busyRxId === rx.id} onClick={() => handleDownloadSaved(rx)} title="Download PDF">
                          {busyRxId === rx.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                        </Button>
                        <Button size="sm" variant="ghost" disabled={busyRxId === rx.id} onClick={() => handleSendSaved(rx.id)} title="Send on WhatsApp">
                          <MessageCircle className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <p className="text-xs text-muted-foreground text-center">
              Switch to Template, AI, or Voice tab to create a new prescription.
            </p>
          </TabsContent>

          <TabsContent value="template" className="space-y-4 mt-4">
            <DiagnosisPicker mappedNames={templates.flatMap(t => [t.default_condition_name || '', ...(t.condition_keywords || [])]).filter(Boolean)} onSelect={(diagnosis, code) => {
              setAiPrompt(diagnosis);
              onClinicalChange?.({ diagnosis });
              setTemplateSearch(diagnosis);
              const mapped = findMappedDiagnosisTemplate(templates, diagnosis, code);
              if (mapped && clinicId && !workflowLoading && !workflowError && workflowSettings.auto_populate_rx_template_on_diagnosis) {
                void handleTemplateSelect(mapped.id);
              } else {
                setPrescriptionData(normalizePrescriptionData({ medications: [], procedures: [], diagnosis, instructions: '', followUp: '', notes: '' } as any));
                setPrescriptionHtml('');
                setShowPreview(true);
              }
            }} />
            {/* Diagnosis detected banner */}
            {diagnosisFromAnalysis && (
              <div className="flex items-center gap-3 p-3 bg-primary/10 border border-primary/20 rounded-lg">
                <Star className="h-5 w-5 text-amber-500 fill-amber-500 flex-shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-medium">Diagnosis Detected: <span className="text-primary">{diagnosisFromAnalysis}</span></p>
                  <p className="text-xs text-muted-foreground">
                    {autoPopulatedTemplateName
                      ? `Auto-populated template: "${autoPopulatedTemplateName}"`
                      : 'No default template found for this condition. Select or create one in Settings.'
                    }
                  </p>
                </div>
                <Button
                  type="button" size="sm" variant="outline"
                  onClick={() => {
                    setActiveTab('ai');
                    setAiPrompt(diagnosisFromAnalysis);
                    toast({ title: 'Diagnosis copied', description: 'Pasted into AI Generate field' });
                  }}
                >
                  <Copy className="h-3.5 w-3.5 mr-1" /> Copy to AI
                </Button>
              </div>
            )}

            <div className="space-y-2">
              <Label>Select Prescription Template</Label>
              <Input aria-label="Search prescription templates" placeholder="Template, diagnosis name or ICD code" value={templateSearch} onChange={e => setTemplateSearch(e.target.value)} />
              {isLoadingTemplates ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <Select value={selectedTemplateId} onValueChange={handleTemplateSelect}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a template..." />
                  </SelectTrigger>
                  <SelectContent>
                    {templates.length === 0 ? (
                      <div className="p-4 text-center text-muted-foreground">
                        No templates available. Create one in Settings.
                      </div>
                    ) : (
                      templates.filter(t => [t.template_name, t.default_condition_name || '', ...(t.condition_keywords || [])].some(v => v.toLowerCase().includes(templateSearch.toLowerCase()))).map((template) => (
                        <SelectItem key={template.id} value={template.id}>
                          <div className="flex items-center gap-2">
                            {template.is_default_for_condition && (
                              <Star className="h-3 w-3 text-amber-500 fill-amber-500" />
                            )}
                            <span>{template.template_name}</span>
                            {template.is_system_template && (
                              <Badge variant="secondary" className="text-xs">System</Badge>
                            )}
                            {template.default_condition_name && (
                              <Badge variant="outline" className="text-xs capitalize">
                                {template.default_condition_name}
                              </Badge>
                            )}
                          </div>
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              )}
            </div>

            {templates.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {templates.slice(0, 4).map((template) => (
                  <Button
                    key={template.id}
                    variant={template.is_default_for_condition ? 'default' : 'outline'}
                    className={`h-auto py-3 px-4 flex flex-col items-start ${template.is_default_for_condition ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/20' : ''
                      }`}
                    onClick={() => handleTemplateSelect(template.id)}
                    disabled={isGenerating}
                  >
                    <div className="flex items-center gap-2 w-full">
                      {template.is_default_for_condition && (
                        <Star className="h-3 w-3 text-amber-500 fill-amber-500 flex-shrink-0" />
                      )}
                      <span className="font-medium text-sm">{template.template_name}</span>
                    </div>
                    {template.default_condition_name ? (
                      <span className="text-xs text-amber-600 dark:text-amber-400 truncate w-full capitalize">
                        Default for: {template.default_condition_name}
                      </span>
                    ) : Array.isArray(template.condition_keywords) && template.condition_keywords.length > 0 && (
                      <span className="text-xs text-muted-foreground truncate w-full">
                        {template.condition_keywords.slice(0, 3).join(', ')}
                      </span>
                    )}

                  </Button>
                ))}
              </div>
            )}

            {isGenerating && (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-6 w-6 animate-spin mr-2" />
                <span>Generating prescription...</span>
              </div>
            )}
          </TabsContent>

          <TabsContent value="ai" className="space-y-4 mt-4">
            {diagnosisFromAnalysis && (
              <div className="flex items-center gap-3 p-3 bg-primary/10 border border-primary/20 rounded-lg">
                <Sparkles className="h-5 w-5 text-primary flex-shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-medium">
                    Diagnosis Detected: <span className="text-primary">{diagnosisFromAnalysis}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Prefilled from {reportType === 'facial' ? 'Facial Scan' : reportType === 'hair' ? 'Hair Scan' : 'Skin Scan'}. Edit before generating.
                  </p>
                </div>
                <Button
                  type="button" size="sm" variant="outline"
                  onClick={() => {
                    setAiPrompt(diagnosisFromAnalysis);
                    toast({ title: 'Diagnosis copied', description: 'Pasted into field below' });
                  }}
                >
                  <Copy className="h-3.5 w-3.5 mr-1" /> Copy to field
                </Button>
              </div>
            )}
            <div className="space-y-2">
              <Label>Describe the condition</Label>
              <Input
                placeholder="e.g., Acne grade 2 with comedones and pustules..."
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void handleAIGenerate(false)}
              />
              <p className="text-xs text-muted-foreground">
                Type a diagnosis or describe the condition — AI will suggest a regimen from clinic masters
              </p>
            </div>

            <Button
              onClick={() => void handleAIGenerate(false)}
              disabled={isGenerating || !aiPrompt.trim()}
              className="w-full"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" />
                  Generate Prescription
                </>
              )}
            </Button>
          </TabsContent>

          <TabsContent value="voice" className="space-y-4 mt-4">
            <div className="text-center space-y-4">
              <p className="text-sm text-muted-foreground">
                Speak your prescription naturally. AI will transcribe and structure it.
              </p>

              {transcript && (
                <div className="p-4 bg-muted rounded-lg text-left">
                  <Label className="text-xs text-muted-foreground">Transcript</Label>
                  <p className="text-sm mt-1">{transcript}</p>
                </div>
              )}

              <Button
                size="lg"
                variant={isRecording ? 'destructive' : 'default'}
                className="w-32 h-32 rounded-full"
                onClick={isRecording ? handleVoiceStop : handleVoiceStart}
                disabled={voiceState === 'transcribing' || voiceState === 'generating'}
              >
                {voiceState === 'transcribing' || voiceState === 'generating' ? (
                  <Loader2 className="h-8 w-8 animate-spin" />
                ) : isRecording ? (
                  <div className="flex flex-col items-center">
                    <Mic className="h-8 w-8 animate-pulse" />
                    <span className="text-xs mt-1">Stop</span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center">
                    <Mic className="h-8 w-8" />
                    <span className="text-xs mt-1">Start</span>
                  </div>
                )}
              </Button>

              {isRecording && (
                <Button variant="outline" onClick={cancelRecording}>
                  Cancel
                </Button>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
    {aiFallbackDialog}
    </>
  );
};
