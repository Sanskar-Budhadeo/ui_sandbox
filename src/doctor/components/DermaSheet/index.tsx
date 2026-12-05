import React, { useState, useEffect, useRef, useCallback } from 'react';
import { PatientDocumentsPanel } from './PatientDocumentsPanel';
import { CaseSheetEditor, CaseSheetEditorRef } from './CaseSheetEditor';
import { ContextualMediKnoAI } from './ContextualMediKnoAI';
import { DermaSheetHeaderActions } from './DermaSheetHeaderActions';
import { KeyboardShortcutsPanel } from './KeyboardShortcutsPanel';
import { ConsultationScribeOverlay } from './ConsultationScribeOverlay';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { FolderOpen, Bot, Pin, PinOff, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { differenceInYears } from 'date-fns';
import { toast } from 'sonner';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { useMobileDetection } from '@/hooks/useMobileDetection';
import { usePanelLock } from '@/doctor/hooks/usePanelLock';

interface DermaSheetProps {
  patientId: string;
  doctorId: string;
  tokenId?: string;
  sessionId?: string;
  clinicId?: string;
  caseSheetId?: string;
  procedureSessionId?: string;
  appointmentId?: string;
  onClose?: () => void;
  onHeaderActionsReady?: (actions: React.ReactNode) => void;
}

export interface CaseSheetData {
  id?: string;
  case_sheet_number?: string;
  visit_date?: string;
  visit_type: string;
  chief_complaint: string;
  history_of_present_illness: string;
  past_medical_history: string;
  family_history: string;
  social_history: string;
  review_of_systems: Record<string, any>;
  vital_signs: Record<string, any>;
  general_examination: string;
  skin_examination: string;
  dermatological_findings: Record<string, any>;
  primary_diagnosis: string;
  differential_diagnoses: string[];
  icd_codes: string[];
  severity_assessment: string;
  scoring_instruments: Record<string, any>;
  treatment_plan: string;
  procedures_planned: any[];
  medications_prescribed: any[];
  investigations_ordered: any[];
  patient_education: string;
  follow_up_date: string | null;
  follow_up_instructions: string;
  ai_report_summary: Record<string, any>;
  ai_diagnosis_summary: string;
  ai_recommendations: string[];
  status: string;
  doctor_id?: string;
  signed_by?: string | null;
  signed_at?: string | null;

  scribe_transcript?: string;
  counselling_content?: any;
  bca_report?: any;
}

export interface PatientInfo {
  id: string;
  full_name: string;
  email?: string;
  phone?: string;
  gender?: string;
  birth_date?: string;
  allergies?: string[];
  medical_conditions?: string[];
  avatar_url?: string;
}

const COLLAPSE_DELAY = 200;
const EXPANDED_LEFT = 340;
const EXPANDED_RIGHT = 320;
const COLLAPSED_WIDTH = 48;

export const DermaSheet: React.FC<DermaSheetProps> = ({
  patientId,
  doctorId,
  tokenId,
  sessionId,
  clinicId,
  caseSheetId,
  procedureSessionId,
  appointmentId,
  onClose,
  onHeaderActionsReady
}) => {
  const { isMobile } = useMobileDetection();
  const [leftExpanded, setLeftExpanded] = useState(false);
  const [rightExpanded, setRightExpanded] = useState(false);
  const [leftPinned, setLeftPinned] = useState(false);
  const [rightPinned, setRightPinned] = useState(false);
  const [previousPanelState, setPreviousPanelState] = useState<{ left: boolean; right: boolean } | null>(null);
  const [patientInfo, setPatientInfo] = useState<PatientInfo | null>(null);
  const [caseSheetData, setCaseSheetData] = useState<CaseSheetData | null>(null);
  const [loading, setLoading] = useState(true);
  const [procedureInfo, setProcedureInfo] = useState<{ id: string; name: string; category: string } | null>(null);
  const [billingActive, setBillingActive] = useState(false);

  // Mobile overlay states
  const [mobileLeftOpen, setMobileLeftOpen] = useState(false);
  const [mobileRightOpen, setMobileRightOpen] = useState(false);
  
  // State for header actions
  const [showQuickRx, setShowQuickRx] = useState(false);
  const [showLabOrder, setShowLabOrder] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [showShortcutsPanel, setShowShortcutsPanel] = useState(false);
  const [showConsultationScribe, setShowConsultationScribe] = useState(false);
  const [createdByDoctorName, setCreatedByDoctorName] = useState<string | null>(null);
  
  const caseSheetEditorRef = useRef<CaseSheetEditorRef>(null);
  const leftLeaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rightLeaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { locked: panelsLocked } = usePanelLock();

  // Hover handlers with delay (suppressed when panels are locked)
  const handleLeftEnter = () => {
    if (billingActive || isMobile || panelsLocked) return;
    if (leftLeaveTimer.current) { clearTimeout(leftLeaveTimer.current); leftLeaveTimer.current = null; }
    setLeftExpanded(true);
  };
  const handleLeftLeave = () => {
    if (leftPinned || isMobile || panelsLocked) return;
    leftLeaveTimer.current = setTimeout(() => setLeftExpanded(false), COLLAPSE_DELAY);
  };
  const handleRightEnter = () => {
    if (billingActive || isMobile || panelsLocked) return;
    if (rightLeaveTimer.current) { clearTimeout(rightLeaveTimer.current); rightLeaveTimer.current = null; }
    setRightExpanded(true);
  };
  const handleRightLeave = () => {
    if (rightPinned || isMobile || panelsLocked) return;
    rightLeaveTimer.current = setTimeout(() => setRightExpanded(false), COLLAPSE_DELAY);
  };

  // Keyboard shortcuts handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isTyping = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA';
      
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === 's') {
        e.preventDefault();
        caseSheetEditorRef.current?.save();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        if (caseSheetData?.status !== 'signed') {
          caseSheetEditorRef.current?.sign();
        } else {
          toast.info('Case sheet is already signed');
        }
        return;
      }
      if (isTyping && !(e.ctrlKey || e.metaKey)) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'r') { e.preventDefault(); setShowQuickRx(true); return; }
      if ((e.ctrlKey || e.metaKey) && e.key === 'l') { e.preventDefault(); setShowLabOrder(true); return; }
      if ((e.ctrlKey || e.metaKey) && e.key === 'm') { e.preventDefault(); setShowConsultationScribe(true); return; }
      if (e.key === '?' && !isTyping) { e.preventDefault(); setShowShortcutsPanel(prev => !prev); return; }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [caseSheetData?.status]);

  const patientAge = patientInfo?.birth_date 
    ? differenceInYears(new Date(), new Date(patientInfo.birth_date))
    : null;

  useEffect(() => { loadData(); }, [patientId, caseSheetId]);

  const loadData = async () => {
    try {
      setLoading(true);
      const { data: patient } = await supabase
        .from('profiles')
        .select('id, full_name, email, phone, gender, birth_date, allergies, medical_conditions, avatar_url')
        .eq('id', patientId)
        .single();
      if (patient) setPatientInfo(patient as PatientInfo);

      if (caseSheetId) {
        const { data: caseSheet, error: sheetError } = await supabase
          .from('derma_case_sheets')
          .select('*')
          .eq('id', caseSheetId)
          .maybeSingle();
        if (caseSheet) {
          const defaultCaseSheet: CaseSheetData = {
            visit_type: 'new_consultation',
            chief_complaint: '',
            history_of_present_illness: '',
            past_medical_history: '',
            family_history: '',
            social_history: '',
            review_of_systems: {},
            vital_signs: {},
            general_examination: '',
            skin_examination: '',
            dermatological_findings: {},
            primary_diagnosis: '',
            differential_diagnoses: [],
            icd_codes: [],
            severity_assessment: '',
            scoring_instruments: {},
            treatment_plan: '',
            procedures_planned: [],
            medications_prescribed: [],
            investigations_ordered: [],
            patient_education: '',
            follow_up_date: null,
            follow_up_instructions: '',
            ai_report_summary: {},
            ai_diagnosis_summary: '',
            ai_recommendations: [],
            status: 'in_progress',
          };
          const merged: CaseSheetData = {
            ...defaultCaseSheet,
            ...(caseSheet as any),
          };
          if (!Array.isArray(merged.differential_diagnoses)) merged.differential_diagnoses = [];
          if (!Array.isArray(merged.icd_codes)) merged.icd_codes = [];
          if (!Array.isArray(merged.procedures_planned)) merged.procedures_planned = [];
          if (!Array.isArray(merged.medications_prescribed)) merged.medications_prescribed = [];
          if (!Array.isArray(merged.investigations_ordered)) merged.investigations_ordered = [];
          if (!Array.isArray(merged.ai_recommendations)) merged.ai_recommendations = [];
          if (!merged.review_of_systems || typeof merged.review_of_systems !== 'object') merged.review_of_systems = {};
          if (!merged.vital_signs || typeof merged.vital_signs !== 'object') merged.vital_signs = {};
          if (!merged.dermatological_findings || typeof merged.dermatological_findings !== 'object') merged.dermatological_findings = {};
          if (!merged.scoring_instruments || typeof merged.scoring_instruments !== 'object') merged.scoring_instruments = {};
          if (!merged.ai_report_summary || typeof merged.ai_report_summary !== 'object') merged.ai_report_summary = {};
          setCaseSheetData(merged);
          const sheetDoctorId = (caseSheet as any).doctor_id;
          if (sheetDoctorId) {
            const { data: doctorProfile } = await supabase
              .from('profiles')
              .select('full_name')
              .eq('id', sheetDoctorId)
              .maybeSingle();
            if (doctorProfile?.full_name) setCreatedByDoctorName(doctorProfile.full_name);
          }
        } else if (sheetError) {
          console.error('Error fetching derma case sheet:', sheetError);
        }
      } else {
        const newCaseSheet: Partial<CaseSheetData> = {
          visit_type: 'new_consultation', chief_complaint: '', history_of_present_illness: '',
          past_medical_history: '', family_history: '', social_history: '',
          review_of_systems: {}, vital_signs: {}, general_examination: '', skin_examination: '',
          dermatological_findings: {}, primary_diagnosis: '', differential_diagnoses: [], icd_codes: [],
          severity_assessment: '', scoring_instruments: {}, procedures_planned: [],
          medications_prescribed: [], investigations_ordered: [], patient_education: '',
          follow_up_date: null, follow_up_instructions: '', ai_report_summary: {},
          ai_diagnosis_summary: '', ai_recommendations: [], status: 'in_progress'
        };
        setCaseSheetData(newCaseSheet as CaseSheetData);
      }

      if (procedureSessionId) {
        const { data: procSession } = await supabase
          .from('procedure_sessions')
          .select('id, procedure_id, clinic_procedures(id, procedure_name, procedure_category)')
          .eq('id', procedureSessionId)
          .single();
        if (procSession && (procSession as any).clinic_procedures) {
          const cp = (procSession as any).clinic_procedures;
          setProcedureInfo({ id: cp.id, name: cp.procedure_name, category: cp.procedure_category });
        }
      }
    } catch (error) {
      console.error('Error loading DermaSheet data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCaseSheetUpdate = (updates: Partial<CaseSheetData>) => {
    if (caseSheetData) setCaseSheetData({ ...caseSheetData, ...updates });
  };

  const handleAISuggestion = (suggestion: { field: string; value: string }) => {
    if (caseSheetData) setCaseSheetData({ ...caseSheetData, [suggestion.field]: suggestion.value });
  };

  const handleImportCaseSheet = (data: any) => {
    setCaseSheetData(prev => ({
      ...prev!,
      past_medical_history: data.past_medical_history || prev?.past_medical_history || '',
      family_history: data.family_history || prev?.family_history || '',
      social_history: data.social_history || prev?.social_history || '',
      review_of_systems: data.review_of_systems || prev?.review_of_systems || {},
    }));
  };

  const handleConsultationScribeApply = useCallback(async (fields: Partial<CaseSheetData>, transcript: string) => {
    const prev: any = caseSheetData;
    const merged: any = { ...fields };
    let clashing: string[] = [];
    if (prev) {
      clashing = Object.keys(fields).filter((k) => {
        const old = prev[k]; const neu = (fields as any)[k];
        return typeof old === 'string' && old.trim() && typeof neu === 'string' && old.trim() !== neu.trim();
      });
      if (clashing.length && window.confirm(
        `Existing scribe data detected in ${clashing.length} field(s).\n\nOK = Append the new notes below the previous notes\nCancel = Overwrite the previous notes`
      )) clashing.forEach((k) => { merged[k] = `${prev[k]}\n${(fields as any)[k]}`; });
    }
    const oldTx = prev?.scribe_transcript;
    setCaseSheetData(p => p ? { ...p, ...merged, scribe_transcript: clashing.length && oldTx ? `${oldTx}\n\n${transcript}` : transcript } : p);
    // Persist on next tick so the editor sees the merged state before saving
    await new Promise<void>((resolve) => {
      setTimeout(async () => {
        try { await caseSheetEditorRef.current?.save(); } catch (e) { console.error(e); }
        resolve();
      }, 80);
    });
  }, [caseSheetData]);

  const handlePrescriptionDetected = useCallback((prescription: any) => {
    if (!prescription?.detected) return;
    if (prescription.template_name) {
      toast.info(`Prescription template "${prescription.template_name}" detected. Opening Quick Rx...`);
    } else {
      toast.info('Prescription detected. Opening Quick Rx...');
    }
    if (prescription.diagnosis) {
      setCaseSheetData(prev => prev ? { ...prev, primary_diagnosis: prescription.diagnosis } : prev);
    }
    setShowQuickRx(true);
  }, []);

  const handleActiveTabChange = (tab: string) => {
    if (tab === 'billing') {
      setPreviousPanelState({ left: leftExpanded, right: rightExpanded });
      setLeftExpanded(false);
      setRightExpanded(false);
      setLeftPinned(false);
      setRightPinned(false);
      setBillingActive(true);
    } else {
      if (billingActive && previousPanelState) {
        setLeftExpanded(previousPanelState.left);
        setRightExpanded(previousPanelState.right);
        setPreviousPanelState(null);
      }
      setBillingActive(false);
    }
  };

  useEffect(() => {
    if (patientInfo && caseSheetData && onHeaderActionsReady) {
      onHeaderActionsReady(
        <DermaSheetHeaderActions
          patientInfo={patientInfo}
          patientAge={patientAge}
          caseSheetNumber={caseSheetData.case_sheet_number}
          caseSheetStatus={caseSheetData.status}
          isRecording={isRecording}
          recordingDuration={recordingDuration}
          saving={saving}
          procedureName={procedureInfo?.name}
          createdByDoctorName={createdByDoctorName}
          onShowLabOrder={() => setShowLabOrder(true)}
          onShowQuickRx={() => setShowQuickRx(true)}
          onCancelRecording={() => setIsRecording(false)}
          onSave={() => {}}
          onSign={() => {}}
          onStartConsultationScribe={() => setShowConsultationScribe(true)}
        />
      );
    }
  }, [patientInfo, caseSheetData, patientAge, isRecording, recordingDuration, saving, onHeaderActionsReady, createdByDoctorName, procedureInfo]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  // ─── MOBILE LAYOUT ────────────────────────────────────────────────
  if (isMobile) {
    return (
      <div className="h-full flex flex-col bg-background relative">
        {/* Mobile header buttons for side panels */}
        <div className="flex items-center gap-2 px-3 py-2 border-b bg-muted/20">
          <Button variant="outline" size="sm" onClick={() => setMobileLeftOpen(true)} className="gap-1.5">
            <FolderOpen className="h-4 w-4" /> Docs
          </Button>
          <div className="flex-1" />
          <Button variant="outline" size="sm" onClick={() => setMobileRightOpen(true)} className="gap-1.5">
            <Bot className="h-4 w-4" /> AI
          </Button>
        </div>

        {/* Center editor */}
        <div className="flex-1 overflow-auto">
          {caseSheetData && patientInfo && (
            <CaseSheetEditor
              ref={caseSheetEditorRef}
              patientInfo={patientInfo}
              caseSheet={caseSheetData}
              createdByDoctorName={createdByDoctorName}
              doctorId={doctorId}
              patientId={patientId}
              tokenId={tokenId}
              sessionId={sessionId}
              clinicId={clinicId}
              procedureSessionId={procedureSessionId}
              appointmentId={appointmentId}
              procedureId={procedureInfo?.id}
              procedureName={procedureInfo?.name}
              procedureCategory={procedureInfo?.category}
              onUpdate={handleCaseSheetUpdate}
              onClose={onClose}
              showQuickRx={showQuickRx}
              setShowQuickRx={setShowQuickRx}
              showLabOrder={showLabOrder}
              setShowLabOrder={setShowLabOrder}
              onActiveTabChange={handleActiveTabChange}
              onStartConsultationScribe={() => setShowConsultationScribe(true)}
            />
          )}
        </div>

        {/* Mobile slide-over: Left */}
        {mobileLeftOpen && (
          <div className="fixed inset-0 z-modal flex">
            <div className="absolute inset-0 bg-black/40" onClick={() => setMobileLeftOpen(false)} />
            <div className="relative w-[85vw] max-w-[360px] h-full bg-background shadow-2xl animate-in slide-in-from-left duration-300">
              <Button variant="ghost" size="icon" className="absolute top-2 right-2 z-10" onClick={() => setMobileLeftOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
              <PatientDocumentsPanel
                patientId={patientId}
                doctorId={doctorId}
                sessionId={sessionId}
                caseSheetId={caseSheetData?.id}
                onCollapse={() => setMobileLeftOpen(false)}
                onImportCaseSheet={handleImportCaseSheet}
              />
            </div>
          </div>
        )}

        {/* Mobile slide-over: Right */}
        {mobileRightOpen && (
          <div className="fixed inset-0 z-sheet flex justify-end">
            <div className="absolute inset-0 bg-black/40" onClick={() => setMobileRightOpen(false)} />
            <div className="relative w-[85vw] max-w-[380px] h-full bg-background shadow-2xl animate-in slide-in-from-right duration-300">
              <Button variant="ghost" size="icon" className="absolute top-2 left-2 z-10" onClick={() => setMobileRightOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
              <ContextualMediKnoAI
                patientInfo={patientInfo}
                caseSheet={caseSheetData}
                onSuggestion={handleAISuggestion}
                onCollapse={() => setMobileRightOpen(false)}
              />
            </div>
          </div>
        )}

        {patientInfo && (
          <ConsultationScribeOverlay
            isOpen={showConsultationScribe}
            onClose={() => setShowConsultationScribe(false)}
            patientContext={{ age: patientAge, gender: patientInfo.gender, allergies: patientInfo.allergies, medical_conditions: patientInfo.medical_conditions }}
            onApply={handleConsultationScribeApply}
            onPrescriptionDetected={handlePrescriptionDetected}
            patientId={patientId}
            doctorId={doctorId}
            clinicId={clinicId}
            caseSheetId={caseSheetData?.id || caseSheetId}
            sessionId={sessionId}
            appointmentId={appointmentId}
          />
        )}
        <KeyboardShortcutsPanel isOpen={showShortcutsPanel} onToggle={() => setShowShortcutsPanel(prev => !prev)} />
      </div>
    );
  }

  // ─── DESKTOP LAYOUT — Hover-to-expand side panels ─────────────────
  return (
    <TooltipProvider delayDuration={0}>
      <div className="h-full min-h-0 min-w-0 flex flex-col bg-background">
        <div className="flex-1 min-h-0 min-w-0 flex overflow-hidden">
          {/* Left Panel - Patient Documents */}
          <div
            onMouseEnter={handleLeftEnter}
            onMouseLeave={handleLeftLeave}
            style={{ width: leftExpanded ? EXPANDED_LEFT : COLLAPSED_WIDTH }}
            className={cn(
              'h-full flex-shrink-0 transition-[width] duration-300 ease-in-out relative group/left overflow-hidden',
              'border-r border-border/40',
              leftExpanded
                ? 'bg-background/95 backdrop-blur-sm shadow-[4px_0_24px_-4px_rgba(0,0,0,0.08)]'
                : 'bg-gradient-to-b from-muted/30 via-muted/10 to-muted/30'
            )}
          >
            {leftExpanded ? (
              <div className="h-full flex flex-col animate-in fade-in duration-200">
                <div className="absolute top-2 right-2 z-10">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-6 w-6 opacity-60 hover:opacity-100" onClick={() => setLeftPinned(!leftPinned)}>
                        {leftPinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="right">{leftPinned ? 'Unpin panel' : 'Pin panel open'}</TooltipContent>
                  </Tooltip>
                </div>
                <PatientDocumentsPanel
                  patientId={patientId}
                  doctorId={doctorId}
                  sessionId={sessionId}
                  caseSheetId={caseSheetData?.id}
                  onCollapse={() => { setLeftExpanded(false); setLeftPinned(false); }}
                  onImportCaseSheet={handleImportCaseSheet}
                />
              </div>
            ) : (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    className="h-full w-full flex flex-col items-center justify-center gap-3 cursor-pointer transition-colors relative overflow-hidden group"
                    onClick={() => setLeftExpanded(true)}
                  >
                    {/* Animated gradient pulse */}
                    <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-primary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                    <div className="relative z-10 flex flex-col items-center gap-3">
                      <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                        <FolderOpen className="h-4 w-4 text-primary/70" />
                      </div>
                      <span className="text-[10px] font-medium text-muted-foreground tracking-wider uppercase"
                        style={{ writingMode: 'vertical-lr', textOrientation: 'mixed' }}>
                        Documents
                      </span>
                    </div>
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">Patient Documents</TooltipContent>
              </Tooltip>
            )}
          </div>

          {/* Center Panel - Case Sheet Editor */}
          <div className="flex-1 h-full overflow-auto min-w-0">
            {caseSheetData && patientInfo && (
              <CaseSheetEditor
                ref={caseSheetEditorRef}
                patientInfo={patientInfo}
                caseSheet={caseSheetData}
                createdByDoctorName={createdByDoctorName}
                doctorId={doctorId}
                patientId={patientId}
                tokenId={tokenId}
                sessionId={sessionId}
                clinicId={clinicId}
                procedureSessionId={procedureSessionId}
                appointmentId={appointmentId}
                procedureId={procedureInfo?.id}
                procedureName={procedureInfo?.name}
                procedureCategory={procedureInfo?.category}
                onUpdate={handleCaseSheetUpdate}
                onClose={onClose}
                showQuickRx={showQuickRx}
                setShowQuickRx={setShowQuickRx}
                showLabOrder={showLabOrder}
                setShowLabOrder={setShowLabOrder}
                onActiveTabChange={handleActiveTabChange}
                onStartConsultationScribe={() => setShowConsultationScribe(true)}
              />
            )}
          </div>

          {/* Right Panel - AI CDSS */}
          <div
            onMouseEnter={handleRightEnter}
            onMouseLeave={handleRightLeave}
            style={{ width: rightExpanded ? EXPANDED_RIGHT : COLLAPSED_WIDTH }}
            className={cn(
              'h-full flex-shrink-0 transition-[width] duration-300 ease-in-out relative group/right overflow-hidden',
              'border-l border-border/40',
              rightExpanded
                ? 'bg-background/95 backdrop-blur-sm shadow-[-4px_0_24px_-4px_rgba(0,0,0,0.08)]'
                : 'bg-gradient-to-b from-muted/30 via-muted/10 to-muted/30'
            )}
          >
            {rightExpanded ? (
              <div className="h-full flex flex-col animate-in fade-in duration-200">
                <div className="absolute top-2 left-2 z-10">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-6 w-6 opacity-60 hover:opacity-100" onClick={() => setRightPinned(!rightPinned)}>
                        {rightPinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="left">{rightPinned ? 'Unpin panel' : 'Pin panel open'}</TooltipContent>
                  </Tooltip>
                </div>
                <ContextualMediKnoAI
                  patientInfo={patientInfo}
                  caseSheet={caseSheetData}
                  onSuggestion={handleAISuggestion}
                  onCollapse={() => { setRightExpanded(false); setRightPinned(false); }}
                />
              </div>
            ) : (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    className="h-full w-full flex flex-col items-center justify-center gap-3 cursor-pointer transition-colors relative overflow-hidden group"
                    onClick={() => setRightExpanded(true)}
                  >
                    {/* Animated gradient pulse */}
                    <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-primary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                    <div className="relative z-10 flex flex-col items-center gap-3">
                      <div className="relative h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                        <Bot className="h-4 w-4 text-primary/70" />
                        {/* Notification dot for AI suggestions */}
                        <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-scoring-excellent animate-pulse" />
                      </div>
                      <span className="text-[10px] font-medium text-muted-foreground tracking-wider uppercase"
                        style={{ writingMode: 'vertical-lr', textOrientation: 'mixed' }}>
                        AI CDSS
                      </span>
                    </div>
                  </button>
                </TooltipTrigger>
                <TooltipContent side="left">MediKno AI Assistant</TooltipContent>
              </Tooltip>
            )}
          </div>
        </div>

        {/* Consultation Voice Scribe Overlay */}
        {patientInfo && (
          <ConsultationScribeOverlay
            isOpen={showConsultationScribe}
            onClose={() => setShowConsultationScribe(false)}
            patientContext={{ age: patientAge, gender: patientInfo.gender, allergies: patientInfo.allergies, medical_conditions: patientInfo.medical_conditions }}
            onApply={handleConsultationScribeApply}
            onPrescriptionDetected={handlePrescriptionDetected}
            patientId={patientId}
            doctorId={doctorId}
            clinicId={clinicId}
            caseSheetId={caseSheetData?.id || caseSheetId}
            sessionId={sessionId}
            appointmentId={appointmentId}
          />
        )}

        {/* Floating Keyboard Shortcuts Panel */}
        <KeyboardShortcutsPanel isOpen={showShortcutsPanel} onToggle={() => setShowShortcutsPanel(prev => !prev)} />
      </div>
    </TooltipProvider>
  );
};
