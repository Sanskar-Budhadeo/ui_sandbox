import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Activity, Sparkles, X } from 'lucide-react';
import { PatientDocumentsPanel } from './PatientDocumentsPanel';
import { CaseSheetEditor, CaseSheetEditorRef } from './CaseSheetEditor';
import { ContextualMediKnoAI } from './ContextualMediKnoAI';
import { PatientJourneyTab } from './PatientJourneyTab';
import { DermaSheetHeaderActions } from './DermaSheetHeaderActions';
import { KeyboardShortcutsPanel } from './KeyboardShortcutsPanel';
import { ConsultationScribeOverlay } from './ConsultationScribeOverlay';
import { supabase } from '@/integrations/supabase/client';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { differenceInYears } from 'date-fns';
import { toast } from 'sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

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
  onGoHome?: () => void;
  onGoProfile?: () => void;
  onOpenHistory?: () => void;
  onOpenIntake?: () => void;
  onOpenPackageConsents?: () => void;
  onPrintLatestRx?: () => void;
  printingRx?: boolean;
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
  onHeaderActionsReady,
  onGoHome,
  onGoProfile,
  onOpenHistory,
  onOpenIntake,
  onOpenPackageConsents,
  onPrintLatestRx,
  printingRx,
}) => {
  const [docsOpen, setDocsOpen] = useState(false);
  const [rightPanelOpen, setRightPanelOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : true,
  );
  const [rightPanelTab, setRightPanelTab] = useState<'journey' | 'ai'>('journey');
  const [mobileCockpitOpen, setMobileCockpitOpen] = useState(false);
  const [billingActive, setBillingActive] = useState(false);

  const [patientInfo, setPatientInfo] = useState<PatientInfo | null>(null);
  const [caseSheetData, setCaseSheetData] = useState<CaseSheetData | null>(null);
  const [loading, setLoading] = useState(true);
  const [procedureInfo, setProcedureInfo] = useState<{
    id: string;
    name: string;
    category: string;
  } | null>(null);

  // Header & modal states
  const [showQuickRx, setShowQuickRx] = useState(false);
  const [showLabOrder, setShowLabOrder] = useState(false);
  const [saving] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration] = useState(0);
  const [showShortcutsPanel, setShowShortcutsPanel] = useState(false);
  const [showConsultationScribe, setShowConsultationScribe] = useState(false);
  const [createdByDoctorName, setCreatedByDoctorName] = useState<string | null>(null);

  const caseSheetEditorRef = useRef<CaseSheetEditorRef>(null);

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
      if ((e.ctrlKey || e.metaKey) && e.key === 'r') {
        e.preventDefault();
        setShowQuickRx(true);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'l') {
        e.preventDefault();
        setShowLabOrder(true);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'm') {
        e.preventDefault();
        setShowConsultationScribe(true);
        return;
      }
      if (e.key === '?' && !isTyping) {
        e.preventDefault();
        setShowShortcutsPanel((prev) => !prev);
        return;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [caseSheetData?.status]);

  const patientAge = patientInfo?.birth_date
    ? differenceInYears(new Date(), new Date(patientInfo.birth_date))
    : null;

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const { data: patient } = await supabase
        .from('profiles')
        .select('id, full_name, email, phone, gender, birth_date, allergies, medical_conditions, avatar_url')
        .eq('id', patientId)
        .single();
      if (patient) {
        setPatientInfo(patient as PatientInfo);
      } else if (import.meta.env.VITE_SUPABASE_URL === 'https://sandbox.local') {
        setPatientInfo({
          id: patientId,
          full_name: 'Harshvardhan R Kamble',
          gender: 'Male',
          birth_date: '1994-05-12',
        });
      }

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
          if (!merged.review_of_systems || typeof merged.review_of_systems !== 'object')
            merged.review_of_systems = {};
          if (!merged.vital_signs || typeof merged.vital_signs !== 'object')
            merged.vital_signs = {};
          if (!merged.dermatological_findings || typeof merged.dermatological_findings !== 'object')
            merged.dermatological_findings = {};
          if (!merged.scoring_instruments || typeof merged.scoring_instruments !== 'object')
            merged.scoring_instruments = {};
          if (!merged.ai_report_summary || typeof merged.ai_report_summary !== 'object')
            merged.ai_report_summary = {};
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
  }, [patientId, caseSheetId, procedureSessionId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCaseSheetUpdate = (updates: Partial<CaseSheetData>) => {
    if (caseSheetData) setCaseSheetData({ ...caseSheetData, ...updates });
  };

  const handleAISuggestion = (suggestion: { field: string; value: string }) => {
    if (caseSheetData) setCaseSheetData({ ...caseSheetData, [suggestion.field]: suggestion.value });
  };

  const handleImportCaseSheet = (data: any) => {
    setCaseSheetData((prev) => ({
      ...prev!,
      past_medical_history: data.past_medical_history || prev?.past_medical_history || '',
      family_history: data.family_history || prev?.family_history || '',
      social_history: data.social_history || prev?.social_history || '',
      review_of_systems: data.review_of_systems || prev?.review_of_systems || {},
    }));
  };

  const handleConsultationScribeApply = useCallback(
    async (fields: Partial<CaseSheetData>, transcript: string) => {
      const prev: any = caseSheetData;
      const merged: any = { ...fields };
      let clashing: string[] = [];
      if (prev) {
        clashing = Object.keys(fields).filter((k) => {
          const old = prev[k];
          const neu = (fields as any)[k];
          return (
            typeof old === 'string' &&
            old.trim() &&
            typeof neu === 'string' &&
            old.trim() !== neu.trim()
          );
        });
        if (
          clashing.length &&
          window.confirm(
            `Existing scribe data detected in ${clashing.length} field(s).\n\nOK = Append the new notes below the previous notes\nCancel = Overwrite the previous notes`,
          )
        ) {
          clashing.forEach((k) => {
            merged[k] = `${prev[k]}\n${(fields as any)[k]}`;
          });
        }
      }
      const oldTx = prev?.scribe_transcript;
      setCaseSheetData((p) =>
        p
          ? {
              ...p,
              ...merged,
              scribe_transcript:
                clashing.length && oldTx ? `${oldTx}\n\n${transcript}` : transcript,
            }
          : p,
      );
      await new Promise<void>((resolve) => {
        setTimeout(async () => {
          try {
            await caseSheetEditorRef.current?.save();
          } catch (e) {
            console.error(e);
          }
          resolve();
        }, 80);
      });
    },
    [caseSheetData],
  );

  const handlePrescriptionDetected = useCallback((prescription: any) => {
    if (!prescription?.detected) return;
    if (prescription.template_name) {
      toast.info(`Prescription template "${prescription.template_name}" detected. Opening Quick Rx...`);
    } else {
      toast.info('Prescription detected. Opening Quick Rx...');
    }
    if (prescription.diagnosis) {
      setCaseSheetData((prev) =>
        prev ? { ...prev, primary_diagnosis: prescription.diagnosis } : prev,
      );
    }
    setShowQuickRx(true);
  }, []);

  const handleActiveTabChange = useCallback((tab: string) => {
    if (tab === 'billing') {
      setDocsOpen(false);
      setRightPanelOpen(false);
      setMobileCockpitOpen(false);
      setBillingActive(true);
    } else {
      setBillingActive(false);
    }
  }, []);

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
          onSave={() => {
            void caseSheetEditorRef.current?.save();
          }}
          onSign={() => {
            void caseSheetEditorRef.current?.sign();
          }}
          onStartConsultationScribe={() => setShowConsultationScribe(true)}
        />,
      );
    }
  }, [
    patientInfo,
    caseSheetData,
    patientAge,
    isRecording,
    recordingDuration,
    saving,
    onHeaderActionsReady,
    createdByDoctorName,
    procedureInfo,
  ]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full bg-background">
        <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-teal-700" />
      </div>
    );
  }

  return (
    <TooltipProvider delayDuration={150}>
      <div className="h-full min-h-0 min-w-0 flex flex-col bg-background">
        <div className="flex-1 min-h-0 min-w-0 flex overflow-hidden">
          {/* Main Redesigned Workspace */}
          <div className="flex-1 min-w-0 h-full overflow-hidden">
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
                onGoHome={onGoHome}
                onGoProfile={onGoProfile}
                onOpenHistory={onOpenHistory}
                onOpenIntake={onOpenIntake}
                onOpenPackageConsents={onOpenPackageConsents}
                onPrintLatestRx={onPrintLatestRx}
                printingRx={printingRx}
                aiOpen={rightPanelOpen}
                onToggleAI={() => {
                  if (billingActive) return;
                  if (typeof window !== 'undefined' && window.innerWidth >= 1280) {
                    setRightPanelOpen((prev) => !prev);
                  } else {
                    setMobileCockpitOpen((prev) => !prev);
                  }
                }}
                docsOpen={docsOpen}
                onToggleDocs={() => {
                  if (!billingActive) setDocsOpen((prev) => !prev);
                }}
                onToggleShortcuts={() => setShowShortcutsPanel((prev) => !prev)}
              />
            )}
          </div>

          {/* Docked 3rd Column on Desktop (1280px+): Journey | MediKno AI Cockpit */}
          {rightPanelOpen && !billingActive && patientInfo && caseSheetData && (
            <aside
              aria-label="Patient Journey and AI Cockpit"
              className="hidden xl:flex w-[340px] 2xl:w-[370px] shrink-0 h-full border-l border-border/70 bg-card flex-col overflow-hidden"
            >
              <div className="shrink-0 h-11 px-2.5 bg-[#0a0a0a] border-b border-emerald-500/20 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 bg-white/5 p-0.5 rounded-lg border border-white/10">
                  <button
                    type="button"
                    onClick={() => setRightPanelTab('journey')}
                    className={cn(
                      'px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors',
                      rightPanelTab === 'journey'
                        ? 'bg-emerald-500 text-[#0a0a0a] font-semibold'
                        : 'text-white/75 hover:text-white',
                    )}
                  >
                    <Activity className="h-3.5 w-3.5" />
                    Journey
                  </button>
                  <button
                    type="button"
                    onClick={() => setRightPanelTab('ai')}
                    className={cn(
                      'px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors',
                      rightPanelTab === 'ai'
                        ? 'bg-emerald-500 text-[#0a0a0a] font-semibold'
                        : 'text-white/75 hover:text-white',
                    )}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    MediKno AI
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setRightPanelOpen(false)}
                  aria-label="Collapse Journey and AI panel"
                  className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-hidden">
                {rightPanelTab === 'journey' ? (
                  <div className="h-full overflow-y-auto p-3">
                    <PatientJourneyTab patientId={patientId} doctorId={doctorId} />
                  </div>
                ) : (
                  <ContextualMediKnoAI
                    patientInfo={patientInfo}
                    caseSheet={caseSheetData}
                    onSuggestion={handleAISuggestion}
                    onCollapse={() => setRightPanelOpen(false)}
                  />
                )}
              </div>
            </aside>
          )}
        </div>

        {/* Journey & AI Drawer for < xl screens (iPad / Mobile) */}
        <Sheet
          open={mobileCockpitOpen}
          onOpenChange={(open) => {
            if (!open) setMobileCockpitOpen(false);
          }}
        >
          <SheetContent side="right" className="xl:hidden w-[94vw] sm:max-w-[420px] p-0 flex flex-col">
            <SheetHeader className="px-4 py-3 bg-[#0a0a0a] text-white border-b border-emerald-500/20 text-left">
              <SheetTitle className="sr-only">Patient Journey &amp; MediKno AI</SheetTitle>
              <div className="flex items-center gap-1.5 bg-white/5 p-1 rounded-xl border border-white/10 w-fit">
                <button
                  type="button"
                  onClick={() => setRightPanelTab('journey')}
                  className={cn(
                    'min-h-[38px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors',
                    rightPanelTab === 'journey'
                      ? 'bg-emerald-500 text-[#0a0a0a] font-semibold'
                      : 'text-white/75 hover:text-white',
                  )}
                >
                  <Activity className="h-3.5 w-3.5" />
                  Journey
                </button>
                <button
                  type="button"
                  onClick={() => setRightPanelTab('ai')}
                  className={cn(
                    'min-h-[38px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors',
                    rightPanelTab === 'ai'
                      ? 'bg-emerald-500 text-[#0a0a0a] font-semibold'
                      : 'text-white/75 hover:text-white',
                  )}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  MediKno AI
                </button>
              </div>
            </SheetHeader>
            <div className="flex-1 min-h-0 overflow-hidden">
              {patientInfo && caseSheetData && rightPanelTab === 'journey' ? (
                <div className="h-full overflow-y-auto p-3">
                  <PatientJourneyTab patientId={patientId} doctorId={doctorId} />
                </div>
              ) : (
                patientInfo &&
                caseSheetData && (
                  <ContextualMediKnoAI
                    patientInfo={patientInfo}
                    caseSheet={caseSheetData}
                    onSuggestion={handleAISuggestion}
                    onCollapse={() => setMobileCockpitOpen(false)}
                  />
                )
              )}
            </div>
          </SheetContent>
        </Sheet>

        {/* Patient Records Drawer (on-demand across all viewports) */}
        <Sheet open={docsOpen} onOpenChange={setDocsOpen}>
          <SheetContent side="right" className="w-[92vw] sm:max-w-[400px] p-0 flex flex-col">
            <SheetHeader className="sr-only">
              <SheetTitle>Patient Records</SheetTitle>
            </SheetHeader>
            <PatientDocumentsPanel
              patientId={patientId}
              doctorId={doctorId}
              sessionId={sessionId}
              caseSheetId={caseSheetData?.id}
              onCollapse={() => setDocsOpen(false)}
              onImportCaseSheet={handleImportCaseSheet}
            />
          </SheetContent>
        </Sheet>

        {/* Consultation Voice Scribe Overlay */}
        {patientInfo && (
          <ConsultationScribeOverlay
            isOpen={showConsultationScribe}
            onClose={() => setShowConsultationScribe(false)}
            patientContext={{
              age: patientAge,
              gender: patientInfo.gender,
              allergies: patientInfo.allergies,
              medical_conditions: patientInfo.medical_conditions,
            }}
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

        <KeyboardShortcutsPanel
          isOpen={showShortcutsPanel}
          onToggle={() => setShowShortcutsPanel((prev) => !prev)}
          hideTrigger
        />
      </div>
    </TooltipProvider>
  );
};
