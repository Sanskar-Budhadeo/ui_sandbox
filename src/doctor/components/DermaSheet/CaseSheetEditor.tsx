import React, { useState, useEffect, forwardRef, useImperativeHandle } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { differenceInYears } from 'date-fns';
import { toast } from 'sonner';
import {
  Activity,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  FileSignature,
  FileText,
  FlaskConical,
  Heart,
  HeartPulse,
  Layers,
  Mic,
  Pill,
  Plus,
  Save,
  Scale,
  ScanLine,
  Sparkles,
  Thermometer,
  Wind,
} from 'lucide-react';

import { supabase } from '@/integrations/supabase/client';
import { mapIntakeToSoap } from '@/doctor/utils/intakeToSoap';
import { logCaseSheetEvent, logCaseSheetView } from '@/doctor/lib/caseSheetEvents';
import { useVoiceCaseSheet, ScribeSection } from '@/doctor/hooks/useVoiceCaseSheet';
import { usePanelLock } from '@/doctor/hooks/usePanelLock';
import { useDocumentUpload } from '@/doctor/hooks/useDocumentUpload';
import {
  useBcaReportsByCaseSheet,
  useUpdateBcaReport,
  type BcaReportRow,
} from '@/doctor/hooks/useBcaReports';
import { useClinicWatermarkSettings } from '@/hooks/useClinicWatermarkSettings';
import { getDocLanguage, translateElement } from '@/lib/translation/documentTranslate';
import { bcaSource } from '@/lib/storage/bcaSource';
import { cn } from '@/lib/utils';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ManualReportShareModal } from '@/components/reports/ManualReportShareModal';
import { BodyMapAnnotator } from '@/components/doctor/BodyMapAnnotator';
import { PatientBillingSheet } from '@/components/billing/PatientBillingSheet';
import UploadedFilesTab from '@/components/patient-profile/tabs/UploadedFilesTab';

import { LabOrderDialog, LabResultsViewer, useLabOrderCounts } from '@/doctor/components/lab';
import { PatientTreatmentPlans } from '@/doctor/components/treatment-plans';
import {
  useEducationAutoTrigger,
  EducationAutoTriggerBanner,
} from '@/doctor/components/education/EducationAutoTrigger';
import { QuickPrescriptionDialog } from '@/doctor/components/QuickPrescriptionDialog';
import { BcaUploadDialog } from '@/doctor/components/shared/BcaUploadDialog';
import { QuickVitalsDialog } from '@/doctor/components/shared/QuickVitalsDialog';

import { CaseSheetData, PatientInfo } from './index';
import { DermaSheetTopBar } from './DermaSheetTopBar';
import { DermaSheetSidebar, type SectionStatusMeta } from './DermaSheetSidebar';
import { SignedSheetLockBar } from './SignedSheetLockBar';
import { ClinicalSectionHeader } from './sections/ClinicalSectionHeader';
import { ClinicalFieldGroup } from './sections/ClinicalFieldGroup';
import { PatientOverviewSection } from './sections/PatientOverviewSection';
import { sectionAttachmentsQueryKey } from './SectionAttachments';
import {
  DEFAULT_SUBTAB,
  DERMA_SECTIONS,
  resolveTabAlias,
  toLegacyTabKey,
  type DermaSectionId,
} from './dermaSheetSections';

import { BcaReportCard } from './BcaReportCard';
import { BcaHistoryDialog } from './BcaHistoryDialog';
import { ScoringInstrumentPicker } from './scoring/ScoringInstrumentPicker';
import { ProcedureTab } from './ProcedureTab';
import { PrescriptionPhotoUpload } from './PrescriptionPhotoUpload';
import { DocumentCaptureDialog } from './DocumentCaptureDialog';
import { CaseSheetPrintView, PrintLabOrder, PrintPrescription } from './CaseSheetPrintView';
import { RxTab } from './RxTab';
import { AIReportSummary } from './AIReportSummary';
import { PreconsultPhotosPanel } from './PreconsultPhotosPanel';
import { InlineCounsellingTool } from './InlineCounsellingTool';
import { CounsellingContentSection } from './CounsellingContentSection';
import { ConsentTab } from './ConsentTab';
import { ClinicTemplatesTab } from './ClinicTemplatesTab';
import { ClinicQuestionnairesTab } from './ClinicQuestionnairesTab';
import { DigitalTwinDialog } from './DigitalTwinDialog';

interface CaseSheetEditorProps {
  patientInfo: PatientInfo;
  caseSheet: CaseSheetData;
  createdByDoctorName?: string | null;
  doctorId: string;
  patientId: string;
  tokenId?: string;
  sessionId?: string;
  clinicId?: string;
  procedureSessionId?: string;
  procedureId?: string;
  procedureName?: string;
  procedureCategory?: string;
  appointmentId?: string;
  onUpdate: (updates: Partial<CaseSheetData>) => void;
  onClose?: () => void;
  showQuickRx?: boolean;
  setShowQuickRx?: (show: boolean) => void;
  showLabOrder?: boolean;
  setShowLabOrder?: (show: boolean) => void;
  onActiveTabChange?: (tab: string) => void;
  onStartConsultationScribe?: () => void;
  // Optional portal shell callbacks from DermaSheetView / DermaSheet
  onGoHome?: () => void;
  onGoProfile?: () => void;
  onOpenHistory?: () => void;
  onOpenIntake?: () => void;
  onOpenPackageConsents?: () => void;
  onPrintLatestRx?: () => void;
  printingRx?: boolean;
  aiOpen?: boolean;
  onToggleAI?: () => void;
  docsOpen?: boolean;
  onToggleDocs?: () => void;
  onToggleShortcuts?: () => void;
}

export interface CaseSheetEditorRef {
  save: () => Promise<void>;
  sign: () => Promise<void>;
  toggleVoiceScribe: () => void;
}

const VitalMetricCard: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  unit?: string;
  normal?: (v: string) => boolean;
}> = ({ icon, label, value, onChange, placeholder, unit, normal }) => {
  const isNormal = normal && value ? normal(value) : undefined;
  return (
    <div className="rounded-lg border border-border/70 bg-background p-2.5">
      <div className="flex items-center gap-1.5 mb-1.5">
        <span className="text-muted-foreground">{icon}</span>
        <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
        {isNormal !== undefined && (
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full ml-auto',
              isNormal ? 'bg-emerald-500' : 'bg-amber-500',
            )}
            title={isNormal ? 'Within reference range' : 'Outside reference range'}
          />
        )}
      </div>
      <div className="relative">
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="min-h-[40px] lg:min-h-[32px] h-8 text-sm pr-10 tabular-nums bg-background border-border/70 focus-visible:ring-emerald-500/25 focus-visible:border-emerald-500"
        />
        {unit && (
          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground/70 pointer-events-none">
            {unit}
          </span>
        )}
      </div>
    </div>
  );
};

export const CaseSheetEditor = forwardRef<CaseSheetEditorRef, CaseSheetEditorProps>(({
  patientInfo,
  caseSheet,
  createdByDoctorName,
  doctorId,
  patientId,
  tokenId,
  sessionId,
  clinicId,
  procedureSessionId,
  procedureId,
  procedureName,
  procedureCategory,
  appointmentId,
  onUpdate,
  onClose,
  showQuickRx: externalShowQuickRx,
  setShowQuickRx: externalSetShowQuickRx,
  showLabOrder: externalShowLabOrder,
  setShowLabOrder: externalSetShowLabOrder,
  onActiveTabChange,
  onStartConsultationScribe,
  onGoHome,
  onGoProfile,
  onOpenHistory,
  onOpenIntake,
  onOpenPackageConsents,
  onPrintLatestRx,
  printingRx,
  aiOpen,
  onToggleAI,
  docsOpen,
  onToggleDocs,
  onToggleShortcuts,
}, ref) => {
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [autosaveFailed, setAutosaveFailed] = useState(false);

  const { watermarkSettings, clinicName, clinicLogoUrl } = useClinicWatermarkSettings(clinicId);

  // Signed / completed sheets open read-only until unlocked with doctor password
  const isFinalised = caseSheet.status === 'signed' || caseSheet.status === 'completed';
  const [unlocked, setUnlocked] = useState(false);
  const locked = isFinalised && !unlocked;
  const signedById = (caseSheet as any).signed_by as string | undefined;

  const { data: signedByName } = useQuery({
    queryKey: ['case-sheet-signed-by', signedById],
    enabled: Boolean(signedById),
    queryFn: async () => {
      const { data } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', signedById!)
        .maybeSingle();
      return data?.full_name ?? null;
    },
  });

  const lastSavedSnapshotRef = React.useRef<string | null>(null);
  const [internalShowQuickRx, setInternalShowQuickRx] = useState(false);
  const [quickRxInitialTab, setQuickRxInitialTab] = useState<
    'saved' | 'template' | 'ai' | 'voice' | 'manual' | undefined
  >(undefined);
  const [internalShowLabOrder, setInternalShowLabOrder] = useState(false);
  const sectionUploadInputRef = React.useRef<HTMLInputElement | null>(null);
  const [uploadSection, setUploadSection] = useState<string | null>(null);
  const [showScanRx, setShowScanRx] = useState(false);
  const [showBcaCapture, setShowBcaCapture] = useState(false);
  const [showBcaHistory, setShowBcaHistory] = useState(false);
  const [showHeaderBcaUpload, setShowHeaderBcaUpload] = useState(false);
  const [showHeaderVitals, setShowHeaderVitals] = useState(false);
  const [showDigitalTwin, setShowDigitalTwin] = useState(false);
  const [showCapturePhoto, setShowCapturePhoto] = useState(false);
  const [mobileStepOpen, setMobileStepOpen] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [isExtractingBca, setIsExtractingBca] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  // Navigation state (section + sub-tab) with legacy ?tab= support
  const [searchParams] = useSearchParams();
  const initialNav = React.useMemo(() => resolveTabAlias(searchParams.get('tab')), [searchParams]);
  const [activeSection, setActiveSection] = useState<DermaSectionId>(initialNav.section);
  const [subTabs, setSubTabs] = useState<Partial<Record<DermaSectionId, string>>>(() => ({
    ...DEFAULT_SUBTAB,
    ...(initialNav.subTab ? { [initialNav.section]: initialNav.subTab } : {}),
  }));
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const activeSubTab = subTabs[activeSection] || DEFAULT_SUBTAB[activeSection];

  const handleNavigateSection = React.useCallback(
    (section: DermaSectionId, subTab?: string) => {
      setActiveSection(section);
      if (subTab) {
        setSubTabs((prev) => ({ ...prev, [section]: subTab }));
      }
      setMobileNavOpen(false);
    },
    [],
  );

  const handleSubTabChange = React.useCallback(
    (subTabId: string) => {
      setSubTabs((prev) => ({ ...prev, [activeSection]: subTabId }));
    },
    [activeSection],
  );

  useEffect(() => {
    onActiveTabChange?.(toLegacyTabKey(activeSection, activeSubTab));
  }, [activeSection, activeSubTab, onActiveTabChange]);

  const [questionnaireData, setQuestionnaireData] = useState<any>(null);
  const [questionnaireApplied, setQuestionnaireApplied] = useState(false);

  const applyQuestionnaire = () => {
    if (!questionnaireData) return;
    const updates: Partial<typeof caseSheet> = {};
    const responses = questionnaireData.responses || questionnaireData.form_data;
    const sections = questionnaireData.template_sections || questionnaireData.sections;
    if (responses && sections) {
      const mapped = mapIntakeToSoap(responses, sections);
      for (const [key, value] of Object.entries(mapped)) {
        if (value && !(caseSheet as any)[key]) (updates as any)[key] = value;
      }
    }
    const soap = questionnaireData.soap_notes?.subjective;
    if (soap) {
      if (soap.chief_complaint && !caseSheet.chief_complaint && !updates.chief_complaint)
        updates.chief_complaint = soap.chief_complaint;
      if (
        soap.history_of_present_illness &&
        !caseSheet.history_of_present_illness &&
        !updates.history_of_present_illness
      )
        updates.history_of_present_illness = soap.history_of_present_illness;
      if (
        soap.past_medical_history &&
        !caseSheet.past_medical_history &&
        !updates.past_medical_history
      )
        updates.past_medical_history = soap.past_medical_history;
      if (soap.family_history && !caseSheet.family_history && !updates.family_history)
        updates.family_history = soap.family_history;
      if (soap.social_history && !caseSheet.social_history && !updates.social_history)
        updates.social_history = soap.social_history;
    }
    if (!sections && responses?.chief_complaint && !caseSheet.chief_complaint && !updates.chief_complaint) {
      updates.chief_complaint = String(responses.chief_complaint);
    }
    if (Object.keys(updates).length > 0) onUpdate(updates);
    setQuestionnaireApplied(true);
  };

  useEffect(() => {
    if (questionnaireData?.status === 'submitted' && !questionnaireApplied && !locked) {
      applyQuestionnaire();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionnaireData?.id, questionnaireData?.status]);

  const labCounts = useLabOrderCounts(patientId, caseSheet.id);
  const { locked: panelsLocked, toggle: togglePanelLock } = usePanelLock();
  const { uploadDocument, isUploading: isBcaUploading } = useDocumentUpload();
  const queryClient = useQueryClient();

  const eduTrigger = useEducationAutoTrigger({
    clinicId,
    patientId,
    caseSheetId: caseSheet.id,
    primaryDiagnosis: caseSheet.primary_diagnosis || undefined,
    proceduresPlanned: Array.isArray(caseSheet.procedures_planned)
      ? caseSheet.procedures_planned.join(', ')
      : caseSheet.procedures_planned || undefined,
  });

  // Load BCA reports linked to this case sheet
  const { data: bcaRowsForSheet = [] } = useBcaReportsByCaseSheet(caseSheet.id);
  const latestBca: BcaReportRow | null = bcaRowsForSheet[0] ?? null;
  const updateBcaMut = useUpdateBcaReport();

  const handleBcaCardChange = (patch: Partial<BcaReportRow>) => {
    if (!latestBca) return;
    updateBcaMut.mutate({ id: latestBca.id, patch });
  };

  const runBcaExtraction = async (
    documentId: string | null,
    fileUrl: string,
    fileType: 'image' | 'pdf',
  ) => {
    if (!caseSheet.id) {
      toast.error('Save the case sheet first before extracting BCA');
      return;
    }
    setIsExtractingBca(true);
    try {
      const { data, error } = await supabase.functions.invoke('extract-bca-report', {
        body: {
          patient_id: patientId,
          doctor_id: doctorId,
          clinic_id: clinicId,
          case_sheet_id: caseSheet.id,
          session_id: sessionId,
          document_id: documentId,
          ...(await bcaSource(fileUrl)),
          file_type: fileType,
        },
      });
      if (error) throw error;
      if (data?.report) toast.success('BCA report extracted');
    } catch (e: any) {
      console.error('BCA extraction failed', e);
      toast.error(e?.message || 'BCA extraction failed');
    } finally {
      setIsExtractingBca(false);
      queryClient.invalidateQueries({ queryKey: ['bca_reports', 'case_sheet', caseSheet.id] });
      queryClient.invalidateQueries({ queryKey: ['bca_reports', 'patient', patientId] });
    }
  };

  const handleBcaCapture = async (file: File) => {
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const result = await uploadDocument(
      file,
      { patientId, doctorId, sessionId, caseSheetId: caseSheet.id, clinicId },
      'bca_report',
    );
    if (result?.file_url) {
      await runBcaExtraction(result.id, result.file_url, isPdf ? 'pdf' : 'image');
    }
  };

  const handleBcaReExtract = () => {
    if (!latestBca?.source_file_url) {
      toast.error('No BCA file to re-extract from');
      return;
    }
    runBcaExtraction(latestBca.document_id, latestBca.source_file_url, latestBca.source_file_type);
  };

  const handleBcaSyncVitals = () => {
    if (!latestBca || latestBca.extraction_status !== 'completed') {
      toast.error('Wait for extraction to complete');
      return;
    }
    const m = latestBca.metrics || {};
    const current = (caseSheet.vital_signs as any) || {};
    const next: any = { ...current };
    if (m.weight_kg != null) next.weight = String(m.weight_kg);
    if (m.height_cm != null) next.height = String(m.height_cm);
    if (m.bmi != null) next.bmi = String(m.bmi);
    onUpdate({ vital_signs: next });
    updateBcaMut.mutate({ id: latestBca.id, patch: { synced_to_vitals: true } });
    toast.success('Vitals updated from BCA');
  };

  // Controlled/uncontrolled dialog states decided once on mount
  const isQuickRxControlledRef = React.useRef(externalShowQuickRx !== undefined);
  const isLabOrderControlledRef = React.useRef(externalShowLabOrder !== undefined);

  const showQuickRx = isQuickRxControlledRef.current
    ? (externalShowQuickRx ?? false)
    : internalShowQuickRx;
  const setShowQuickRx = isQuickRxControlledRef.current
    ? (externalSetShowQuickRx ?? setInternalShowQuickRx)
    : setInternalShowQuickRx;
  const showLabOrder = isLabOrderControlledRef.current
    ? (externalShowLabOrder ?? false)
    : internalShowLabOrder;
  const setShowLabOrder = isLabOrderControlledRef.current
    ? (externalSetShowLabOrder ?? setInternalShowLabOrder)
    : setInternalShowLabOrder;

  const openQuickRx = React.useCallback(
    (mode?: 'saved' | 'template' | 'ai' | 'voice' | 'manual') => {
      setQuickRxInitialTab(mode);
      setShowQuickRx(true);
    },
    [setShowQuickRx],
  );

  // Latest prescription for print + Rx tab
  const [latestPrescription, setLatestPrescription] = useState<PrintPrescription | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!patientId || !doctorId) return;
      const { data } = await supabase
        .from('prescriptions')
        .select(
          'id, prescription_number, created_at, source_type, medications, procedures, prescription_html, session_id, prescription_metadata',
        )
        .eq('patient_id', patientId)
        .eq('doctor_id', doctorId)
        .order('created_at', { ascending: false })
        .limit(10);
      if (cancelled || !data) return;
      const rows = data as any[];
      const raw = (sessionId && rows.find((r) => r.session_id === sessionId)) || rows[0] || null;
      if (!raw) {
        setLatestPrescription(null);
        return;
      }
      const meta = (raw.prescription_metadata || {}) as any;
      setLatestPrescription({
        id: raw.id,
        prescription_number: raw.prescription_number,
        created_at: raw.created_at,
        source_type: raw.source_type,
        medications: raw.medications || [],
        procedures: raw.procedures || [],
        instructions: meta.instructions || meta.general_instructions || null,
        warnings: meta.warnings || meta.precautions || null,
        follow_up: meta.follow_up || meta.followUp || null,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [patientId, doctorId, sessionId, showQuickRx]);

  // Lab orders for print
  const [printLabOrders, setPrintLabOrders] = useState<PrintLabOrder[]>([]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!patientId || !caseSheet.id) return;
      const { data } = await supabase
        .from('lab_test_orders')
        .select('id, order_number, test_name, test_category, status, ordered_at, completed_at, clinical_notes')
        .eq('patient_id', patientId)
        .eq('case_sheet_id', caseSheet.id)
        .order('ordered_at', { ascending: false });
      if (cancelled || !data) return;
      setPrintLabOrders(data as any);
    })();
    return () => {
      cancelled = true;
    };
  }, [patientId, caseSheet.id, labCounts.total]);

  const patientAge = patientInfo.birth_date
    ? differenceInYears(new Date(), new Date(patientInfo.birth_date))
    : null;

  // Poll pre-visit questionnaire for this appointment only
  useEffect(() => {
    let cancelled = false;
    setQuestionnaireData(null);
    const checkQuestionnaire = async () => {
      try {
        let data: any = null;
        if ((appointmentId || tokenId) && clinicId) {
          const res = await supabase
            .from('pre_visit_questionnaires')
            .select('*')
            .eq('appointment_id', appointmentId || tokenId || '')
            .eq('clinic_id', clinicId)
            .eq('patient_id', patientId)
            .eq('status', 'submitted')
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          data = res.data;
        }
        if (data && !cancelled) setQuestionnaireData(data);
      } catch {
        // Ignore transient questionnaire polling errors
      }
    };
    checkQuestionnaire();
    const refresh = () => {
      if (document.visibilityState === 'visible') void checkQuestionnaire();
    };
    const poll = setInterval(refresh, 15000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      cancelled = true;
      clearInterval(poll);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [appointmentId, tokenId, patientId, clinicId]);

  // Voice scribe integration
  const {
    activeSection: scribeActiveSection,
    recordingDuration,
    startRecording,
    stopRecording,
    cancelRecording,
    isRecording,
    isTranscribing,
  } = useVoiceCaseSheet({
    onTranscription: (section, text) => {
      const currentValue = (caseSheet as any)[section] || '';
      const newValue = currentValue ? `${currentValue}\n${text}` : text;
      onUpdate({ [section]: newValue });
    },
    onError: (error) => toast.error(error),
  });

  useImperativeHandle(ref, () => ({
    save: async () => {
      await handleSave();
    },
    sign: handleSign,
    toggleVoiceScribe: () => {
      const section: ScribeSection = 'chief_complaint';
      if (isRecording) stopRecording();
      else startRecording(section);
    },
  }));

  const handleScribeClick = (section: ScribeSection) => {
    if (isRecording && scribeActiveSection === section) {
      stopRecording();
    } else if (isRecording) {
      cancelRecording();
      startRecording(section);
    } else {
      startRecording(section);
    }
  };

  const handleUploadClick = React.useCallback((section: string) => {
    setUploadSection(section);
    sectionUploadInputRef.current?.click();
  }, []);

  const handleSectionFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !uploadSection) return;
    try {
      await uploadDocument(
        file,
        { patientId, doctorId, sessionId, caseSheetId: caseSheet.id, clinicId },
        `case_sheet_${uploadSection}`,
      );
      queryClient.invalidateQueries({
        queryKey: sectionAttachmentsQueryKey(caseSheet.id, uploadSection),
      });
      toast.success(`Attached to ${uploadSection.replace(/_/g, ' ')}`);
    } catch {
      toast.error('Upload failed');
    } finally {
      setUploadSection(null);
    }
  };

  const handleClinicalPhotoCapture = async (file: File) => {
    try {
      let targetSheetId = sheetIdRef.current || caseSheet.id;
      if (!targetSheetId && !locked) {
        targetSheetId = await handleSave({ silent: true });
      }
      await uploadDocument(
        file,
        { patientId, doctorId, sessionId, caseSheetId: targetSheetId, clinicId },
        'case_sheet_skin_examination',
      );
      queryClient.invalidateQueries({
        queryKey: sectionAttachmentsQueryKey(targetSheetId, 'skin_examination'),
      });
      toast.success('Clinical photo attached to Examination');
    } catch {
      toast.error('Could not attach photo');
    }
  };

  const handleSectionDrop = async (section: string, files: File[]) => {
    if (!caseSheet.id) {
      toast.error('Save the case sheet first before attaching files');
      return;
    }
    for (const file of files) {
      try {
        await uploadDocument(
          file,
          { patientId, doctorId, sessionId, caseSheetId: caseSheet.id, clinicId },
          `case_sheet_${section}`,
        );
        queryClient.invalidateQueries({
          queryKey: sectionAttachmentsQueryKey(caseSheet.id, section),
        });
        toast.success(`Attached ${file.name}`);
      } catch {
        toast.error(`Failed to upload ${file.name}`);
      }
    }
  };

  const buildCaseSheetPayload = () => ({
    patient_id: patientId,
    doctor_id: doctorId,
    clinic_id: clinicId || null,
    token_id: tokenId || null,
    session_id: sessionId || null,
    visit_type: caseSheet.visit_type,
    chief_complaint: caseSheet.chief_complaint,
    history_of_present_illness: caseSheet.history_of_present_illness,
    past_medical_history: caseSheet.past_medical_history,
    family_history: caseSheet.family_history,
    social_history: caseSheet.social_history,
    review_of_systems: caseSheet.review_of_systems,
    vital_signs: caseSheet.vital_signs,
    general_examination: caseSheet.general_examination,
    skin_examination: caseSheet.skin_examination,
    dermatological_findings: caseSheet.dermatological_findings,
    primary_diagnosis: caseSheet.primary_diagnosis,
    differential_diagnoses: caseSheet.differential_diagnoses,
    icd_codes: caseSheet.icd_codes,
    severity_assessment: caseSheet.severity_assessment,
    scoring_instruments: caseSheet.scoring_instruments || null,
    treatment_plan: caseSheet.treatment_plan,
    procedures_planned: caseSheet.procedures_planned,
    medications_prescribed: caseSheet.medications_prescribed,
    investigations_ordered: caseSheet.investigations_ordered,
    patient_education: caseSheet.patient_education,
    follow_up_date: caseSheet.follow_up_date,
    follow_up_instructions: caseSheet.follow_up_instructions,
    special_remarks: (caseSheet as any).special_remarks ?? null,
    ai_report_summary: caseSheet.ai_report_summary,
    ai_diagnosis_summary: caseSheet.ai_diagnosis_summary,
    ai_recommendations: caseSheet.ai_recommendations,
    status: caseSheet.status,
    scribe_transcript: caseSheet.scribe_transcript,
    bca_report: caseSheet.bca_report ?? null,
  });

  const sheetIdRef = React.useRef<string | undefined>(caseSheet.id);
  if (caseSheet.id) sheetIdRef.current = caseSheet.id;
  const inFlightSaveRef = React.useRef<Promise<string | undefined> | null>(null);

  const performSave = async (opts?: { silent?: boolean }): Promise<string | undefined> => {
    const silent = opts?.silent === true;
    try {
      setSaving(true);
      setAutosaveFailed(false);
      const caseSheetPayload: Record<string, any> = buildCaseSheetPayload();
      if (isFinalised && unlocked) {
        const { data: userData } = await supabase.auth.getUser();
        if (userData?.user?.id) {
          caseSheetPayload.signed_by = userData.user.id;
          caseSheetPayload.signed_at = new Date().toISOString();
        }
      }

      const existingId = sheetIdRef.current || caseSheet.id;
      let isNewSheet = false;
      if (existingId) {
        const { error } = await supabase
          .from('derma_case_sheets')
          .update(caseSheetPayload as any)
          .eq('id', existingId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from('derma_case_sheets')
          .insert(caseSheetPayload as any)
          .select()
          .single();
        if (error) throw error;
        if (data) {
          isNewSheet = true;
          sheetIdRef.current = data.id;
          onUpdate({ id: data.id, case_sheet_number: data.case_sheet_number });
        }
      }
      lastSavedSnapshotRef.current = JSON.stringify(caseSheetPayload);
      setLastSavedAt(new Date());
      setDirty(false);
      logCaseSheetEvent({
        caseSheetId: sheetIdRef.current,
        patientId,
        clinicId,
        eventType: isNewSheet ? 'created' : 'saved',
        details: { auto: silent, status: caseSheet.status || 'draft' },
      });
      if (!silent) toast.success('Case sheet saved');
      if (!silent && clinicId && patientId && caseSheet.follow_up_date) {
        const dueDate = caseSheet.follow_up_date.trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
          void supabase
            .from('patient_followups')
            .insert({
              clinic_id: clinicId,
              patient_id: patientId,
              appointment_id: appointmentId || null,
              due_date: dueDate,
              note: `Case sheet follow-up: ${caseSheet.primary_diagnosis || 'Consultation follow-up'}${caseSheet.follow_up_instructions ? ` — ${caseSheet.follow_up_instructions}` : ''}`,
              source: 'derma_case_sheet',
              source_ref: sheetIdRef.current || null,
              status: 'pending',
            })
            .then(({ error: fuError }) => {
              if (fuError) console.warn('Could not auto-create patient_followup:', fuError);
            });
        }
      }
      const sheetId = sheetIdRef.current;
      if (sheetId && (caseSheet.treatment_plan || caseSheet.procedures_planned) && !caseSheet.counselling_content) {
        supabase.functions
          .invoke('generate-counselling-content', {
            body: {
              case_sheet_id: sheetId,
              diagnosis: caseSheet.primary_diagnosis,
              treatment_plan: caseSheet.treatment_plan,
              procedures_planned: caseSheet.procedures_planned,
              patient_name: patientInfo.full_name,
            },
          })
          .then(({ data }) => {
            if (data?.counselling_content) {
              onUpdate({ counselling_content: data.counselling_content });
              toast.success('Counselling content generated');
            }
          })
          .catch(() => {});
      }
      return sheetIdRef.current;
    } catch (error: any) {
      if (silent) setAutosaveFailed(true);
      else toast.error(error.message || 'Failed to save');
      throw error;
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (opts?: { silent?: boolean }): Promise<string | undefined> => {
    if (locked) return undefined;
    if (inFlightSaveRef.current) {
      try {
        await inFlightSaveRef.current;
      } catch {
        // Prior save failed; proceed with fresh save attempt
      }
    }
    const pending = performSave(opts);
    inFlightSaveRef.current = pending;
    try {
      return await pending;
    } finally {
      if (inFlightSaveRef.current === pending) inFlightSaveRef.current = null;
    }
  };

  const handleSign = async () => {
    try {
      let sheetId = caseSheet.id || sheetIdRef.current;
      if (!sheetId) sheetId = await handleSave({ silent: true });
      if (!sheetId) throw new Error('Could not save the case sheet before signing');
      const { data: userData } = await supabase.auth.getUser();
      const signerId = userData?.user?.id ?? null;
      const signedAt = new Date().toISOString();
      const { error } = await supabase
        .from('derma_case_sheets')
        .update({ status: 'signed', signed_by: signerId, signed_at: signedAt } as any)
        .eq('id', sheetId);
      if (error) throw error;
      onUpdate({ status: 'signed', signed_by: signerId, signed_at: signedAt } as any);
      setUnlocked(false);
      logCaseSheetEvent({
        caseSheetId: sheetId,
        patientId,
        clinicId,
        eventType: 'signed',
        details: { status: 'signed' },
      });
      toast.success('Case sheet signed');
    } catch (error: any) {
      toast.error(error.message || 'Failed to sign');
    }
  };

  useEffect(() => {
    if (!caseSheet.id) return;
    logCaseSheetView({ caseSheetId: caseSheet.id, patientId, clinicId });
  }, [caseSheet.id, patientId, clinicId]);

  // Autosave ~2s after typing stops
  const saveRef = React.useRef(handleSave);
  saveRef.current = handleSave;
  const snapshot = JSON.stringify(buildCaseSheetPayload());
  const hasContent = Boolean(
    caseSheet.chief_complaint ||
      caseSheet.history_of_present_illness ||
      caseSheet.skin_examination ||
      caseSheet.general_examination ||
      caseSheet.primary_diagnosis ||
      caseSheet.treatment_plan ||
      caseSheet.follow_up_instructions ||
      (caseSheet as any).special_remarks,
  );

  useEffect(() => {
    if (lastSavedSnapshotRef.current === null) {
      lastSavedSnapshotRef.current = snapshot;
      return;
    }
    if (lastSavedSnapshotRef.current === snapshot) return;
    if (!caseSheet.id && !hasContent) return;
    if (locked) return;
    setDirty(true);
    const timer = setTimeout(() => {
      saveRef.current({ silent: true }).catch(() => {});
    }, 2000);
    return () => clearTimeout(timer);
  }, [snapshot, caseSheet.id, hasContent, locked]);

  const handleCloseSheet = async () => {
    if (!locked && (dirty || lastSavedSnapshotRef.current !== snapshot)) {
      try {
        await saveRef.current({ silent: true });
      } catch {
        toast.error('Could not save the case sheet — please try Save again');
        return;
      }
    }
    onClose?.();
  };

  const handleApplyAISummary = (data: {
    diagnosis: string;
    differentials: string[];
    findings: string;
    recommendations: string[];
    aiSummary: string;
    chiefComplaint?: string;
    historyOfPresentIllness?: string;
    treatmentPlan?: string;
    severityAssessment?: string;
  }) => {
    const updates: Partial<typeof caseSheet> = {
      primary_diagnosis: data.diagnosis || caseSheet.primary_diagnosis,
      differential_diagnoses:
        data.differentials.length > 0 ? data.differentials : caseSheet.differential_diagnoses,
      severity_assessment: data.severityAssessment || caseSheet.severity_assessment,
      skin_examination: data.findings
        ? `${caseSheet.skin_examination || ''}\n\n[AI Findings]: ${data.findings}`.trim()
        : caseSheet.skin_examination,
      chief_complaint: data.chiefComplaint || caseSheet.chief_complaint,
      history_of_present_illness:
        data.historyOfPresentIllness || caseSheet.history_of_present_illness,
      treatment_plan: data.treatmentPlan || caseSheet.treatment_plan,
      ai_report_summary: data.aiSummary
        ? { summary: data.aiSummary, generated_at: new Date().toISOString() }
        : caseSheet.ai_report_summary,
      ai_recommendations:
        data.recommendations.length > 0 ? data.recommendations : caseSheet.ai_recommendations,
    };
    onUpdate(updates);
  };

  const handlePrint = React.useCallback(async () => {
    const prev = document.title;
    const label = `Case Sheet ${caseSheet.case_sheet_number || ''} - ${patientInfo.full_name || ''}`.trim();
    document.title = label;
    let undoTranslate = () => {};
    const root = document.querySelector('.derm-print-root');
    const lang = getDocLanguage();
    if (root && lang !== 'en') {
      const t = toast.loading('Translating case sheet…');
      try {
        undoTranslate = await translateElement(root, lang);
      } catch (e: any) {
        toast.error(e?.message || 'Translation failed — printing in English');
      } finally {
        toast.dismiss(t);
      }
    }
    document.body.classList.add('printing-case-sheet');
    const restore = () => {
      document.title = prev;
      document.body.classList.remove('printing-case-sheet');
      undoTranslate();
      window.removeEventListener('afterprint', restore);
    };
    window.addEventListener('afterprint', restore);
    setTimeout(() => {
      document.body.classList.remove('printing-case-sheet');
    }, 6000);
    setTimeout(() => window.print(), 50);
  }, [caseSheet.case_sheet_number, patientInfo.full_name]);

  const handleDownloadPdf = React.useCallback(async () => {
    setIsDownloadingPdf(true);
    const toastId = toast.loading('Generating Case Sheet PDF…');
    try {
      const { downloadCaseSheetPdf } = await import('@/lib/casesheets/caseSheetPdf');
      await downloadCaseSheetPdf(caseSheet.case_sheet_number, patientInfo.full_name, clinicId);
      toast.success('Case sheet downloaded as PDF', { id: toastId });
    } catch (err: any) {
      console.warn('PDF generation failed, falling back to print dialog:', err);
      toast.dismiss(toastId);
      handlePrint();
    } finally {
      setIsDownloadingPdf(false);
    }
  }, [caseSheet.case_sheet_number, patientInfo.full_name, handlePrint, clinicId]);

  // Section status metadata for sidebar indicators & progress meter
  const scribeTabMap: Record<string, DermaSectionId> = {
    chief_complaint: 'notes',
    history_of_present_illness: 'notes',
    past_medical_history: 'notes',
    family_history: 'notes',
    social_history: 'notes',
    general_examination: 'objective',
    skin_examination: 'objective',
    primary_diagnosis: 'assessment',
    differential_diagnoses: 'assessment',
    treatment_plan: 'plan',
    patient_education: 'plan',
    follow_up_instructions: 'plan',
  };
  const liveSection = isRecording && scribeActiveSection ? scribeTabMap[scribeActiveSection] : null;
  const scoringCount = Object.keys(caseSheet.scoring_instruments || {}).length;

  const hasNotes = Boolean(
    caseSheet.chief_complaint?.trim() ||
      caseSheet.history_of_present_illness?.trim() ||
      caseSheet.past_medical_history?.trim(),
  );
  const hasObjective = Boolean(
    caseSheet.skin_examination?.trim() ||
      caseSheet.general_examination?.trim() ||
      Object.values(caseSheet.vital_signs || {}).some(Boolean) ||
      latestBca,
  );
  const hasAssessment = Boolean(
    caseSheet.primary_diagnosis?.trim() ||
      caseSheet.differential_diagnoses?.length ||
      caseSheet.severity_assessment?.trim() ||
      scoringCount > 0,
  );
  const hasPlan = Boolean(
    caseSheet.treatment_plan?.trim() ||
      caseSheet.patient_education?.trim() ||
      caseSheet.follow_up_date ||
      caseSheet.follow_up_instructions?.trim(),
  );

  const coreFlags = [hasNotes, hasObjective, hasAssessment, hasPlan];
  const completedCoreCount = coreFlags.filter(Boolean).length;

  const sectionMeta: Partial<Record<DermaSectionId, SectionStatusMeta>> = {
    overview: { hasData: true },
    notes: { hasData: hasNotes, isLive: liveSection === 'notes' },
    objective: { hasData: hasObjective, isLive: liveSection === 'objective' },
    assessment: {
      hasData: hasAssessment,
      isLive: liveSection === 'assessment',
      badgeCount: scoringCount > 0 ? scoringCount : undefined,
      badgeTone: 'success',
    },
    plan: { hasData: hasPlan, isLive: liveSection === 'plan' },
    rx: { hasData: Boolean(latestPrescription) },
    counselling: { hasData: Boolean(caseSheet.counselling_content) },
    diagnostics: {
      badgeCount: labCounts.pending > 0 ? labCounts.pending : labCounts.completed > 0 ? labCounts.completed : undefined,
      badgeTone: labCounts.pending > 0 ? 'warning' : 'success',
    },
  };

  const sectionConfig = DERMA_SECTIONS.find((s) => s.id === activeSection) || DERMA_SECTIONS[0];

  const fieldProps = {
    caseSheet,
    onUpdate,
    onUploadClick: handleUploadClick,
    onFilesDrop: handleSectionDrop,
    activeSection: scribeActiveSection,
    isTranscribing,
    isRecording,
    recordingDuration,
    onScribeClick: handleScribeClick,
  };

  return (
    <div className="h-full flex flex-col min-h-0 bg-background">
      {/* Unified Top Workspace Bar */}
      <DermaSheetTopBar
        patientInfo={patientInfo}
        patientAge={patientAge}
        caseSheetNumber={caseSheet.case_sheet_number}
        status={caseSheet.status || 'in_progress'}
        isFinalised={isFinalised}
        locked={locked}
        procedureName={procedureName}
        saving={saving}
        dirty={dirty}
        autosaveFailed={autosaveFailed}
        lastSavedAt={lastSavedAt}
        isDownloadingPdf={isDownloadingPdf}
        aiOpen={aiOpen}
        rightPanelOpen={aiOpen}
        primaryDiagnosis={caseSheet.primary_diagnosis}
        panelsLocked={panelsLocked}
        printingRx={printingRx}
        hasCaseSheetId={Boolean(caseSheet.id)}
        onOpenMobileNav={() => setMobileNavOpen(true)}
        onGoHome={onGoHome}
        onGoProfile={onGoProfile}
        onClose={onClose ? () => void handleCloseSheet() : undefined}
        onSave={() => void handleSave()}
        onSign={() => void handleSign()}
        onPrint={() => void handlePrint()}
        onDownloadPdf={() => void handleDownloadPdf()}
        onOpenQuickRx={() => setShowQuickRx(true)}
        onOpenLabOrder={() => setShowLabOrder(true)}
        onCapturePhoto={() => setShowCapturePhoto(true)}
        onToggleAI={onToggleAI}
        onToggleRightPanel={onToggleAI}
        onStartScribe={onStartConsultationScribe}
        onOpenShare={() => setShowShareModal(true)}
        onOpenHistory={onOpenHistory}
        onOpenIntake={onOpenIntake}
        onOpenPackageConsents={onOpenPackageConsents}
        onPrintLatestRx={onPrintLatestRx}
        onOpenVitals={() => setShowHeaderVitals(true)}
        onOpenBcaUpload={() => setShowHeaderBcaUpload(true)}
        onTogglePanelLock={togglePanelLock}
      />

      {locked && (
        <SignedSheetLockBar
          signedBy={signedById}
          signedAt={(caseSheet as any).signed_at}
          treatingDoctorId={(caseSheet as any).doctor_id ?? doctorId}
          signedByName={signedByName}
          onUnlocked={() => setUnlocked(true)}
        />
      )}

      {/* Workspace Body: Left Navigation & Vitals Rail + Center SOAP Canvas (+ 3rd Column Journey/AI on xl+) */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Desktop & Laptop Collapsible Sidebar (Vitals + SOAP Nav) */}
        <div className="hidden lg:flex h-full shrink-0">
          <DermaSheetSidebar
            activeSection={activeSection}
            onSelectSection={(sec) => handleNavigateSection(sec)}
            sectionMeta={sectionMeta}
            completedCoreCount={completedCoreCount}
            totalCoreCount={coreFlags.length}
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
            onOpenRecords={onToggleDocs}
            recordsOpen={docsOpen}
            onToggleShortcuts={onToggleShortcuts}
            vitalSigns={(caseSheet.vital_signs as Record<string, any>) || {}}
            onUpdateVitals={(patch) =>
              onUpdate({ vital_signs: { ...((caseSheet.vital_signs as any) || {}), ...patch } })
            }
            onOpenExtendedVitals={() => setShowHeaderVitals(true)}
            locked={locked}
          />
        </div>

        {/* Tablet & Mobile Navigation Drawer */}
        <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
          <SheetContent side="left" className="w-[290px] p-0 flex flex-col">
            <SheetHeader className="px-4 py-3 bg-[#0a0a0a] text-white border-b border-emerald-500/20 text-left">
              <SheetTitle className="text-sm font-semibold text-emerald-400">
                Vitals &amp; Case Sheet
              </SheetTitle>
            </SheetHeader>
            <div className="flex-1 min-h-0">
              <DermaSheetSidebar
                activeSection={activeSection}
                onSelectSection={(sec) => handleNavigateSection(sec)}
                sectionMeta={sectionMeta}
                completedCoreCount={completedCoreCount}
                totalCoreCount={coreFlags.length}
                collapsed={false}
                onToggleCollapse={() => {}}
                onOpenRecords={() => {
                  setMobileNavOpen(false);
                  onToggleDocs?.();
                }}
                recordsOpen={docsOpen}
                onToggleShortcuts={() => {
                  setMobileNavOpen(false);
                  onToggleShortcuts?.();
                }}
                vitalSigns={(caseSheet.vital_signs as Record<string, any>) || {}}
                onUpdateVitals={(patch) =>
                  onUpdate({ vital_signs: { ...((caseSheet.vital_signs as any) || {}), ...patch } })
                }
                onOpenExtendedVitals={() => {
                  setMobileNavOpen(false);
                  setShowHeaderVitals(true);
                }}
                locked={locked}
                inDrawer
              />
            </div>
          </SheetContent>
        </Sheet>

        {/* Main Scrollable Clinical Canvas */}
        <ScrollArea className="flex-1 min-h-0 bg-muted/20 dark:bg-background">
          <fieldset
            disabled={locked}
            className={cn(
              'min-w-0 w-full mx-auto px-3.5 sm:px-6 lg:px-8 pt-5 pb-24 md:py-7',
              activeSection === 'admin' && activeSubTab === 'billing' ? 'max-w-6xl' : 'max-w-4xl',
              locked && 'opacity-85',
            )}
          >
            {/* A. PATIENT OVERVIEW */}
            {activeSection === 'overview' && (
              <PatientOverviewSection
                patientId={patientId}
                patientInfo={patientInfo}
                patientAge={patientAge}
                caseSheet={caseSheet}
                createdByDoctorName={createdByDoctorName}
                procedureName={procedureName}
                procedureCategory={procedureCategory}
                appointmentId={appointmentId}
                tokenId={tokenId}
                clinicId={clinicId}
                locked={locked}
                questionnaireData={questionnaireData}
                questionnaireApplied={questionnaireApplied}
                onApplyQuestionnaire={applyQuestionnaire}
                onApplyAISummary={handleApplyAISummary}
                onUpdate={onUpdate}
                onNavigateSection={handleNavigateSection}
              />
            )}

            {/* B. CLINICAL NOTES */}
            {activeSection === 'notes' && (
              <div className="space-y-5">
                <ClinicalSectionHeader
                  title={sectionConfig.label}
                  description={sectionConfig.description}
                />

                {!eduTrigger.dismissed && eduTrigger.matched.length > 0 && (
                  <EducationAutoTriggerBanner
                    matched={eduTrigger.matched}
                    onSend={eduTrigger.sendContent}
                    onDismiss={() => eduTrigger.setDismissed(true)}
                    sending={eduTrigger.sending}
                  />
                )}

                <ClinicalFieldGroup
                  section="chief_complaint"
                  field="chief_complaint"
                  label="Chief Complaint"
                  description="Patient's primary reason for consultation and duration."
                  required
                  {...fieldProps}
                >
                  <Textarea
                    disableVoice
                    value={caseSheet.chief_complaint}
                    onChange={(e) => onUpdate({ chief_complaint: e.target.value })}
                    placeholder="e.g., Recurrent inflammatory acne over cheeks and forehead for 6 months..."
                    className="min-h-[84px] bg-background border-border/80 focus-visible:ring-2 focus-visible:ring-teal-600/20 focus-visible:border-teal-600/60"
                  />
                </ClinicalFieldGroup>

                <ClinicalFieldGroup
                  section="history_of_present_illness"
                  field="history_of_present_illness"
                  label="History of Present Illness"
                  description="Onset, progression, aggravating/relieving factors, and prior treatments."
                  {...fieldProps}
                >
                  <Textarea
                    disableVoice
                    value={caseSheet.history_of_present_illness}
                    onChange={(e) => onUpdate({ history_of_present_illness: e.target.value })}
                    placeholder="Describe chronological symptom progression, triggers, OTC or prescribed topicals tried..."
                    className="min-h-[130px] bg-background border-border/80 focus-visible:ring-2 focus-visible:ring-teal-600/20 focus-visible:border-teal-600/60"
                  />
                </ClinicalFieldGroup>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <ClinicalFieldGroup
                    section="past_medical_history"
                    field="past_medical_history"
                    label="Past Medical History"
                    description="Systemic conditions, surgeries, hospitalizations."
                    {...fieldProps}
                  >
                    <Textarea
                      disableVoice
                      value={caseSheet.past_medical_history}
                      onChange={(e) => onUpdate({ past_medical_history: e.target.value })}
                      placeholder="Diabetes, thyroid disorders, PCOS, prior dermatological procedures..."
                      className="min-h-[96px] bg-background border-border/80 focus-visible:ring-2 focus-visible:ring-teal-600/20 focus-visible:border-teal-600/60"
                    />
                  </ClinicalFieldGroup>

                  <ClinicalFieldGroup
                    section="family_history"
                    field="family_history"
                    label="Family History"
                    description="Hereditary skin, hair, or atopic conditions."
                    {...fieldProps}
                  >
                    <Textarea
                      disableVoice
                      value={caseSheet.family_history}
                      onChange={(e) => onUpdate({ family_history: e.target.value })}
                      placeholder="Family history of atopy, psoriasis, vitiligo, androgenetic alopecia..."
                      className="min-h-[96px] bg-background border-border/80 focus-visible:ring-2 focus-visible:ring-teal-600/20 focus-visible:border-teal-600/60"
                    />
                  </ClinicalFieldGroup>
                </div>

                <ClinicalFieldGroup
                  section="social_history"
                  field="social_history"
                  label="Social & Lifestyle History"
                  description="Occupation, sun exposure, skincare routine, smoking/alcohol, diet."
                  {...fieldProps}
                >
                  <Textarea
                    disableVoice
                    value={caseSheet.social_history}
                    onChange={(e) => onUpdate({ social_history: e.target.value })}
                    placeholder="Occupation, outdoor UV exposure, current cleanser/sunscreen, lifestyle factors..."
                    className="min-h-[84px] bg-background border-border/80 focus-visible:ring-2 focus-visible:ring-teal-600/20 focus-visible:border-teal-600/60"
                  />
                </ClinicalFieldGroup>

                <ClinicalFieldGroup
                  label="Special Remarks"
                  description="Doctor's private clinical observations — kept separate from diagnosis and printed before signature."
                  caseSheet={caseSheet}
                  onUpdate={onUpdate}
                  showTemplates={false}
                  showAttachments={false}
                  showScribe={false}
                >
                  <Textarea
                    disableVoice
                    value={(caseSheet as any).special_remarks || ''}
                    onChange={(e) => onUpdate({ special_remarks: e.target.value } as any)}
                    placeholder="e.g., Patient prefers fragrance-free formulations; anxious regarding laser procedures..."
                    className="min-h-[84px] bg-background border-border/80 focus-visible:ring-2 focus-visible:ring-teal-600/20 focus-visible:border-teal-600/60"
                  />
                </ClinicalFieldGroup>
              </div>
            )}

            {/* C. OBJECTIVE EXAMINATION */}
            {activeSection === 'objective' && (
              <div className="space-y-5">
                <ClinicalSectionHeader
                  title={sectionConfig.label}
                  description={sectionConfig.description}
                  activeSubTab={activeSubTab}
                  onSubTabChange={handleSubTabChange}
                  subTabs={[
                    { id: 'exam', label: 'Vitals & Examination' },
                    {
                      id: 'bca',
                      label: 'Body Composition (BCA)',
                      badgeCount: latestBca ? 1 : undefined,
                      badgeTone: 'success',
                    },
                  ]}
                />

                {activeSubTab === 'exam' && (
                  <div className="space-y-5">
                    {/* Vital Signs */}
                    <section className="rounded-xl border border-border/70 bg-card p-4 sm:p-5 space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h2 className="text-[13px] font-medium text-foreground flex items-center gap-2">
                            <Activity className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                            Vital Signs
                          </h2>
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            Baseline physiological measurements for this visit.
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setShowHeaderVitals(true)}
                          className="h-7 px-2.5 text-xs gap-1.5"
                        >
                          <HeartPulse className="h-3.5 w-3.5 text-muted-foreground" />
                          Extended Vitals
                        </Button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                        <VitalMetricCard
                          icon={<HeartPulse className="h-3.5 w-3.5" />}
                          label="BP"
                          value={(caseSheet.vital_signs as any)?.bp || ''}
                          onChange={(v) => onUpdate({ vital_signs: { ...caseSheet.vital_signs, bp: v } })}
                          placeholder="120/80"
                          unit="mmHg"
                          normal={(v) => {
                            const [s] = v.split('/').map(Number);
                            return s >= 90 && s <= 140;
                          }}
                        />
                        <VitalMetricCard
                          icon={<Heart className="h-3.5 w-3.5" />}
                          label="Pulse"
                          value={(caseSheet.vital_signs as any)?.pulse || ''}
                          onChange={(v) =>
                            onUpdate({ vital_signs: { ...caseSheet.vital_signs, pulse: v } })
                          }
                          placeholder="72"
                          unit="bpm"
                          normal={(v) => {
                            const n = Number(v);
                            return n >= 60 && n <= 100;
                          }}
                        />
                        <VitalMetricCard
                          icon={<Thermometer className="h-3.5 w-3.5" />}
                          label="Temp"
                          value={(caseSheet.vital_signs as any)?.temperature || ''}
                          onChange={(v) =>
                            onUpdate({ vital_signs: { ...caseSheet.vital_signs, temperature: v } })
                          }
                          placeholder="98.6"
                          unit="°F"
                          normal={(v) => {
                            const n = Number(v);
                            return n >= 97 && n <= 99.5;
                          }}
                        />
                        <VitalMetricCard
                          icon={<Wind className="h-3.5 w-3.5" />}
                          label="SpO₂"
                          value={(caseSheet.vital_signs as any)?.spo2 || ''}
                          onChange={(v) =>
                            onUpdate({ vital_signs: { ...caseSheet.vital_signs, spo2: v } })
                          }
                          placeholder="98"
                          unit="%"
                          normal={(v) => Number(v) >= 95}
                        />
                        <VitalMetricCard
                          icon={<Scale className="h-3.5 w-3.5" />}
                          label="Weight"
                          value={(caseSheet.vital_signs as any)?.weight || ''}
                          onChange={(v) =>
                            onUpdate({ vital_signs: { ...caseSheet.vital_signs, weight: v } })
                          }
                          placeholder="70"
                          unit="kg"
                          normal={() => true}
                        />
                        <VitalMetricCard
                          icon={<Activity className="h-3.5 w-3.5" />}
                          label="BMI"
                          value={(caseSheet.vital_signs as any)?.bmi || ''}
                          onChange={(v) =>
                            onUpdate({ vital_signs: { ...caseSheet.vital_signs, bmi: v } })
                          }
                          placeholder="22.5"
                          unit="kg/m²"
                          normal={(v) => {
                            const n = Number(v);
                            return n >= 18.5 && n <= 24.9;
                          }}
                        />
                      </div>
                    </section>

                    <ClinicalFieldGroup
                      section="general_examination"
                      field="general_examination"
                      label="General Examination"
                      description="General appearance, hydration, pallor, lymphadenopathy, systemic signs."
                      {...fieldProps}
                    >
                      <Textarea
                        disableVoice
                        value={caseSheet.general_examination}
                        onChange={(e) => onUpdate({ general_examination: e.target.value })}
                        placeholder="General condition stable, afebrile, no pallor or peripheral lymphadenopathy..."
                        className="min-h-[96px] bg-background border-border/80 focus-visible:ring-2 focus-visible:ring-teal-600/20 focus-visible:border-teal-600/60"
                      />
                    </ClinicalFieldGroup>

                    <ClinicalFieldGroup
                      section="skin_examination"
                      field="skin_examination"
                      label="Dermatological Examination"
                      description="Fitzpatrick skin type, lesion morphology, distribution, scalp/nail/mucosal findings."
                      {...fieldProps}
                    >
                      <Textarea
                        disableVoice
                        value={caseSheet.skin_examination}
                        onChange={(e) => onUpdate({ skin_examination: e.target.value })}
                        placeholder="Describe lesion type (macules, papules, plaques, comedones), symmetry, distribution, dermoscopy findings..."
                        className="min-h-[160px] bg-background border-border/80 focus-visible:ring-2 focus-visible:ring-teal-600/20 focus-visible:border-teal-600/60"
                      />
                    </ClinicalFieldGroup>
                  </div>
                )}

                {activeSubTab === 'bca' && (
                  <BcaReportCard
                    report={latestBca}
                    onChange={handleBcaCardChange}
                    onCapture={() => setShowBcaCapture(true)}
                    onReExtract={handleBcaReExtract}
                    onSyncVitals={handleBcaSyncVitals}
                    onOpenHistory={() => setShowBcaHistory(true)}
                    extracting={isExtractingBca}
                    uploading={isBcaUploading}
                  />
                )}
              </div>
            )}

            {/* D. ASSESSMENT */}
            {activeSection === 'assessment' && (
              <div className="space-y-5">
                <ClinicalSectionHeader
                  title={sectionConfig.label}
                  description={sectionConfig.description}
                  activeSubTab={activeSubTab}
                  onSubTabChange={handleSubTabChange}
                  subTabs={[
                    { id: 'diagnosis', label: 'Diagnosis & Severity' },
                    { id: 'bodymap', label: 'Body Map' },
                    {
                      id: 'scoring',
                      label: 'Clinical Scoring',
                      badgeCount: scoringCount > 0 ? scoringCount : undefined,
                      badgeTone: 'success',
                    },
                  ]}
                />

                {activeSubTab === 'diagnosis' && (
                  <div className="space-y-5">
                    <ClinicalFieldGroup
                      section="primary_diagnosis"
                      field="primary_diagnosis"
                      label="Primary Diagnosis"
                      description="Confirmed or working clinical diagnosis for this consultation."
                      required
                      {...fieldProps}
                    >
                      <Input
                        value={caseSheet.primary_diagnosis}
                        onChange={(e) => onUpdate({ primary_diagnosis: e.target.value })}
                        placeholder="e.g., Grade II Acne Vulgaris, Melasma, Atopic Dermatitis..."
                        className="min-h-[44px] lg:min-h-[40px] bg-background border-border/80 focus-visible:ring-2 focus-visible:ring-emerald-500/25 focus-visible:border-emerald-500"
                      />
                      {caseSheet.primary_diagnosis?.trim() && (
                        <div className="mt-3 rounded-xl bg-[#0a0a0a] border border-emerald-500/30 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-white">
                          <div className="flex items-center gap-2 text-xs min-w-0">
                            <Sparkles className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                            <span className="truncate">
                              Diagnosis-to-Drug Auto-fill ready for{' '}
                              <strong className="text-emerald-400">{caseSheet.primary_diagnosis}</strong>
                            </span>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => openQuickRx('template')}
                            className="min-h-[40px] lg:min-h-[30px] px-3 text-xs bg-emerald-500 hover:bg-emerald-400 text-[#0a0a0a] font-semibold rounded-lg shrink-0"
                          >
                            <Pill className="h-3.5 w-3.5 mr-1.5" />
                            Auto-fill Rx
                          </Button>
                        </div>
                      )}
                    </ClinicalFieldGroup>

                    <ClinicalFieldGroup
                      section="differential_diagnoses"
                      field="differential_diagnoses"
                      label="Differential Diagnoses"
                      description="Alternative possibilities to consider or rule out (one diagnosis per line)."
                      {...fieldProps}
                    >
                      <Textarea
                        disableVoice
                        value={caseSheet.differential_diagnoses?.join('\n') || ''}
                        onChange={(e) =>
                          onUpdate({
                            differential_diagnoses: e.target.value.split('\n').filter(Boolean),
                          })
                        }
                        placeholder="Enter one differential diagnosis per line..."
                        className="min-h-[96px] bg-background border-border/80 focus-visible:ring-2 focus-visible:ring-teal-600/20 focus-visible:border-teal-600/60"
                      />
                    </ClinicalFieldGroup>

                    <ClinicalFieldGroup
                      label="Severity & Clinical Assessment"
                      description="Overall disease severity, extent, and clinical impression."
                      caseSheet={caseSheet}
                      onUpdate={onUpdate}
                      showTemplates={false}
                      showAttachments={false}
                      showScribe={false}
                    >
                      <div className="flex flex-wrap gap-1.5 mb-2.5">
                        {['Mild', 'Moderate', 'Severe'].map((level) => {
                          const isSelected = caseSheet.severity_assessment
                            ?.toLowerCase()
                            .startsWith(level.toLowerCase());
                          return (
                            <Button
                              key={level}
                              type="button"
                              size="sm"
                              variant={isSelected ? 'secondary' : 'outline'}
                              onClick={() => onUpdate({ severity_assessment: level })}
                              className={cn(
                                'h-7 px-2.5 text-xs',
                                isSelected &&
                                  'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-200',
                              )}
                            >
                              {level}
                            </Button>
                          );
                        })}
                      </div>
                      <Textarea
                        disableVoice
                        value={caseSheet.severity_assessment}
                        onChange={(e) => onUpdate({ severity_assessment: e.target.value })}
                        placeholder="Mild / Moderate / Severe — add BSA %, inflammation grade, or clinical notes..."
                        className="min-h-[96px] bg-background border-border/80 focus-visible:ring-2 focus-visible:ring-teal-600/20 focus-visible:border-teal-600/60"
                      />
                    </ClinicalFieldGroup>
                  </div>
                )}

                {activeSubTab === 'bodymap' && (
                  <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5 shadow-xs">
                    <div className="mb-3">
                      <h2 className="text-sm font-semibold text-foreground">
                        Anatomical Body Map &amp; Stylus Canvas
                      </h2>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Tap exact regions to pin lesions or switch to Stylus Draw / iPad Canvas for full-bleed freehand annotation.
                      </p>
                    </div>
                    <BodyMapAnnotator
                      patientId={patientId}
                      doctorId={doctorId}
                      sessionId={sessionId}
                      sketches={(caseSheet.dermatological_findings as any)?.stylus_sketches}
                      onSaveSketch={(view, dataUrl) => {
                        const existing = (caseSheet.dermatological_findings as any) || {};
                        const nextSketches = { ...(existing.stylus_sketches || {}) };
                        if (dataUrl) nextSketches[view] = dataUrl;
                        else delete nextSketches[view];
                        onUpdate({
                          dermatological_findings: {
                            ...existing,
                            stylus_sketches: nextSketches,
                          },
                        });
                      }}
                    />
                  </div>
                )}

                {activeSubTab === 'scoring' && (
                  <div className="rounded-xl border border-border/70 bg-card p-4 sm:p-5 space-y-4">
                    <p className="text-xs text-muted-foreground">
                      Standardized dermatology scoring instruments (SCORAD, PASI, DLQI, MASI, IGA). Scores save directly with this case sheet and can be shared via WhatsApp.
                    </p>
                    <ScoringInstrumentPicker
                      value={caseSheet.scoring_instruments || {}}
                      onChange={(instruments) => onUpdate({ scoring_instruments: instruments })}
                      readOnly={locked}
                      patientName={patientInfo.full_name}
                      patientPhone={(patientInfo as any).phone}
                    />
                  </div>
                )}
              </div>
            )}

            {/* E. TREATMENT PLAN */}
            {activeSection === 'plan' && (
              <div className="space-y-5">
                <ClinicalSectionHeader
                  title={sectionConfig.label}
                  description={sectionConfig.description}
                  activeSubTab={activeSubTab}
                  onSubTabChange={handleSubTabChange}
                  subTabs={[
                    { id: 'treatment', label: 'Treatment & Follow-up' },
                    { id: 'plans', label: 'Structured Plans' },
                    { id: 'procedure', label: 'Procedure Log', hidden: !procedureSessionId },
                  ]}
                  actions={
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setShowQuickRx(true)}
                        className="h-8 text-xs gap-1.5"
                      >
                        <Pill className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                        Quick Rx
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setShowDigitalTwin(true)}
                        className="h-8 text-xs gap-1.5"
                      >
                        <ScanLine className="h-3.5 w-3.5 text-muted-foreground" />
                        Simulation
                      </Button>
                    </div>
                  }
                />

                {activeSubTab === 'treatment' && (
                  <div className="space-y-5">
                    <ClinicalFieldGroup
                      section="treatment_plan"
                      field="treatment_plan"
                      label="Treatment Plan & Recommendations"
                      description="Topical/oral regimens, in-clinic procedures, and skincare protocol."
                      required
                      {...fieldProps}
                    >
                      <Textarea
                        disableVoice
                        value={caseSheet.treatment_plan}
                        onChange={(e) => onUpdate({ treatment_plan: e.target.value })}
                        placeholder="Outline active medications, recommended procedures, session intervals, and maintenance regimen..."
                        className="min-h-[130px] bg-background border-border/80 focus-visible:ring-2 focus-visible:ring-teal-600/20 focus-visible:border-teal-600/60"
                      />
                    </ClinicalFieldGroup>

                    <ClinicalFieldGroup
                      section="patient_education"
                      field="patient_education"
                      label="Patient Education & Skincare Advice"
                      description="Sun protection, application technique, expected timeline, and precautions."
                      {...fieldProps}
                    >
                      <Textarea
                        disableVoice
                        value={caseSheet.patient_education}
                        onChange={(e) => onUpdate({ patient_education: e.target.value })}
                        placeholder="Sunscreen application instructions, gentle cleanser guidance, expected purging/pursuit timeline..."
                        className="min-h-[96px] bg-background border-border/80 focus-visible:ring-2 focus-visible:ring-teal-600/20 focus-visible:border-teal-600/60"
                      />
                    </ClinicalFieldGroup>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <ClinicalFieldGroup
                        label="Next Follow-up Date"
                        description="Creates a follow-up reminder when saved."
                        caseSheet={caseSheet}
                        onUpdate={onUpdate}
                        showTemplates={false}
                        showAttachments={false}
                        showScribe={false}
                      >
                        <Input
                          type="date"
                          value={caseSheet.follow_up_date || ''}
                          onChange={(e) => onUpdate({ follow_up_date: e.target.value })}
                          className="h-10 bg-background border-border/80 focus-visible:ring-2 focus-visible:ring-teal-600/20 focus-visible:border-teal-600/60"
                        />
                      </ClinicalFieldGroup>

                      <ClinicalFieldGroup
                        section="follow_up_instructions"
                        field="follow_up_instructions"
                        label="Follow-up Instructions"
                        description="When to return and red-flag symptoms."
                        {...fieldProps}
                      >
                        <Input
                          value={caseSheet.follow_up_instructions}
                          onChange={(e) => onUpdate({ follow_up_instructions: e.target.value })}
                          placeholder="Review in 4 weeks with progress photos; report irritation early..."
                          className="h-10 bg-background border-border/80 focus-visible:ring-2 focus-visible:ring-teal-600/20 focus-visible:border-teal-600/60"
                        />
                      </ClinicalFieldGroup>
                    </div>
                  </div>
                )}

                {activeSubTab === 'plans' && (
                  <div className="rounded-xl border border-border/70 bg-card p-4 sm:p-5">
                    <PatientTreatmentPlans
                      patientId={patientId}
                      patientName={patientInfo.full_name}
                      clinicId={clinicId}
                      doctorId={doctorId}
                    />
                  </div>
                )}

                {activeSubTab === 'procedure' && procedureSessionId && (
                  <div className="rounded-xl border border-border/70 bg-card overflow-hidden">
                    <ProcedureTab
                      patientId={patientId}
                      doctorId={doctorId}
                      userId={doctorId}
                      userRole="doctor"
                      procedureSessionId={procedureSessionId}
                      caseSheetId={caseSheet.id}
                      procedureId={procedureId}
                      procedureName={procedureName}
                      procedureCategory={procedureCategory}
                      clinicId={clinicId}
                    />
                  </div>
                )}
              </div>
            )}

            {/* F. PRESCRIPTIONS */}
            {activeSection === 'rx' && (
              <div className="space-y-5">
                <ClinicalSectionHeader
                  title={sectionConfig.label}
                  description={sectionConfig.description}
                  actions={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowScanRx(true)}
                      className="h-8 text-xs gap-1.5"
                    >
                      <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                      Scan Paper Rx
                    </Button>
                  }
                />

                <div className="rounded-xl border border-border/70 bg-card p-4 sm:p-5">
                  <RxTab
                    patientId={patientId}
                    patientName={patientInfo.full_name}
                    doctorId={doctorId}
                    sessionId={sessionId}
                    onOpenCreate={(mode) => openQuickRx(mode)}
                  />
                </div>
              </div>
            )}

            {/* G. COUNSELLING */}
            {activeSection === 'counselling' && (
              <div className="space-y-5">
                <ClinicalSectionHeader
                  title={sectionConfig.label}
                  description={sectionConfig.description}
                  activeSubTab={activeSubTab}
                  onSubTabChange={handleSubTabChange}
                  subTabs={[
                    { id: 'team', label: 'Patient Counselling' },
                    { id: 'ai', label: 'AI Counselling' },
                  ]}
                />

                {activeSubTab === 'team' && (
                  <div className="rounded-xl border border-border/70 bg-card p-4 sm:p-5">
                    <InlineCounsellingTool
                      patientId={patientId}
                      doctorId={doctorId}
                      clinicId={(caseSheet as any)?.clinic_id || clinicId}
                      caseSheetId={caseSheet?.id}
                      diagnosis={caseSheet.primary_diagnosis}
                      proceduresPlanned={
                        Array.isArray(caseSheet.procedures_planned)
                          ? caseSheet.procedures_planned
                              .map((p: any) => (typeof p === 'string' ? p : p.name))
                              .join(', ')
                          : ''
                      }
                      procedureId={procedureId}
                      procedureName={procedureName}
                    />
                  </div>
                )}

                {activeSubTab === 'ai' && (
                  <div className="rounded-xl border border-border/70 bg-card p-4 sm:p-5">
                    <CounsellingContentSection
                      caseSheetId={caseSheet?.id}
                      counsellingContent={caseSheet.counselling_content}
                      diagnosis={caseSheet.primary_diagnosis}
                      treatmentPlan={caseSheet.treatment_plan}
                      proceduresPlanned={
                        Array.isArray(caseSheet.procedures_planned)
                          ? caseSheet.procedures_planned
                              .map((p: any) => (typeof p === 'string' ? p : p.name))
                              .join(', ')
                          : ''
                      }
                      patientName={patientInfo.full_name}
                      onContentGenerated={(content) => onUpdate({ counselling_content: content })}
                    />
                  </div>
                )}
              </div>
            )}

            {/* H. DIAGNOSTICS & DOCUMENTS */}
            {activeSection === 'diagnostics' && (
              <div className="space-y-5">
                <ClinicalSectionHeader
                  title={sectionConfig.label}
                  description={sectionConfig.description}
                  activeSubTab={activeSubTab}
                  onSubTabChange={handleSubTabChange}
                  subTabs={[
                    {
                      id: 'lab',
                      label: 'Lab Reports',
                      badgeCount: labCounts.total > 0 ? labCounts.total : undefined,
                      badgeTone: labCounts.pending > 0 ? 'warning' : 'success',
                    },
                    { id: 'scans', label: 'Scans & Photos' },
                    { id: 'files', label: 'Patient Files' },
                  ]}
                  actions={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowLabOrder(true)}
                      className="h-8 text-xs gap-1.5"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Order Lab Test
                    </Button>
                  }
                />

                {activeSubTab === 'lab' && (
                  <div className="rounded-xl border border-border/70 bg-card p-4 sm:p-5">
                    {labCounts.total > 0 ? (
                      <LabResultsViewer
                        patientId={patientId}
                        caseSheetId={caseSheet.id}
                        sessionId={sessionId}
                      />
                    ) : (
                      <div className="py-10 text-center space-y-3">
                        <FlaskConical className="h-8 w-8 mx-auto text-muted-foreground/50" />
                        <div>
                          <p className="text-sm font-medium text-foreground">No lab orders for this case sheet</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Order blood panels, hormone profiles, or cultures directly from this visit.
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setShowLabOrder(true)}
                          className="gap-1.5 text-xs"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Order Lab Tests
                        </Button>
                      </div>
                    )}
                  </div>
                )}

                {activeSubTab === 'scans' && (
                  <div className="space-y-4">
                    <AIReportSummary
                      patientId={patientId}
                      caseSheet={caseSheet}
                      onApplyToSheet={handleApplyAISummary}
                    />
                    <div className="rounded-xl border border-border/70 bg-card p-4 sm:p-5">
                      <PreconsultPhotosPanel appointmentId={appointmentId} clinicId={clinicId} />
                      {!appointmentId && (
                        <p className="text-xs text-muted-foreground">
                          Pre-visit WhatsApp photos appear here when linked to an appointment. Use{' '}
                          <button
                            type="button"
                            onClick={onToggleDocs}
                            className="text-teal-700 dark:text-teal-400 underline underline-offset-2"
                          >
                            Patient Records
                          </button>{' '}
                          to browse all historical AI facial, hair, and targeted skin scans.
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {activeSubTab === 'files' && (
                  <div className="rounded-xl border border-border/70 bg-card p-4 sm:p-5">
                    <UploadedFilesTab patientId={patientId} />
                  </div>
                )}
              </div>
            )}

            {/* I. CONSENT & ADMINISTRATION */}
            {activeSection === 'admin' && (
              <div className="space-y-5">
                <ClinicalSectionHeader
                  title={sectionConfig.label}
                  description={sectionConfig.description}
                  activeSubTab={activeSubTab}
                  onSubTabChange={handleSubTabChange}
                  subTabs={[
                    { id: 'consent', label: 'Consent Forms' },
                    { id: 'billing', label: 'Billing' },
                    { id: 'questionnaires', label: 'Questionnaires' },
                    { id: 'templates', label: 'Clinic Templates' },
                  ]}
                  actions={
                    activeSubTab === 'consent' && onOpenPackageConsents ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={onOpenPackageConsents}
                        className="h-8 text-xs gap-1.5"
                      >
                        <FileSignature className="h-3.5 w-3.5 text-muted-foreground" />
                        Package Consents
                      </Button>
                    ) : undefined
                  }
                />

                {activeSubTab === 'consent' && (
                  <ConsentTab
                    patientId={patientId}
                    patientName={patientInfo.full_name}
                    doctorId={doctorId}
                    appointmentId={appointmentId || tokenId}
                    procedureSessionId={procedureSessionId}
                    procedureId={procedureId}
                    procedureName={procedureName}
                    clinicId={clinicId}
                  />
                )}

                {activeSubTab === 'billing' && (
                  <div className="rounded-xl border border-border/70 bg-card p-4 sm:p-5">
                    <PatientBillingSheet
                      patientId={patientId}
                      caseSheetId={caseSheet?.id}
                      clinicId={(caseSheet as any)?.clinic_id || clinicId}
                      inline
                    />
                  </div>
                )}

                {activeSubTab === 'questionnaires' && (
                  <ClinicQuestionnairesTab
                    clinicId={clinicId}
                    caseSheetId={caseSheet.id}
                    patientId={patientId}
                    procedureId={procedureId}
                  />
                )}

                {activeSubTab === 'templates' && (
                  <div className="rounded-xl border border-border/70 bg-card p-4 sm:p-5">
                    <ClinicTemplatesTab clinicId={clinicId} procedureId={procedureId} />
                  </div>
                )}
              </div>
            )}
          </fieldset>
        </ScrollArea>
      </div>

      {/* Mobile Bottom-Sheet Step Flow Bar (< 768px) */}
      {(() => {
        const currentIndex = Math.max(
          0,
          DERMA_SECTIONS.findIndex((s) => s.id === activeSection),
        );
        const prevSec = currentIndex > 0 ? DERMA_SECTIONS[currentIndex - 1] : null;
        const nextSec =
          currentIndex < DERMA_SECTIONS.length - 1 ? DERMA_SECTIONS[currentIndex + 1] : null;

        return (
          <>
            <div className="md:hidden shrink-0 bg-[#0a0a0a] text-white border-t border-emerald-500/25 px-2.5 py-2 flex items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!prevSec}
                onClick={() => prevSec && handleNavigateSection(prevSec.id)}
                className="min-h-[48px] px-3 border-white/15 bg-white/5 text-white hover:bg-white/10 rounded-xl disabled:opacity-35"
                aria-label="Previous step"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>

              <button
                type="button"
                onClick={() => setMobileStepOpen(true)}
                className="flex-1 min-w-0 min-h-[48px] rounded-xl bg-white/5 border border-emerald-500/30 px-3 py-1.5 flex items-center justify-between gap-2 text-left"
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                    Step {currentIndex + 1} of {DERMA_SECTIONS.length}
                  </div>
                  <div className="text-xs font-semibold text-white truncate">
                    {sectionConfig.label}
                  </div>
                </div>
                <Layers className="h-4 w-4 text-emerald-400 shrink-0" />
              </button>

              {nextSec ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleNavigateSection(nextSec.id)}
                  className="min-h-[48px] px-3.5 bg-emerald-500 hover:bg-emerald-400 text-[#0a0a0a] font-semibold rounded-xl"
                >
                  <span className="text-xs mr-1">Next</span>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  disabled={locked}
                  onClick={() => void handleSign()}
                  className="min-h-[48px] px-3.5 bg-emerald-500 hover:bg-emerald-400 text-[#0a0a0a] font-semibold rounded-xl"
                >
                  <Check className="h-4 w-4 mr-1" />
                  <span className="text-xs">Finish</span>
                </Button>
              )}
            </div>

            <Sheet open={mobileStepOpen} onOpenChange={setMobileStepOpen}>
              <SheetContent
                side="bottom"
                className="md:hidden rounded-t-2xl max-h-[85vh] flex flex-col p-0 overflow-hidden bg-card"
              >
                <SheetHeader className="px-4 py-3.5 bg-[#0a0a0a] text-white border-b border-emerald-500/25 text-left">
                  <SheetTitle className="text-sm font-semibold text-white flex items-center justify-between">
                    <span>DermaSheet Consultation Steps</span>
                    <span className="text-xs font-mono text-emerald-400">
                      {completedCoreCount}/{coreFlags.length} SOAP
                    </span>
                  </SheetTitle>
                </SheetHeader>

                {/* Mobile Quick Clinical Actions */}
                <div className="p-3 bg-muted/30 border-b border-border/60 grid grid-cols-2 gap-2 shrink-0">
                  {onStartConsultationScribe && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setMobileStepOpen(false);
                        onStartConsultationScribe();
                      }}
                      className="min-h-[48px] text-xs justify-start gap-2 border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 rounded-xl"
                    >
                      <Mic className="h-4 w-4 shrink-0" />
                      Voice Scribe
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    disabled={locked}
                    onClick={() => {
                      setMobileStepOpen(false);
                      setShowCapturePhoto(true);
                    }}
                    className="min-h-[48px] text-xs justify-start gap-2 rounded-xl"
                  >
                    <Camera className="h-4 w-4 text-emerald-600 shrink-0" />
                    Capture Photo
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setMobileStepOpen(false);
                      setShowQuickRx(true);
                    }}
                    className="min-h-[48px] text-xs justify-start gap-2 rounded-xl"
                  >
                    <Pill className="h-4 w-4 text-emerald-600 shrink-0" />
                    Prescribe Rx
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={locked || saving}
                    onClick={() => {
                      setMobileStepOpen(false);
                      void handleSave();
                    }}
                    className="min-h-[48px] text-xs justify-start gap-2 rounded-xl"
                  >
                    <Save className="h-4 w-4 text-emerald-600 shrink-0" />
                    Save Notes
                  </Button>
                </div>

                {/* All 9 Workflow Steps */}
                <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
                  {DERMA_SECTIONS.map((sec, idx) => {
                    const Icon = sec.icon;
                    const active = sec.id === activeSection;
                    const meta = sectionMeta[sec.id];
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => {
                          handleNavigateSection(sec.id);
                          setMobileStepOpen(false);
                        }}
                        className={cn(
                          'w-full min-h-[48px] rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 text-left border transition-colors',
                          active
                            ? 'bg-[#0a0a0a] text-white border-emerald-500/40'
                            : 'bg-background text-foreground border-border/70 hover:bg-muted/50',
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={cn(
                              'h-7 w-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0',
                              active
                                ? 'bg-emerald-500 text-[#0a0a0a]'
                                : 'bg-muted text-muted-foreground',
                            )}
                          >
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold truncate">{sec.label}</div>
                            <div
                              className={cn(
                                'text-[11px] truncate',
                                active ? 'text-white/65' : 'text-muted-foreground',
                              )}
                            >
                              {sec.description}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {meta?.hasData && (
                            <span className="h-2 w-2 rounded-full bg-emerald-500" />
                          )}
                          <Icon
                            className={cn(
                              'h-4 w-4',
                              active ? 'text-emerald-400' : 'text-muted-foreground',
                            )}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </SheetContent>
            </Sheet>
          </>
        );
      })()}

      {/* Preserved Modals & Dialogs */}
      <QuickPrescriptionDialog
        open={showQuickRx}
        onOpenChange={(o) => {
          setShowQuickRx(o);
          if (!o) setQuickRxInitialTab(undefined);
        }}
        patientId={patientId}
        patientName={patientInfo.full_name}
        doctorId={doctorId}
        sessionId={sessionId}
        diagnosisFromAnalysis={caseSheet.primary_diagnosis}
        clinicId={clinicId}
        initialTab={quickRxInitialTab}
        appointmentId={appointmentId}
        clinical={{
          vitals: (caseSheet.vital_signs as any) || {},
          assessment: caseSheet.severity_assessment || '',
          diagnosis: caseSheet.primary_diagnosis || '',
        }}
        onClinicalChange={(p) =>
          onUpdate({
            ...(p.vitals
              ? { vital_signs: { ...((caseSheet.vital_signs as any) || {}), ...p.vitals } }
              : {}),
            ...(p.assessment !== undefined ? { severity_assessment: p.assessment } : {}),
            ...(p.diagnosis !== undefined ? { primary_diagnosis: p.diagnosis } : {}),
          } as any)
        }
      />

      <PrescriptionPhotoUpload
        open={showScanRx}
        onClose={() => setShowScanRx(false)}
        patientId={patientId}
        doctorId={doctorId}
        sessionId={sessionId}
        caseSheetId={caseSheet.id}
      />

      <DocumentCaptureDialog
        open={showBcaCapture}
        onClose={() => setShowBcaCapture(false)}
        onCapture={handleBcaCapture}
        title="Capture / Upload BCA Report"
        allowPdf
      />

      <DocumentCaptureDialog
        open={showCapturePhoto}
        onClose={() => setShowCapturePhoto(false)}
        onCapture={handleClinicalPhotoCapture}
        title="Capture Clinical Lesion Photo"
        allowPdf={false}
      />

      <BcaHistoryDialog
        open={showBcaHistory}
        onClose={() => setShowBcaHistory(false)}
        patientId={patientId}
        patientName={patientInfo?.full_name}
      />

      <BcaUploadDialog
        open={showHeaderBcaUpload}
        onOpenChange={setShowHeaderBcaUpload}
        patientId={patientId}
        doctorId={doctorId}
        clinicId={clinicId}
        caseSheetId={caseSheet.id}
        sessionId={sessionId}
        appointmentId={tokenId}
      />

      <QuickVitalsDialog
        open={showHeaderVitals}
        onOpenChange={setShowHeaderVitals}
        mode="case_sheet"
        patientId={patientId}
        clinicId={clinicId}
        recordedBy={doctorId}
        appointmentId={tokenId}
        sessionId={sessionId}
        initialValues={(() => {
          const vs: any = caseSheet.vital_signs || {};
          const bp = typeof vs.bp === 'string' ? vs.bp.split('/') : [];
          return {
            bp_sys: bp[0] || '',
            bp_dia: bp[1] || '',
            pulse: vs.pulse || '',
            temperature: vs.temperature || '',
            spo2: vs.spo2 || '',
            respiratory_rate: vs.respiratory_rate || '',
            weight: vs.weight || '',
            height: vs.height || '',
            bmi: vs.bmi || '',
            notes: vs.notes || '',
          };
        })()}
        onSaveToCaseSheet={(vitals) => {
          const current = (caseSheet.vital_signs as any) || {};
          onUpdate({ vital_signs: { ...current, ...vitals } });
        }}
      />

      <LabOrderDialog
        open={showLabOrder}
        onOpenChange={setShowLabOrder}
        patientId={patientId}
        doctorId={doctorId}
        caseSheetId={caseSheet.id}
        sessionId={sessionId}
        clinicId={clinicId}
      />

      <DigitalTwinDialog
        open={showDigitalTwin}
        onOpenChange={setShowDigitalTwin}
        patientId={patientId}
        doctorId={doctorId}
        clinicId={clinicId}
      />

      {caseSheet.id && (
        <ManualReportShareModal
          analysisId={caseSheet.id}
          analysisType="case_sheet"
          patientId={patientId || patientInfo?.id}
          clinicId={clinicId}
          patientName={patientInfo.full_name}
          patientPhone={patientInfo.phone}
          open={showShareModal}
          onOpenChange={setShowShareModal}
          triggerButton={<span className="hidden" aria-hidden="true" />}
        />
      )}

      <input
        ref={sectionUploadInputRef}
        type="file"
        accept="image/*,application/pdf"
        className="hidden"
        onChange={handleSectionFile}
      />

      <CaseSheetPrintView
        caseSheet={caseSheet}
        patientInfo={patientInfo}
        patientAge={patientAge}
        doctorName={createdByDoctorName}
        clinicName={clinicName}
        clinicLogoUrl={clinicLogoUrl}
        clinicId={clinicId}
        watermarkSettings={watermarkSettings}
        bcaRows={bcaRowsForSheet as any}
        labCounts={labCounts as any}
        labOrders={printLabOrders}
        prescription={latestPrescription}
      />
    </div>
  );
});
