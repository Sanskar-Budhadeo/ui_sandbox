import React, { useState, useEffect, forwardRef, useImperativeHandle } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ConsentTab } from './ConsentTab';
import { ClinicTemplatesTab } from './ClinicTemplatesTab';
import { ClinicQuestionnairesTab } from './ClinicQuestionnairesTab';
import UploadedFilesTab from '@/components/patient-profile/tabs/UploadedFilesTab';

import { ScoringInstrumentPicker } from './scoring/ScoringInstrumentPicker';
import { supabase } from '@/integrations/supabase/client';
import { mapIntakeToSoap } from '@/doctor/utils/intakeToSoap';
import { logCaseSheetEvent, logCaseSheetView } from '@/doctor/lib/caseSheetEvents';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { RailTabItem } from './VerticalSoapRail';
import { BottomSoapNav } from './BottomSoapNav';
import { SignedSheetLockBar } from './SignedSheetLockBar';

import { AnimatedTabContent } from './AnimatedTabContent';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';
import { DocLanguageSelect } from '@/components/shared/DocLanguageSelect';
import { getDocLanguage, translateElement } from '@/lib/translation/documentTranslate';
import { WhatsAppShareButton } from './WhatsAppShareButton';
import { ManualReportShareModal } from '@/components/reports/ManualReportShareModal';
import { WatermarkLayer } from '@/lib/print/watermark';
import { useClinicWatermarkSettings } from '@/hooks/useClinicWatermarkSettings';
import { 
  Mic, 
  MicOff,
  Save, 
  FileText, 
  Pill, 
  Calendar,
  Stethoscope,
  ClipboardList,
  Heart,
  AlertTriangle,
  Sparkles,
  Check,
  Loader2,
  Square,
  FlaskConical,
  Scissors,
  Camera,
  Receipt,
  Users,
  ScanLine,
  Activity,
  Thermometer,
  HeartPulse,
  Wind,
  Download,
  Printer,
  Paperclip,
  Scale,
  ShieldCheck,
  Lock,
  Unlock,
  FolderOpen,
  MessageCircle,
  X,
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { SECTION_TEMPLATES } from './sectionTemplates';
import { SectionAttachments, SectionAttachmentCount, sectionAttachmentsQueryKey } from './SectionAttachments';
import { SectionDropZone } from './SectionDropZone';
import { BcaReportCard } from './BcaReportCard';
import { BcaHistoryDialog } from './BcaHistoryDialog';
import { BcaUploadDialog } from '@/doctor/components/shared/BcaUploadDialog';
import { QuickVitalsDialog } from '@/doctor/components/shared/QuickVitalsDialog';
import {
  useBcaReportsByCaseSheet, useUpdateBcaReport, type BcaReportRow,
} from '@/doctor/hooks/useBcaReports';
import { useQueryClient } from '@tanstack/react-query';
import { ProcedureTab } from './ProcedureTab';
import { PrescriptionPhotoUpload } from './PrescriptionPhotoUpload';
import { DocumentCaptureDialog } from './DocumentCaptureDialog';
import { useDocumentUpload } from '@/doctor/hooks/useDocumentUpload';
import { bcaSource } from '@/lib/storage/bcaSource';
import { CaseSheetData, PatientInfo } from './index';
import { CaseSheetPrintView, PrintLabOrder, PrintPrescription } from './CaseSheetPrintView';
import { QuickPrescriptionDialog } from '@/doctor/components/QuickPrescriptionDialog';
import { RxTab } from './RxTab';
import { AIReportSummary } from './AIReportSummary';
import { PreVisitAIIntakePanel } from './PreVisitAIIntakePanel';
import { SubmittedIntakeSummary } from './SubmittedIntakeSummary';
import { PreconsultPhotosPanel } from './PreconsultPhotosPanel';
import { useVoiceCaseSheet, ScribeSection } from '@/doctor/hooks/useVoiceCaseSheet';
import { usePanelLock } from '@/doctor/hooks/usePanelLock';
import { differenceInYears } from 'date-fns';
import { LabOrderDialog, LabResultsViewer, useLabOrderCounts } from '@/doctor/components/lab';
import { PatientTreatmentPlans } from '@/doctor/components/treatment-plans';
import { CollapsibleSection } from '@/components/ui/CollapsibleSection';
import { MapPin as MapPinIcon } from 'lucide-react';
import { BodyMapAnnotator } from '@/components/doctor/BodyMapAnnotator';
import { ClipboardList as TreatmentIcon } from 'lucide-react';
import { PatientBillingSheet } from '@/components/billing/PatientBillingSheet';
import { CounsellingContentSection } from './CounsellingContentSection';
import { InlineCounsellingTool } from './InlineCounsellingTool';
import { DigitalTwinDialog } from './DigitalTwinDialog';
import { useEducationAutoTrigger, EducationAutoTriggerBanner } from '@/doctor/components/education/EducationAutoTrigger';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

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
}

export interface CaseSheetEditorRef {
  save: () => Promise<void>;
  sign: () => Promise<void>;
  toggleVoiceScribe: () => void;
}

/** Accented section card wrapper */
const SectionCard: React.FC<{ children: React.ReactNode; className?: string; accentColor?: string }> = ({ children, className, accentColor = 'border-primary/30' }) => (
  <div className={cn(
    'relative rounded-lg border bg-card/50 backdrop-blur-[2px] p-4 transition-all duration-200',
    'border-l-[3px]',
    accentColor,
    className
  )}>
    {children}
  </div>
);

/** Accented label */
const AccentLabel: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <Label className={cn('border-l-2 border-primary/40 pl-2 text-sm font-medium', className)}>
    {children}
  </Label>
);

/** Vital sign input with icon */
const VitalInput: React.FC<{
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
    <div className="relative">
      <div className="flex items-center gap-1.5 mb-1">
        <span className="text-muted-foreground">{icon}</span>
        <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
        {isNormal !== undefined && (
          <span className={cn('h-1.5 w-1.5 rounded-full ml-auto', isNormal ? 'bg-scoring-excellent' : 'bg-scoring-average')} />
        )}
      </div>
      <div className="relative">
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="h-8 text-sm pr-8 bg-background/60 focus:bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all"
        />
        {unit && <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground/60">{unit}</span>}
      </div>
    </div>
  );
};

/**
 * Module-scope stable DropCard. We keep a single component identity for the
 * lifetime of the module so React never unmounts SectionDropZone (and the
 * Textareas inside) just because the parent re-rendered. The latest enabled
 * flag and drop handler are read from a ref populated by the parent on each
 * render — see `dropCardCtxRef` inside CaseSheetEditor.
 */
type DropCardCtx = { enabled: boolean; onFiles: (section: string, files: File[]) => void | Promise<void> };
const dropCardCtxRef: { current: DropCardCtx } = { current: { enabled: false, onFiles: () => {} } };
const stableDropCard: React.FC<{ section: string; label: string; accentColor?: string; className?: string; children: React.ReactNode }> = ({ section, label, accentColor, className, children }) => (
  <SectionDropZone section={section} sectionLabel={label} enabled={dropCardCtxRef.current.enabled} onFiles={dropCardCtxRef.current.onFiles}>
    <SectionCard accentColor={accentColor} className={className}>{children}</SectionCard>
  </SectionDropZone>
);

/** Module-scope ScribeButton: hoisted out of the render body so its
 * component identity is stable across renders (an inline component
 * expression defined inside CaseSheetEditor would get a fresh identity
 * every render, causing React to unmount/remount it and lose hook state,
 * which was the root cause of "Rendered more hooks than during the
 * previous render" when opening the prescription dialog). */
const ScribeButton: React.FC<{
  section: ScribeSection;
  className?: string;
  activeSection: ScribeSection | null;
  isTranscribing: boolean;
  isRecording: boolean;
  recordingDuration: number;
  onScribeClick: (section: ScribeSection) => void;
}> = ({ section, className, activeSection, isTranscribing, isRecording, recordingDuration, onScribeClick }) => {
  const isActive = activeSection === section;

  if (isTranscribing && isActive) {
    return (
      <Button variant="ghost" size="icon" className={cn('h-7 w-7', className)} disabled>
        <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
      </Button>
    );
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      className={cn('h-7 w-7 relative', className)}
      onClick={() => onScribeClick(section)}
    >
      {isActive && isRecording ? (
        <div className="relative">
          {/* Pulse ring for recording */}
          <motion.span
            className="absolute inset-0 rounded-full bg-destructive/20"
            animate={{ scale: [1, 1.8, 1], opacity: [0.6, 0, 0.6] }}
            transition={{ duration: 1.5, repeat: Infinity }}
          />
          <Square className="h-3.5 w-3.5 text-destructive fill-destructive relative z-10" />
          <span className="absolute -top-1.5 -right-2 text-[9px] text-destructive font-bold tabular-nums">
            {recordingDuration}s
          </span>
        </div>
      ) : (
        <Mic className={cn('h-3.5 w-3.5', isActive ? 'text-destructive' : 'text-muted-foreground hover:text-primary')} />
      )}
    </Button>
  );
};

/** Module-scope SectionToolbar (see ScribeButton comment above for why this
 * must not be defined inline inside CaseSheetEditor). Template picker +
 * upload chips for a SOAP section. */
const SectionToolbar: React.FC<{
  section: string;
  field: keyof CaseSheetData;
  caseSheet: CaseSheetData;
  onUpdate: (updates: Partial<CaseSheetData>) => void;
  onUploadClick: (section: string) => void;
}> = ({ section, field, caseSheet, onUpdate, onUploadClick }) => {
  const snippets = SECTION_TEMPLATES[section] || [];
  const insert = (snippet: string) => {
    const current = (caseSheet as any)[field];
    if (Array.isArray(current)) {
      onUpdate({ [field]: [...current, snippet] } as any);
    } else {
      const text = (current as string) || '';
      onUpdate({ [field]: text ? `${text}\n${snippet}` : snippet } as any);
    }
  };
  return (
    <div className="flex items-center gap-0.5">
      {snippets.length > 0 && (
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-1.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground hover:text-primary"
              title="Insert template"
            >
              <FileText className="h-3 w-3 mr-1" />Template
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-72 p-1.5" align="end">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground px-2 py-1">
              Quick templates
            </div>
            <div className="flex flex-col gap-0.5">
              {snippets.map((s, i) => (
                <button
                  key={i}
                  onClick={() => insert(s)}
                  className="text-left text-xs px-2 py-1.5 rounded hover:bg-muted/60 transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>
          </PopoverContent>
        </Popover>
      )}
      <Button
        variant="ghost"
        size="sm"
        className="h-6 px-1.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground hover:text-primary"
        title="Attach file to this section"
        onClick={() => onUploadClick(section)}
      >
        <Paperclip className="h-3 w-3 mr-1" />Upload
        <SectionAttachmentCount caseSheetId={caseSheet.id} section={section} />
      </Button>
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
}, ref) => {
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const { watermarkSettings, clinicName, clinicLogoUrl } = useClinicWatermarkSettings(clinicId);
  const [autosaveFailed, setAutosaveFailed] = useState(false);
  // A signed / completed sheet opens read-only; the treating doctor unlocks it with their password.
  const isFinalised = caseSheet.status === 'signed' || caseSheet.status === 'completed';
  const [unlocked, setUnlocked] = useState(false);
  const locked = isFinalised && !unlocked;
  const signedById = (caseSheet as any).signed_by as string | undefined;
  const { data: signedByName } = useQuery({
    queryKey: ['case-sheet-signed-by', signedById],
    enabled: Boolean(signedById),
    queryFn: async () => {
      const { data } = await supabase.from('profiles').select('full_name').eq('id', signedById!).maybeSingle();
      return data?.full_name ?? null;
    },
  });

  const lastSavedSnapshotRef = React.useRef<string | null>(null);
  const [internalShowQuickRx, setInternalShowQuickRx] = useState(false);
  const [quickRxInitialTab, setQuickRxInitialTab] = useState<'saved' | 'template' | 'ai' | 'voice' | 'manual' | undefined>(undefined);
  const [internalShowLabOrder, setInternalShowLabOrder] = useState(false);
  const sectionUploadInputRef = React.useRef<HTMLInputElement | null>(null);
  const [uploadSection, setUploadSection] = useState<string | null>(null);
  const [showScanRx, setShowScanRx] = useState(false);
  const [showBcaCapture, setShowBcaCapture] = useState(false);
  const [activeTab, setActiveTab] = useState('subjective');

  // Deep-link via ?tab=consent etc (once on mount)
  const [searchParams] = useSearchParams();
  useEffect(() => {
    const t = searchParams.get('tab');
    if (t) setActiveTab(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Notify parent when active tab changes
  React.useEffect(() => {
    onActiveTabChange?.(activeTab);
  }, [activeTab, onActiveTabChange]);
  const [showDigitalTwin, setShowDigitalTwin] = useState(false);
  const [questionnaireData, setQuestionnaireData] = useState<any>(null);
  const [questionnaireApplied, setQuestionnaireApplied] = useState(false);

  // Intake answers flow straight into Subjective (only fills empty fields; never overwrites clinician notes)
  const applyQuestionnaire = () => {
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
                    if (soap.chief_complaint && !caseSheet.chief_complaint && !updates.chief_complaint) updates.chief_complaint = soap.chief_complaint;
                    if (soap.history_of_present_illness && !caseSheet.history_of_present_illness && !updates.history_of_present_illness) updates.history_of_present_illness = soap.history_of_present_illness;
                    if (soap.past_medical_history && !caseSheet.past_medical_history && !updates.past_medical_history) updates.past_medical_history = soap.past_medical_history;
                    if (soap.family_history && !caseSheet.family_history && !updates.family_history) updates.family_history = soap.family_history;
                    if (soap.social_history && !caseSheet.social_history && !updates.social_history) updates.social_history = soap.social_history;
                  }
                  if (!sections && responses?.chief_complaint && !caseSheet.chief_complaint && !updates.chief_complaint) updates.chief_complaint = String(responses.chief_complaint);
                  if (Object.keys(updates).length > 0) onUpdate(updates);
                  setQuestionnaireApplied(true);
  };
  useEffect(() => {
    if (questionnaireData?.status === 'submitted' && !questionnaireApplied && !locked) applyQuestionnaire();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionnaireData?.id, questionnaireData?.status]);
  const labCounts = useLabOrderCounts(patientId, caseSheet.id);
  const { locked: panelsLocked, toggle: togglePanelLock } = usePanelLock();
  const { uploadDocument, isUploading: isBcaUploading } = useDocumentUpload();
  const queryClient = useQueryClient();

  // Education auto-trigger
  const eduTrigger = useEducationAutoTrigger({
    clinicId,
    patientId,
    caseSheetId: caseSheet.id,
    primaryDiagnosis: caseSheet.primary_diagnosis || undefined,
    proceduresPlanned: Array.isArray(caseSheet.procedures_planned) ? caseSheet.procedures_planned.join(', ') : (caseSheet.procedures_planned || undefined),
  });

  const [isExtractingBca, setIsExtractingBca] = useState(false);
  const [showBcaHistory, setShowBcaHistory] = useState(false);
  const [showHeaderBcaUpload, setShowHeaderBcaUpload] = useState(false);
  const [showHeaderVitals, setShowHeaderVitals] = useState(false);
  const [isSendingWhatsApp, setIsSendingWhatsApp] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  // Load BCA reports linked to this case sheet (latest first)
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
          ...await bcaSource(fileUrl),
          file_type: fileType,
        },
      });
      if (error) throw error;
      if (data?.report) {
        toast.success('BCA report extracted');
      }
    } catch (e: any) {
      console.error('BCA extraction failed', e);
      toast.error(e?.message || 'BCA extraction failed');
    } finally {
      setIsExtractingBca(false);
      // refresh list either way (the row was inserted with placeholder status)
      queryClient.invalidateQueries({ queryKey: ['bca_reports', 'case_sheet', caseSheet.id] });
      queryClient.invalidateQueries({ queryKey: ['bca_reports', 'patient', patientId] });
    }
  };

  const handleBcaCapture = async (file: File) => {
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const result = await uploadDocument(file, {
      patientId, doctorId, sessionId, caseSheetId: caseSheet.id, clinicId,
    }, 'bca_report');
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


  // Use external state if provided, otherwise use internal
  // Whether these are controlled (external) or uncontrolled (internal) is
  // decided once, on mount, and never re-evaluated afterwards. Re-deriving
  // this every render from `externalShowQuickRx !== undefined` let a parent
  // that starts with the prop `undefined` and later passes a real boolean
  // flip the source of truth mid-lifetime, which is a classic contributor to
  // "Rendered more hooks than during the previous render" once combined with
  // any conditional hook usage further down the tree.
  const isQuickRxControlledRef = React.useRef(externalShowQuickRx !== undefined);
  const isLabOrderControlledRef = React.useRef(externalShowLabOrder !== undefined);

  const showQuickRx = isQuickRxControlledRef.current ? (externalShowQuickRx ?? false) : internalShowQuickRx;
  const setShowQuickRx = isQuickRxControlledRef.current ? (externalSetShowQuickRx ?? setInternalShowQuickRx) : setInternalShowQuickRx;
  const showLabOrder = isLabOrderControlledRef.current ? (externalShowLabOrder ?? false) : internalShowLabOrder;
  const setShowLabOrder = isLabOrderControlledRef.current ? (externalSetShowLabOrder ?? setInternalShowLabOrder) : setInternalShowLabOrder;

  const openQuickRx = React.useCallback((mode?: 'saved' | 'template' | 'ai' | 'voice' | 'manual') => {
    // 'manual' maps to template tab (user can build via empty fields). Others pass through.
    setQuickRxInitialTab(mode);
    setShowQuickRx(true);
  }, [setShowQuickRx]);

  // Latest prescription for print + Rx tab
  const [latestPrescription, setLatestPrescription] = useState<PrintPrescription | null>(null);
  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!patientId || !doctorId) return;
      const { data } = await supabase
        .from('prescriptions')
        .select('id, prescription_number, created_at, source_type, medications, procedures, prescription_html, session_id, prescription_metadata')
        .eq('patient_id', patientId)
        .eq('doctor_id', doctorId)
        .order('created_at', { ascending: false })
        .limit(10);
      if (cancelled || !data) return;
      const rows = data as any[];
      const raw = (sessionId && rows.find((r) => r.session_id === sessionId)) || rows[0] || null;
      if (!raw) { setLatestPrescription(null); return; }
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
    return () => { cancelled = true; };
  }, [patientId, doctorId, sessionId, showQuickRx]);

  // Lab orders for print
  const [printLabOrders, setPrintLabOrders] = useState<PrintLabOrder[]>([]);
  React.useEffect(() => {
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
    return () => { cancelled = true; };
  }, [patientId, caseSheet.id, labCounts.total]);


  const patientAge = patientInfo.birth_date 
    ? differenceInYears(new Date(), new Date(patientInfo.birth_date))
    : null;

  // Never populate a different visit's intake into this appointment.
  React.useEffect(() => {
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
        if (data && !cancelled) {
          setQuestionnaireData(data);
        }
      } catch {}
    };
    checkQuestionnaire();
    const refresh = () => { if (document.visibilityState === 'visible') void checkQuestionnaire(); };
    const poll = setInterval(refresh, 15000);
    document.addEventListener('visibilitychange', refresh);
    return () => { cancelled = true; clearInterval(poll); document.removeEventListener('visibilitychange', refresh); };
  }, [appointmentId, tokenId, patientId, clinicId]);

  // Voice scribe integration
  const { 
    state: scribeState, 
    activeSection, 
    recordingDuration,
    startRecording, 
    stopRecording,
    cancelRecording,
    isRecording,
    isTranscribing
  } = useVoiceCaseSheet({
    onTranscription: (section, text) => {
      const currentValue = (caseSheet as any)[section] || '';
      const newValue = currentValue ? `${currentValue}\n${text}` : text;
      onUpdate({ [section]: newValue });
    },
    onError: (error) => {
      toast.error(error);
    }
  });

  // NOTE: no deps array — handleSave/handleSign close over the latest `caseSheet`
  // prop on every render. With a stale deps array the ref would keep pointing at
  // the first render's closure, so the Consultation Scribe "Apply" would save the
  // pre-scribe case sheet and drop the freshly merged fields.
  useImperativeHandle(ref, () => ({
    save: async () => { await handleSave(); },
    sign: handleSign,
    toggleVoiceScribe: () => {
      const section: ScribeSection = 'chief_complaint';
      if (isRecording) {
        stopRecording();
      } else {
        startRecording(section);
      }
    }
  }));

  const handleScribeClick = (section: ScribeSection) => {
    if (isRecording && activeSection === section) {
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
      await uploadDocument(file, { patientId, doctorId, sessionId, caseSheetId: caseSheet.id, clinicId }, `case_sheet_${uploadSection}`);
      queryClient.invalidateQueries({ queryKey: sectionAttachmentsQueryKey(caseSheet.id, uploadSection) });
      toast.success(`Attached to ${uploadSection.replace(/_/g, ' ')}`);
    } catch (err) {
      toast.error('Upload failed');
    } finally {
      setUploadSection(null);
    }
  };

  const handleSectionDrop = async (section: string, files: File[]) => {
    if (!caseSheet.id) {
      toast.error('Save the case sheet first before attaching files');
      return;
    }
    for (const file of files) {
      try {
        await uploadDocument(file, { patientId, doctorId, sessionId, caseSheetId: caseSheet.id, clinicId }, `case_sheet_${section}`);
        queryClient.invalidateQueries({ queryKey: sectionAttachmentsQueryKey(caseSheet.id, section) });
        toast.success(`Attached ${file.name}`);
      } catch {
        toast.error(`Failed to upload ${file.name}`);
      }
    }
  };

  // Stabilize DropCard identity across renders to prevent the SectionDropZone
  // (and the Textarea children inside it) from unmounting on every keystroke,
  // which was stealing focus from the inputs. We use a ref to access the
  // latest enabled/onFiles without redefining the component each render.
  dropCardCtxRef.current = { enabled: !!caseSheet.id, onFiles: handleSectionDrop };
  const DropCard = stableDropCard;

  const buildCaseSheetPayload = () => ({
    patient_id: patientId, doctor_id: doctorId, clinic_id: clinicId || null,
    token_id: tokenId || null, session_id: sessionId || null,
    visit_type: caseSheet.visit_type, chief_complaint: caseSheet.chief_complaint,
    history_of_present_illness: caseSheet.history_of_present_illness,
    past_medical_history: caseSheet.past_medical_history, family_history: caseSheet.family_history,
    social_history: caseSheet.social_history, review_of_systems: caseSheet.review_of_systems,
    vital_signs: caseSheet.vital_signs, general_examination: caseSheet.general_examination,
    skin_examination: caseSheet.skin_examination, dermatological_findings: caseSheet.dermatological_findings,
    primary_diagnosis: caseSheet.primary_diagnosis, differential_diagnoses: caseSheet.differential_diagnoses,
    icd_codes: caseSheet.icd_codes, severity_assessment: caseSheet.severity_assessment,
    scoring_instruments: caseSheet.scoring_instruments || null, treatment_plan: caseSheet.treatment_plan,
    procedures_planned: caseSheet.procedures_planned, medications_prescribed: caseSheet.medications_prescribed,
    investigations_ordered: caseSheet.investigations_ordered, patient_education: caseSheet.patient_education,
    follow_up_date: caseSheet.follow_up_date, follow_up_instructions: caseSheet.follow_up_instructions,
    special_remarks: (caseSheet as any).special_remarks ?? null,
    ai_report_summary: caseSheet.ai_report_summary, ai_diagnosis_summary: caseSheet.ai_diagnosis_summary,
    ai_recommendations: caseSheet.ai_recommendations, status: caseSheet.status,
    scribe_transcript: caseSheet.scribe_transcript,
    bca_report: caseSheet.bca_report ?? null,
  });

  // Tracks the real row id even before React state has caught up, so a second
  // save (manual or autosave) can never insert a duplicate row.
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
        // Re-signed in the name of the doctor who reopened and edited it.
        const { data: userData } = await supabase.auth.getUser();
        if (userData?.user?.id) {
          caseSheetPayload.signed_by = userData.user.id;
          caseSheetPayload.signed_at = new Date().toISOString();
        }
      }

      const existingId = sheetIdRef.current || caseSheet.id;
      let isNewSheet = false;
      if (existingId) {
        const { error } = await supabase.from('derma_case_sheets').update(caseSheetPayload as any).eq('id', existingId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.from('derma_case_sheets').insert(caseSheetPayload as any).select().single();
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
        supabase.functions.invoke('generate-counselling-content', {
          body: { case_sheet_id: sheetId, diagnosis: caseSheet.primary_diagnosis, treatment_plan: caseSheet.treatment_plan, procedures_planned: caseSheet.procedures_planned, patient_name: patientInfo.full_name }
        }).then(({ data }) => {
          if (data?.counselling_content) { onUpdate({ counselling_content: data.counselling_content }); toast.success('Counselling content generated'); }
        }).catch(() => {});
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
    if (locked) return undefined; // a signed sheet is read-only until unlocked
    // Serialise saves: wait for any in-flight save so the row id is known first.
    if (inFlightSaveRef.current) {
      try { await inFlightSaveRef.current; } catch { /* the caller below reports its own failure */ }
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

  // Records that this sheet was opened (once per sheet per browser session).
  useEffect(() => {
    if (!caseSheet.id) return;
    logCaseSheetView({ caseSheetId: caseSheet.id, patientId, clinicId });
  }, [caseSheet.id, patientId, clinicId]);


  // ---- Autosave -------------------------------------------------------------
  // Every edit is persisted automatically ~2s after typing stops, so a case
  // sheet is never lost because the doctor forgot to press Save.
  const saveRef = React.useRef(handleSave);
  saveRef.current = handleSave;
  const snapshot = JSON.stringify(buildCaseSheetPayload());
  const hasContent = Boolean(
    caseSheet.chief_complaint || caseSheet.history_of_present_illness || caseSheet.skin_examination ||
    caseSheet.general_examination || caseSheet.primary_diagnosis || caseSheet.treatment_plan ||
    caseSheet.follow_up_instructions
  );

  useEffect(() => {
    if (lastSavedSnapshotRef.current === null) {
      // First render: treat whatever came from the DB as already saved.
      lastSavedSnapshotRef.current = snapshot;
      return;
    }
    if (lastSavedSnapshotRef.current === snapshot) return;
    if (!caseSheet.id && !hasContent) return;
    if (locked) return; // never autosave a signed sheet
    setDirty(true);
    const timer = setTimeout(() => {
      saveRef.current({ silent: true }).catch(() => {});
    }, 2000);
    return () => clearTimeout(timer);
  }, [snapshot, caseSheet.id, hasContent, locked]);

  const handleCloseSheet = async () => {
    if (!locked && (dirty || lastSavedSnapshotRef.current !== snapshot)) {

      try { await saveRef.current({ silent: true }); } catch { /* keep the sheet open on failure */ 
        toast.error('Could not save the case sheet — please try Save again');
        return;
      }
    }
    onClose?.();
  };



  const handleApplyAISummary = (data: {
    diagnosis: string; differentials: string[]; findings: string; recommendations: string[];
    aiSummary: string; chiefComplaint?: string; historyOfPresentIllness?: string;
    treatmentPlan?: string; severityAssessment?: string;
  }) => {
    const updates: Partial<typeof caseSheet> = {
      primary_diagnosis: data.diagnosis || caseSheet.primary_diagnosis,
      differential_diagnoses: data.differentials.length > 0 ? data.differentials : caseSheet.differential_diagnoses,
      severity_assessment: data.severityAssessment || caseSheet.severity_assessment,
      skin_examination: data.findings ? `${caseSheet.skin_examination || ''}\n\n[AI Findings]: ${data.findings}`.trim() : caseSheet.skin_examination,
      chief_complaint: data.chiefComplaint || caseSheet.chief_complaint,
      history_of_present_illness: data.historyOfPresentIllness || caseSheet.history_of_present_illness,
      treatment_plan: data.treatmentPlan || caseSheet.treatment_plan,
      ai_report_summary: data.aiSummary ? { summary: data.aiSummary, generated_at: new Date().toISOString() } : caseSheet.ai_report_summary,
      ai_recommendations: data.recommendations.length > 0 ? data.recommendations : caseSheet.ai_recommendations,
    };
    onUpdate(updates);
  };

  // Tab accent colors
  const tabAccentMap: Record<string, string> = {
    subjective: 'border-l-primary/40',
    objective: 'border-l-category-skin/40',
    assessment: 'border-l-category-medicine/40',
    plan: 'border-l-scoring-good/40',
  };
  const currentAccent = tabAccentMap[activeTab] || 'border-l-primary/30';

  const handlePrint = React.useCallback(async () => {
    const prev = document.title;
    const label = `Case Sheet ${caseSheet.case_sheet_number || ''} - ${patientInfo.full_name || ''}`.trim();
    document.title = label;
    let undoTranslate = () => {};
    const root = document.querySelector('.derm-print-root');
    const lang = getDocLanguage();
    if (root && lang !== 'en') {
      const t = toast.loading('Translating case sheet…');
      try { undoTranslate = await translateElement(root, lang); }
      catch (e: any) { toast.error(e?.message || 'Translation failed — printing in English'); }
      finally { toast.dismiss(t); }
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

  const handleWhatsAppShare = React.useCallback(async () => {
    if (!patientInfo.phone?.trim()) {
      toast.error('Patient has no phone number on file');
      return;
    }
    setIsSendingWhatsApp(true);
    const toastId = toast.loading('Sending Case Sheet PDF via WhatsApp…');
    try {
      const { sendCaseSheetOnWhatsApp, shortWhatsAppReason } = await import('@/lib/casesheets/caseSheetPdf');
      const cs: any = caseSheet;
      const lines: string[] = [
        `Hi ${patientInfo.full_name}, here is your case sheet${cs.case_sheet_number ? ` (#${cs.case_sheet_number})` : ''} from your consultation on ${new Date(cs.created_at || Date.now()).toLocaleDateString('en-IN')}.`,
      ];
      if (createdByDoctorName) lines.push(`Doctor: Dr. ${String(createdByDoctorName).replace(/^Dr\.?\s*/i, '')}`);
      if (cs.chief_complaint) lines.push(`Complaint: ${cs.chief_complaint}`);
      if (cs.primary_diagnosis) lines.push(`Diagnosis: ${cs.primary_diagnosis}`);
      const meds = (latestPrescription?.medications || []).map((m: any) =>
        [m.name || m.medicine_name || m.brand_name, m.dosage || m.strength, m.frequency, m.duration].filter(Boolean).join(' · ')).filter(Boolean);
      if (meds.length) lines.push('', 'Medicines:', ...meds.map((m: any, i: number) => `${i + 1}. ${m}`));
      if (latestPrescription?.instructions) lines.push('', `Instructions: ${latestPrescription.instructions}`);
      if (cs.treatment_plan) lines.push('', `Plan: ${cs.treatment_plan}`);
      if (cs.follow_up_date) lines.push(`Follow-up: ${new Date(cs.follow_up_date).toLocaleDateString('en-IN')}${cs.follow_up_instructions ? ` — ${cs.follow_up_instructions}` : ''}`);
      lines.push('', 'Please find your complete Case Sheet attached as a PDF.');
      const summaryText = lines.join('\n');

      const res = await sendCaseSheetOnWhatsApp({
        caseSheetId: caseSheet.id,
        caseSheetNumber: caseSheet.case_sheet_number,
        patientPhone: patientInfo.phone,
        patientName: patientInfo.full_name,
        doctorName: createdByDoctorName,
        clinicId,
        summaryText,
      });

      if (res.whatsAppSent) {
        toast.success('Case sheet PDF sent on WhatsApp', { id: toastId });
      } else {
        toast.error(`WhatsApp: ${shortWhatsAppReason(res.whatsAppError)}`, { id: toastId });
      }
    } catch (err: any) {
      console.error('WhatsApp send error:', err);
      toast.error(err?.message || 'Failed to send WhatsApp message', { id: toastId });
    } finally {
      setIsSendingWhatsApp(false);
    }
  }, [caseSheet, patientInfo.phone, patientInfo.full_name, createdByDoctorName, latestPrescription, clinicId]);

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

  return (
    <div className="h-full flex flex-col relative">
      {/* Patient summary bar — compact single row */}
      <div className="border-b bg-card px-4 py-1.5 flex items-center gap-2 flex-nowrap overflow-hidden">
        {/* Identity */}
        <div className="flex items-center gap-2 min-w-0">
          <Avatar className="h-7 w-7 shrink-0">
            {patientInfo.avatar_url && (
              <AvatarImage src={patientInfo.avatar_url} alt={patientInfo.full_name} />
            )}
            <AvatarFallback className="bg-primary/10 text-primary text-[10px] font-medium">
              {patientInfo.full_name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-semibold text-sm truncate">{patientInfo.full_name}</span>
            {patientAge !== null && <span className="text-xs text-muted-foreground">{patientAge}y</span>}
            {patientInfo.gender && <span className="text-xs text-muted-foreground">·{patientInfo.gender}</span>}
            {caseSheet.case_sheet_number && (
              <Badge variant="outline" className="text-[10px] h-[18px] px-1.5">{caseSheet.case_sheet_number}</Badge>
            )}
            {procedureName && (
              <Badge variant="secondary" className="text-[10px] h-[18px] px-1.5 bg-primary/10 text-primary">
                <Scissors className="h-3 w-3 mr-0.5" />{procedureName}
              </Badge>
            )}
          </div>
        </div>

        {/* Allergies & conditions */}
        {(patientInfo.allergies?.length > 0 || patientInfo.medical_conditions?.length > 0) && (
          <div className="flex flex-wrap gap-1 min-w-0">
            {patientInfo.allergies?.map((allergy, i) => (
              <Badge key={`a-${i}`} variant="destructive" className="text-[10px] h-[18px] px-1.5">
                <AlertTriangle className="h-3 w-3 mr-0.5" />{allergy}
              </Badge>
            ))}
            {patientInfo.medical_conditions?.map((condition, i) => (
              <Badge key={`c-${i}`} variant="secondary" className="text-[10px] h-[18px] px-1.5">
                <Heart className="h-3 w-3 mr-0.5" />{condition}
              </Badge>
            ))}
          </div>
        )}

        {/* Icon-only action buttons */}
        <div className="ml-auto flex items-center gap-0.5 shrink-0">
          {onStartConsultationScribe && (
            <Button
              variant="default" size="sm"
              onClick={onStartConsultationScribe}
              title="Voice Scribe (Ctrl+M)"
              className="h-9 px-3 gap-1.5 bg-scoring-excellent hover:bg-scoring-excellent/90 text-white shadow-md hover:shadow-lg transition-all rounded-full font-semibold"
            >
              <Mic className="h-4 w-4" />
              <span className="text-xs">Scribe</span>
            </Button>
          )}
          <Button
            variant="ghost" size="icon"
            onClick={togglePanelLock}
            title={panelsLocked ? 'Side panels locked — click to unlock auto open/close' : 'Lock side panels (stops auto open/close)'}
            className={cn(
              'h-7 w-7',
              panelsLocked && 'bg-scoring-average/10 text-scoring-average hover:bg-scoring-average/20'
            )}
          >
            {panelsLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
          </Button>
          <Button
            variant="ghost" size="icon"
            onClick={() => setShowHeaderBcaUpload(true)}
            title="Upload BCA Report"
            className="h-7 w-7"
          >
            <Scale className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost" size="icon"
            onClick={() => setShowHeaderVitals(true)}
            title="Capture Vitals"
            className="h-7 w-7 text-scoring-poor hover:bg-scoring-poor/10"
          >
            <HeartPulse className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost" size="icon"
            onClick={() => setShowLabOrder(true)}
            title="Lab Tests (Ctrl+L)"
            className="h-7 w-7"
          >
            <FlaskConical className="h-3.5 w-3.5" />
          </Button>
          <DocLanguageSelect className="mx-1" />
          <ManualReportShareModal
            analysisId={caseSheet.id}
            analysisType="case_sheet"
            patientId={patientId || patientInfo?.id}
            clinicId={clinicId}
            patientName={patientInfo.full_name}
            patientPhone={patientInfo.phone}
            variant="ghost"
            size="icon"
            iconOnly
            className="h-7 w-7 text-scoring-excellent hover:bg-scoring-excellent/10"
          />
          <Button
            variant="ghost"
            size="icon"
            onClick={handleDownloadPdf}
            disabled={isDownloadingPdf}
            title="Download Case Sheet as PDF"
            className="h-7 w-7"
          >
            {isDownloadingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
          </Button>
          <Button
            variant="ghost" size="icon"
            onClick={() => handlePrint()}
            title="Print"
            className="h-7 w-7"
          >
            <Printer className="h-3.5 w-3.5" />
          </Button>

          {/* Save status */}
          <span
            className={cn(
              'ml-1 hidden sm:inline text-[10px] font-medium whitespace-nowrap',
              autosaveFailed ? 'text-destructive' : saving || dirty ? 'text-scoring-average' : 'text-muted-foreground'
            )}
            title={autosaveFailed ? 'Automatic saving failed — use Save' : undefined}
          >
            {autosaveFailed
              ? 'Not saved'
              : saving
                ? 'Saving…'
                : dirty
                  ? 'Saving shortly…'
                  : lastSavedAt
                    ? `Saved ${lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                    : 'Saved'}
          </span>

          {onClose && (
            <Button
              variant="ghost" size="icon"
              onClick={() => { void handleCloseSheet(); }}
              title="Save & close case sheet"
              className="h-7 w-7 ml-1 text-muted-foreground hover:text-destructive"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {locked && (
        <SignedSheetLockBar
          signedBy={signedById}
          signedAt={(caseSheet as any).signed_at}
          treatingDoctorId={(caseSheet as any).doctor_id ?? doctorId}
          signedByName={signedByName}
          onUnlocked={() => setUnlocked(true)}
        />
      )}

      {/* Vitals mini-strip (read-only feel, full edit in Objective tab) */}

      <div className="hidden md:flex items-center gap-4 border-b bg-muted/20 px-4 py-1 text-xs">
        <div className="flex items-center gap-1.5">
          <HeartPulse className="h-3.5 w-3.5 text-scoring-poor" />
          <span className="text-muted-foreground">BP</span>
          <span className="font-medium tabular-nums">{(caseSheet.vital_signs as any)?.bp || '—'}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Activity className="h-3.5 w-3.5 text-scoring-good" />
          <span className="text-muted-foreground">Pulse</span>
          <span className="font-medium tabular-nums">{(caseSheet.vital_signs as any)?.pulse || '—'}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Thermometer className="h-3.5 w-3.5 text-scoring-average" />
          <span className="text-muted-foreground">Temp</span>
          <span className="font-medium tabular-nums">{(caseSheet.vital_signs as any)?.temperature || '—'}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Wind className="h-3.5 w-3.5 text-scoring-excellent" />
          <span className="text-muted-foreground">SpO₂</span>
          <span className="font-medium tabular-nums">{(caseSheet.vital_signs as any)?.spo2 || '—'}</span>
        </div>
        {createdByDoctorName && (
          <span className="text-[11px] text-muted-foreground truncate">· Dr. {createdByDoctorName}</span>
        )}
        <Button
          variant="ghost" size="sm"
          className="ml-auto h-6 px-2 text-[11px] text-primary hover:bg-primary/10"
          onClick={() => setActiveTab('objective')}
        >
          Edit in Objective →
        </Button>
      </div>

      {/* AI Report Summary — slim chip strip */}
      <div className="border-b bg-card/60 px-3 py-2">
        <AIReportSummary patientId={patientId} caseSheet={caseSheet} onApplyToSheet={handleApplyAISummary} />
        
        {questionnaireData && !questionnaireApplied && (
          <div className="mt-2 p-3 rounded-lg bg-scoring-excellent/10 border border-scoring-excellent/30">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-medium text-scoring-excellent">
                <ClipboardList className="h-4 w-4" />
                Pre-visit questionnaire available
              </div>
              <Button
                size="sm" variant="outline"
                className="text-xs border-scoring-excellent/40 text-scoring-excellent hover:bg-scoring-excellent/10"
                onClick={applyQuestionnaire}
              >
                <Sparkles className="h-3 w-3 mr-1" />
                Auto-populate SOAP
              </Button>
            </div>
          </div>
        )}
        
        {questionnaireApplied && (
          <div className="mt-2 p-2 rounded-lg bg-scoring-excellent/5 border border-scoring-excellent/20">
            <div className="flex items-center gap-2 text-xs text-scoring-excellent">
              <Check className="h-3 w-3" />
              Questionnaire data applied to SOAP notes
            </div>
          </div>
        )}

        {questionnaireData && <SubmittedIntakeSummary intake={questionnaireData} />}
        <PreconsultPhotosPanel appointmentId={appointmentId} clinicId={clinicId} />
        <PreVisitAIIntakePanel appointmentId={appointmentId || tokenId} />
        
        {caseSheet.ai_diagnosis_summary && !caseSheet.ai_report_summary && (
          <div className="mt-2 p-3 rounded-lg bg-primary/5 border border-primary/20">
            <div className="flex items-center gap-2 text-sm font-medium text-primary">
              <Sparkles className="h-4 w-4" />
              AI Summary
            </div>
            <p className="text-sm mt-1 text-muted-foreground">{caseSheet.ai_diagnosis_summary}</p>
          </div>
        )}
      </div>

      {/* SOAP Workspace — full-screen content + fixed bottom workflow nav */}
      <div className="flex-1 flex flex-col min-h-0 bg-background">
        {/* Map active scribe section → SOAP tab for live status */}


        <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <ScrollArea className="flex-1 min-h-0">
          <fieldset disabled={locked} className={cn('min-w-0 min-h-0', locked && 'opacity-80')}>
          <AnimatedTabContent tabKey={activeTab} className="p-4 space-y-4">

            {/* Subjective */}
            {activeTab === 'subjective' && (
              <>
                {!eduTrigger.dismissed && eduTrigger.matched.length > 0 && (
                  <EducationAutoTriggerBanner
                    matched={eduTrigger.matched}
                    onSend={eduTrigger.sendContent}
                    onDismiss={() => eduTrigger.setDismissed(true)}
                    sending={eduTrigger.sending}
                  />
                )}
                <DropCard section="chief_complaint" label="Chief Complaint" accentColor={currentAccent}>
                  <div className="flex items-center justify-between mb-2">
                    <AccentLabel>Chief Complaint</AccentLabel>
                    <div className="flex items-center gap-1"><SectionToolbar section="chief_complaint" field="chief_complaint" caseSheet={caseSheet} onUpdate={onUpdate} onUploadClick={handleUploadClick} /><ScribeButton section="chief_complaint" activeSection={activeSection} isTranscribing={isTranscribing} isRecording={isRecording} recordingDuration={recordingDuration} onScribeClick={handleScribeClick} /></div>
                  </div>
                  <Textarea disableVoice
                    value={caseSheet.chief_complaint}
                    onChange={(e) => onUpdate({ chief_complaint: e.target.value })}
                    placeholder="Patient's main reason for visit… 🎤 Use voice scribe to dictate"
                    className="bg-background/60 focus:bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary/50 focus:scale-[1.002] transition-all duration-200"
                  />
                  <SectionAttachments caseSheetId={caseSheet.id} section="chief_complaint" />
                </DropCard>
                <DropCard section="history_of_present_illness" label="History of Present Illness" accentColor={currentAccent}>
                  <div className="flex items-center justify-between mb-2">
                    <AccentLabel>History of Present Illness</AccentLabel>
                    <div className="flex items-center gap-1"><SectionToolbar section="history_of_present_illness" field="history_of_present_illness" caseSheet={caseSheet} onUpdate={onUpdate} onUploadClick={handleUploadClick} /><ScribeButton section="history_of_present_illness" activeSection={activeSection} isTranscribing={isTranscribing} isRecording={isRecording} recordingDuration={recordingDuration} onScribeClick={handleScribeClick} /></div>
                  </div>
                  <Textarea disableVoice
                    value={caseSheet.history_of_present_illness}
                    onChange={(e) => onUpdate({ history_of_present_illness: e.target.value })}
                    placeholder="Detailed history of current condition…"
                    className="min-h-[100px] bg-background/60 focus:bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary/50 focus:scale-[1.002] transition-all duration-200"
                  />
                  <SectionAttachments caseSheetId={caseSheet.id} section="history_of_present_illness" />
                </DropCard>
                <div className="grid grid-cols-2 gap-3">
                  <DropCard section="past_medical_history" label="Past Medical History" accentColor={currentAccent}>
                    <div className="flex items-center justify-between mb-2">
                      <AccentLabel>Past Medical History</AccentLabel>
                      <div className="flex items-center gap-1"><SectionToolbar section="past_medical_history" field="past_medical_history" caseSheet={caseSheet} onUpdate={onUpdate} onUploadClick={handleUploadClick} /><ScribeButton section="past_medical_history" activeSection={activeSection} isTranscribing={isTranscribing} isRecording={isRecording} recordingDuration={recordingDuration} onScribeClick={handleScribeClick} /></div>
                    </div>
                    <Textarea disableVoice
                      value={caseSheet.past_medical_history}
                      onChange={(e) => onUpdate({ past_medical_history: e.target.value })}
                      placeholder="Previous conditions, surgeries…"
                      className="bg-background/60 focus:bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all duration-200"
                    />
                    <SectionAttachments caseSheetId={caseSheet.id} section="past_medical_history" />
                  </DropCard>
                  <DropCard section="family_history" label="Family History" accentColor={currentAccent}>
                    <div className="flex items-center justify-between mb-2">
                      <AccentLabel>Family History</AccentLabel>
                      <div className="flex items-center gap-1"><SectionToolbar section="family_history" field="family_history" caseSheet={caseSheet} onUpdate={onUpdate} onUploadClick={handleUploadClick} /><ScribeButton section="family_history" activeSection={activeSection} isTranscribing={isTranscribing} isRecording={isRecording} recordingDuration={recordingDuration} onScribeClick={handleScribeClick} /></div>
                    </div>
                    <Textarea disableVoice
                      value={caseSheet.family_history}
                      onChange={(e) => onUpdate({ family_history: e.target.value })}
                      placeholder="Relevant family medical history…"
                      className="bg-background/60 focus:bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all duration-200"
                    />
                    <SectionAttachments caseSheetId={caseSheet.id} section="family_history" />
                  </DropCard>
                </div>
                <DropCard section="social_history" label="Social History" accentColor={currentAccent}>
                  <div className="flex items-center justify-between mb-2">
                    <AccentLabel>Social History</AccentLabel>
                    <div className="flex items-center gap-1"><SectionToolbar section="social_history" field="social_history" caseSheet={caseSheet} onUpdate={onUpdate} onUploadClick={handleUploadClick} /><ScribeButton section="social_history" activeSection={activeSection} isTranscribing={isTranscribing} isRecording={isRecording} recordingDuration={recordingDuration} onScribeClick={handleScribeClick} /></div>
                  </div>
                  <Textarea disableVoice
                    value={caseSheet.social_history}
                    onChange={(e) => onUpdate({ social_history: e.target.value })}
                    placeholder="Occupation, lifestyle factors…"
                    className="bg-background/60 focus:bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all duration-200"
                  />
                  <SectionAttachments caseSheetId={caseSheet.id} section="social_history" />
                </DropCard>
              </>
            )}

            {/* Objective */}
            {activeTab === 'objective' && (
              <>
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

                {/* Redesigned Vital Signs */}
                <SectionCard accentColor="border-l-category-skin/40">
                  <div className="flex items-center gap-2 mb-3">
                    <Activity className="h-4 w-4 text-category-skin" />
                    <span className="text-sm font-semibold">Vital Signs</span>
                  </div>
                  <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
                    <VitalInput
                      icon={<HeartPulse className="h-3.5 w-3.5" />}
                      label="BP"
                      value={(caseSheet.vital_signs as any)?.bp || ''}
                      onChange={(v) => onUpdate({ vital_signs: { ...caseSheet.vital_signs, bp: v } })}
                      placeholder="120/80"
                      unit="mmHg"
                      normal={(v) => { const [s] = v.split('/').map(Number); return s >= 90 && s <= 140; }}
                    />
                    <VitalInput
                      icon={<Heart className="h-3.5 w-3.5" />}
                      label="Pulse"
                      value={(caseSheet.vital_signs as any)?.pulse || ''}
                      onChange={(v) => onUpdate({ vital_signs: { ...caseSheet.vital_signs, pulse: v } })}
                      placeholder="72"
                      unit="bpm"
                      normal={(v) => { const n = Number(v); return n >= 60 && n <= 100; }}
                    />
                    <VitalInput
                      icon={<Thermometer className="h-3.5 w-3.5" />}
                      label="Temp"
                      value={(caseSheet.vital_signs as any)?.temperature || ''}
                      onChange={(v) => onUpdate({ vital_signs: { ...caseSheet.vital_signs, temperature: v } })}
                      placeholder="98.6"
                      unit="°F"
                      normal={(v) => { const n = Number(v); return n >= 97 && n <= 99.5; }}
                    />
                    <VitalInput
                      icon={<Wind className="h-3.5 w-3.5" />}
                      label="SpO2"
                      value={(caseSheet.vital_signs as any)?.spo2 || ''}
                      onChange={(v) => onUpdate({ vital_signs: { ...caseSheet.vital_signs, spo2: v } })}
                      placeholder="98"
                      unit="%"
                      normal={(v) => Number(v) >= 95}
                    />
                    <VitalInput
                      icon={<Scale className="h-3.5 w-3.5" />}
                      label="Weight"
                      value={(caseSheet.vital_signs as any)?.weight || ''}
                      onChange={(v) => onUpdate({ vital_signs: { ...caseSheet.vital_signs, weight: v } })}
                      placeholder="70"
                      unit="kg"
                      normal={() => true}
                    />
                    <VitalInput
                      icon={<Activity className="h-3.5 w-3.5" />}
                      label="BMI"
                      value={(caseSheet.vital_signs as any)?.bmi || ''}
                      onChange={(v) => onUpdate({ vital_signs: { ...caseSheet.vital_signs, bmi: v } })}
                      placeholder="22.5"
                      unit="kg/m²"
                      normal={(v) => { const n = Number(v); return n >= 18.5 && n <= 24.9; }}
                    />
                  </div>
                </SectionCard>

                <DropCard section="general_examination" label="General Examination" accentColor="border-l-category-skin/40">
                  <div className="flex items-center justify-between mb-2">
                    <AccentLabel>General Examination</AccentLabel>
                    <div className="flex items-center gap-1"><SectionToolbar section="general_examination" field="general_examination" caseSheet={caseSheet} onUpdate={onUpdate} onUploadClick={handleUploadClick} /><ScribeButton section="general_examination" activeSection={activeSection} isTranscribing={isTranscribing} isRecording={isRecording} recordingDuration={recordingDuration} onScribeClick={handleScribeClick} /></div>
                  </div>
                  <Textarea disableVoice
                    value={caseSheet.general_examination}
                    onChange={(e) => onUpdate({ general_examination: e.target.value })}
                    placeholder="General appearance, consciousness, build…"
                    className="bg-background/60 focus:bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all duration-200"
                  />
                  <SectionAttachments caseSheetId={caseSheet.id} section="general_examination" />
                </DropCard>

                <DropCard section="skin_examination" label="Dermatological Examination" accentColor="border-l-category-skin/40">
                  <div className="flex items-center justify-between mb-2">
                    <AccentLabel>Dermatological Examination</AccentLabel>
                    <div className="flex items-center gap-1"><SectionToolbar section="skin_examination" field="skin_examination" caseSheet={caseSheet} onUpdate={onUpdate} onUploadClick={handleUploadClick} /><ScribeButton section="skin_examination" activeSection={activeSection} isTranscribing={isTranscribing} isRecording={isRecording} recordingDuration={recordingDuration} onScribeClick={handleScribeClick} /></div>
                  </div>
                  <Textarea disableVoice
                    value={caseSheet.skin_examination}
                    onChange={(e) => onUpdate({ skin_examination: e.target.value })}
                    placeholder="Detailed skin examination findings…"
                    className="min-h-[150px] bg-background/60 focus:bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all duration-200"
                  />
                  <SectionAttachments caseSheetId={caseSheet.id} section="skin_examination" />
                </DropCard>
              </>
            )}

            {/* Assessment */}
            {activeTab === 'assessment' && (
              <>
                <CollapsibleSection
                  title="Body Diagram"
                  icon={<MapPinIcon className="h-5 w-5 text-primary" />}
                  description="Tap the exact spot on the body, face, scalp, fingers or toes to cross-mark it"
                  defaultExpanded={true}
                >
                  <BodyMapAnnotator patientId={patientId} doctorId={doctorId} sessionId={sessionId} />
                </CollapsibleSection>

                <DropCard section="primary_diagnosis" label="Primary Diagnosis" accentColor="border-l-category-medicine/40">
                  <div className="flex items-center justify-between mb-2">
                    <AccentLabel>Primary Diagnosis</AccentLabel>
                    <div className="flex items-center gap-1"><SectionToolbar section="primary_diagnosis" field="primary_diagnosis" caseSheet={caseSheet} onUpdate={onUpdate} onUploadClick={handleUploadClick} /><ScribeButton section="primary_diagnosis" activeSection={activeSection} isTranscribing={isTranscribing} isRecording={isRecording} recordingDuration={recordingDuration} onScribeClick={handleScribeClick} /></div>
                  </div>
                  <Input
                    value={caseSheet.primary_diagnosis}
                    onChange={(e) => onUpdate({ primary_diagnosis: e.target.value })}
                    placeholder="Main diagnosis…"
                    className="bg-background/60 focus:bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all duration-200"
                  />
                  <SectionAttachments caseSheetId={caseSheet.id} section="primary_diagnosis" />
                </DropCard>

                <DropCard section="differential_diagnoses" label="Differential Diagnoses" accentColor="border-l-category-medicine/40">
                  <div className="flex items-center justify-between mb-2">
                    <AccentLabel>Differential Diagnoses</AccentLabel>
                    <div className="flex items-center gap-1"><SectionToolbar section="differential_diagnoses" field="differential_diagnoses" caseSheet={caseSheet} onUpdate={onUpdate} onUploadClick={handleUploadClick} /><ScribeButton section="differential_diagnoses" activeSection={activeSection} isTranscribing={isTranscribing} isRecording={isRecording} recordingDuration={recordingDuration} onScribeClick={handleScribeClick} /></div>
                  </div>
                  <Textarea disableVoice
                    value={caseSheet.differential_diagnoses?.join('\n') || ''}
                    onChange={(e) => onUpdate({ differential_diagnoses: e.target.value.split('\n').filter(Boolean) })}
                    placeholder="One diagnosis per line…"
                    className="bg-background/60 focus:bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all duration-200"
                  />
                  <SectionAttachments caseSheetId={caseSheet.id} section="differential_diagnoses" />
                </DropCard>

                <SectionCard accentColor="border-l-category-medicine/40">
                  <AccentLabel>Severity Assessment</AccentLabel>
                  <Textarea disableVoice
                    value={caseSheet.severity_assessment}
                    onChange={(e) => onUpdate({ severity_assessment: e.target.value })}
                    placeholder="Mild / Moderate / Severe — with details…"
                    className="mt-2 bg-background/60 focus:bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all duration-200"
                  />
                </SectionCard>
              </>
            )}

            {/* Scoring — dedicated tab for clinical scoring instruments */}
            {activeTab === 'scoring' && (
              <>
                <div className="rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-xs text-muted-foreground">
                  Standardized dermatology scoring instruments — SCORAD, PASI, DLQI, MASI, IGA. Scores are stored with the case sheet and can be shared with the patient via WhatsApp.
                </div>
                <ScoringInstrumentPicker
                  value={caseSheet.scoring_instruments || {}}
                  onChange={(instruments) => onUpdate({ scoring_instruments: instruments })}
                  readOnly={caseSheet.status === 'signed'}
                  patientName={patientInfo.full_name}
                  patientPhone={(patientInfo as any).phone}
                />
              </>
            )}

            {/* Plan */}
            {activeTab === 'plan' && (
              <>
                {/* Floating action buttons */}
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => setShowQuickRx(true)} className="gap-1.5 border-primary/30 hover:bg-primary/5">
                    <Pill className="h-3 w-3 text-primary" /> Quick Rx
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setShowScanRx(true)} className="gap-1.5 border-primary/30 hover:bg-primary/5">
                    <FileText className="h-3 w-3 text-primary" /> Scan Rx
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setShowDigitalTwin(true)} className="gap-1.5 border-primary/30 hover:bg-primary/5">
                    <ScanLine className="h-3 w-3 text-primary" /> Simulation
                  </Button>
                </div>
                <DropCard section="treatment_plan" label="Treatment Plan" accentColor="border-l-scoring-good/40">
                  <div className="flex items-center justify-between mb-2">
                    <AccentLabel>Treatment Plan</AccentLabel>
                    <div className="flex items-center gap-1"><SectionToolbar section="treatment_plan" field="treatment_plan" caseSheet={caseSheet} onUpdate={onUpdate} onUploadClick={handleUploadClick} /><ScribeButton section="treatment_plan" activeSection={activeSection} isTranscribing={isTranscribing} isRecording={isRecording} recordingDuration={recordingDuration} onScribeClick={handleScribeClick} /></div>
                  </div>
                  <Textarea disableVoice
                    value={caseSheet.treatment_plan}
                    onChange={(e) => onUpdate({ treatment_plan: e.target.value })}
                    placeholder="Detailed treatment plan…"
                    className="min-h-[100px] bg-background/60 focus:bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all duration-200"
                  />
                  <SectionAttachments caseSheetId={caseSheet.id} section="treatment_plan" />
                </DropCard>

                <DropCard section="patient_education" label="Patient Education" accentColor="border-l-scoring-good/40">
                  <div className="flex items-center justify-between mb-2">
                    <AccentLabel>Patient Education</AccentLabel>
                    <div className="flex items-center gap-1"><SectionToolbar section="patient_education" field="patient_education" caseSheet={caseSheet} onUpdate={onUpdate} onUploadClick={handleUploadClick} /><ScribeButton section="patient_education" activeSection={activeSection} isTranscribing={isTranscribing} isRecording={isRecording} recordingDuration={recordingDuration} onScribeClick={handleScribeClick} /></div>
                  </div>
                  <Textarea disableVoice
                    value={caseSheet.patient_education}
                    onChange={(e) => onUpdate({ patient_education: e.target.value })}
                    placeholder="Instructions and advice for patient…"
                    className="bg-background/60 focus:bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all duration-200"
                  />
                  <SectionAttachments caseSheetId={caseSheet.id} section="patient_education" />
                </DropCard>

                <div className="grid grid-cols-2 gap-3">
                  <SectionCard accentColor="border-l-scoring-good/40">
                    <AccentLabel>Follow-up Date</AccentLabel>
                    <Input
                      type="date"
                      value={caseSheet.follow_up_date || ''}
                      onChange={(e) => onUpdate({ follow_up_date: e.target.value })}
                      className="mt-2 bg-background/60 focus:bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all"
                    />
                  </SectionCard>
                  <DropCard section="follow_up_instructions" label="Follow-up Instructions" accentColor="border-l-scoring-good/40">
                    <div className="flex items-center justify-between mb-2">
                      <AccentLabel>Follow-up Instructions</AccentLabel>
                      <div className="flex items-center gap-1"><SectionToolbar section="follow_up_instructions" field="follow_up_instructions" caseSheet={caseSheet} onUpdate={onUpdate} onUploadClick={handleUploadClick} /><ScribeButton section="follow_up_instructions" activeSection={activeSection} isTranscribing={isTranscribing} isRecording={isRecording} recordingDuration={recordingDuration} onScribeClick={handleScribeClick} /></div>
                    </div>
                    <Input
                      value={caseSheet.follow_up_instructions}
                      onChange={(e) => onUpdate({ follow_up_instructions: e.target.value })}
                      placeholder="When to return, warning signs…"
                      className="bg-background/60 focus:bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all"
                    />
                    <SectionAttachments caseSheetId={caseSheet.id} section="follow_up_instructions" />
                  </DropCard>
                </div>


                <CollapsibleSection
                  title="Treatment Plans"
                  icon={<TreatmentIcon className="h-5 w-5 text-primary" />}
                  description="Structured treatment plans, procedures & packages"
                  defaultExpanded={false}
                >
                  <PatientTreatmentPlans patientId={patientId} patientName={patientInfo.full_name} clinicId={clinicId} doctorId={doctorId} />
                </CollapsibleSection>
              </>
            )}

            {/* Prescription (Rx) */}
            {activeTab === 'rx' && (
              <RxTab
                patientId={patientId}
                patientName={patientInfo.full_name}
                doctorId={doctorId}
                sessionId={sessionId}
                onOpenCreate={(mode) => openQuickRx(mode)}
              />
            )}

            {/* Billing */}
            {activeTab === 'billing' && (
              <PatientBillingSheet patientId={patientId} caseSheetId={caseSheet?.id} clinicId={(caseSheet as any)?.clinic_id || clinicId} inline />
            )}

            {/* Counselling */}
            {activeTab === 'counselling' && (
              <InlineCounsellingTool
                patientId={patientId}
                doctorId={doctorId}
                clinicId={(caseSheet as any)?.clinic_id || clinicId}
                caseSheetId={caseSheet?.id}
                diagnosis={caseSheet.primary_diagnosis}
                proceduresPlanned={Array.isArray(caseSheet.procedures_planned) ? caseSheet.procedures_planned.map((p: any) => typeof p === 'string' ? p : p.name).join(', ') : ''}
                procedureId={procedureId}
                procedureName={procedureName}
              />
            )}

            {/* AI Counselling */}
            {activeTab === 'ai-counselling' && (
              <CounsellingContentSection
                caseSheetId={caseSheet?.id}
                counsellingContent={caseSheet.counselling_content}
                diagnosis={caseSheet.primary_diagnosis}
                treatmentPlan={caseSheet.treatment_plan}
                proceduresPlanned={Array.isArray(caseSheet.procedures_planned) ? caseSheet.procedures_planned.map((p: any) => typeof p === 'string' ? p : p.name).join(', ') : ''}
                patientName={patientInfo.full_name}
                onContentGenerated={(content) => onUpdate({ counselling_content: content })}
              />
            )}

            {/* Consent */}
            {activeTab === 'consent' && (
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

            {/* Procedure */}
            {activeTab === 'procedure' && procedureSessionId && (
              <ProcedureTab
                patientId={patientId} doctorId={doctorId} userId={doctorId} userRole="doctor"
                procedureSessionId={procedureSessionId} caseSheetId={caseSheet.id}
                procedureId={procedureId} procedureName={procedureName}
                procedureCategory={procedureCategory} clinicId={clinicId}
              />
            )}

            {/* Lab */}
            {activeTab === 'lab' && labCounts.total > 0 && (
              <LabResultsViewer patientId={patientId} caseSheetId={caseSheet.id} sessionId={sessionId} />
            )}

            {/* Clinic-uploaded templates */}
            {activeTab === 'templates' && (
              <ClinicTemplatesTab clinicId={clinicId} procedureId={procedureId} />
            )}

            {/* Clinic-defined questionnaire sections */}
            {activeTab === 'questionnaires' && (
              <ClinicQuestionnairesTab
                clinicId={clinicId}
                caseSheetId={caseSheet.id}
                patientId={patientId}
                procedureId={procedureId}
              />
            )}

            {/* Patient Files & Historical Documents */}
            {activeTab === 'patient-files' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-3 border-b">
                  <div>
                    <h3 className="font-semibold text-base flex items-center gap-2">
                      <FolderOpen className="h-5 w-5 text-primary" />
                      Patient Files & Historical Documents
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Access all uploaded documents, scanned historical case sheets, and reports tied to this patient.
                    </p>
                  </div>
                </div>
                <UploadedFilesTab patientId={patientId} />
              </div>
            )}

            {/* Special Remarks — always the last section of the case sheet, on every tab */}
            <SectionCard accentColor="border-l-primary/50" className="mt-6">
              <AccentLabel>Special Remarks (doctor's notes — not part of diagnosis)</AccentLabel>
              <p className="text-xs text-muted-foreground mt-1">Additional notes or specific observations. These are kept separate from the diagnosis and print as the last block before your signature.</p>
              <Textarea disableVoice
                value={(caseSheet as any).special_remarks || ''}
                onChange={(e) => onUpdate({ special_remarks: e.target.value } as any)}
                placeholder="e.g. Patient anxious about procedures, sensitive to fragrances…"
                className="mt-2 min-h-[100px] bg-background/60 focus:bg-background"
              />
            </SectionCard>
          </AnimatedTabContent>
          </fieldset>
        </ScrollArea>


        {/* Floating action bar for save/actions - visible on SOAP tabs */}
        {['subjective', 'objective', 'assessment', 'scoring', 'plan'].includes(activeTab) && (
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="sticky bottom-0 px-4 py-2.5 border-t bg-card/80 backdrop-blur-md flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setShowQuickRx(true)} className="gap-1.5 text-xs">
                <Pill className="h-3 w-3" /> Rx
              </Button>
              <Button variant="outline" size="sm" onClick={() => setShowLabOrder(true)} className="gap-1.5 text-xs">
                <FlaskConical className="h-3 w-3" /> Lab
              </Button>
            </div>
            <div className="flex items-center gap-2">
              {locked ? (
                <span className="text-[11px] text-muted-foreground">
                  Signed{signedByName ? ` by ${signedByName}` : ''} — unlock above to edit
                </span>
              ) : (
                <>
                  <Button size="sm" onClick={() => handleSave()} disabled={saving} className="gap-1.5 text-xs">
                    {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                    {saving ? 'Saving…' : 'Save'}
                  </Button>
                  <Button size="sm" variant="secondary" onClick={handleSign} className="gap-1.5 text-xs">
                    <Check className="h-3 w-3" /> {isFinalised ? 'Re-sign' : 'Sign'}
                  </Button>
                </>
              )}
            </div>

          </motion.div>
        )}
        </div>
        <BottomSoapNav
          scribeStatus={(() => {
            const sectionToTab: Record<string, string> = {
              chief_complaint: 'subjective',
              history_of_present_illness: 'subjective',
              past_medical_history: 'subjective',
              family_history: 'subjective',
              social_history: 'subjective',
              general_examination: 'objective',
              skin_examination: 'objective',
              primary_diagnosis: 'assessment',
              differential_diagnoses: 'assessment',
              treatment_plan: 'plan',
            };
            const liveTab = isRecording && activeSection ? sectionToTab[activeSection] : null;
            const tabHasData: Record<string, boolean> = {
              subjective: !!caseSheet.chief_complaint,
              objective: !!caseSheet.skin_examination,
              assessment: !!caseSheet.primary_diagnosis,
              plan: !!caseSheet.treatment_plan,
            };
            const out: Record<string, 'idle' | 'queued' | 'live' | 'done'> = {};
            (['subjective', 'objective', 'assessment', 'plan'] as const).forEach((t) => {
              if (liveTab === t) out[t] = 'live';
              else if (tabHasData[t]) out[t] = 'done';
              else out[t] = 'queued';
            });
            return out;
          })()}
          tabs={[
            { value: 'subjective', label: 'Subjective', shortLabel: 'Subj', icon: ClipboardList, hasData: !!caseSheet.chief_complaint },
            { value: 'objective', label: 'Objective', shortLabel: 'Obj', icon: Stethoscope, hasData: !!caseSheet.skin_examination },
            { value: 'assessment', label: 'Assessment', shortLabel: 'Assess', icon: FileText, hasData: !!caseSheet.primary_diagnosis },
            { value: 'scoring', label: 'Scoring', shortLabel: 'Score', icon: Activity, hasData: !!caseSheet.scoring_instruments && Object.keys(caseSheet.scoring_instruments).length > 0 },
            { value: 'plan', label: 'Treatment', shortLabel: 'Treat', icon: Pill, hasData: !!caseSheet.treatment_plan },
            { value: 'rx', label: 'Prescription', shortLabel: 'Rx', icon: Pill, hasData: !!latestPrescription },
            { value: 'counselling', label: 'Counselling', shortLabel: 'Couns', icon: Users },
            { value: 'ai-counselling', label: 'AI Counselling', shortLabel: 'AI C', icon: Sparkles, isAI: true, hasData: !!caseSheet.counselling_content },
            { value: 'billing', label: 'Billing', shortLabel: 'Bill', icon: Receipt },
            { value: 'consent', label: 'Consent', shortLabel: 'Cons', icon: ShieldCheck },
            { value: 'procedure', label: 'Procedure', shortLabel: 'Proc', icon: Scissors, hidden: !procedureSessionId },
            { value: 'lab', label: 'Lab', shortLabel: 'Lab', icon: FlaskConical, hidden: labCounts.total === 0, badge: labCounts.pending > 0 ? { count: labCounts.pending, variant: 'pending' as const } : labCounts.completed > 0 ? { count: labCounts.completed, variant: 'completed' as const } : undefined },
            { value: 'templates', label: 'Clinic Templates', shortLabel: 'Tmpl', icon: FileText },
            { value: 'questionnaires', label: 'Questionnaires', shortLabel: 'Ques', icon: ClipboardList },
            { value: 'patient-files', label: 'Patient Files', shortLabel: 'Files', icon: FolderOpen },
          ]}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          patientName={patientInfo.full_name}
          caseSheetNumber={caseSheet.case_sheet_number}
        />
      </div>

      {/* Dialogs */}
      <QuickPrescriptionDialog
        open={showQuickRx}
        onOpenChange={(o) => { setShowQuickRx(o); if (!o) setQuickRxInitialTab(undefined); }}
        patientId={patientId}
        patientName={patientInfo.full_name} doctorId={doctorId} sessionId={sessionId}
        diagnosisFromAnalysis={caseSheet.primary_diagnosis} clinicId={clinicId}
        initialTab={quickRxInitialTab}
        appointmentId={appointmentId}
        clinical={{ vitals: (caseSheet.vital_signs as any) || {}, assessment: caseSheet.severity_assessment || '', diagnosis: caseSheet.primary_diagnosis || '' }}
        onClinicalChange={(p) => onUpdate({
          ...(p.vitals ? { vital_signs: { ...((caseSheet.vital_signs as any) || {}), ...p.vitals } } : {}),
          ...(p.assessment !== undefined ? { severity_assessment: p.assessment } : {}),
          ...(p.diagnosis !== undefined ? { primary_diagnosis: p.diagnosis } : {}),
        } as any)}
      />
      <PrescriptionPhotoUpload
        open={showScanRx} onClose={() => setShowScanRx(false)}
        patientId={patientId} doctorId={doctorId} sessionId={sessionId} caseSheetId={caseSheet.id}
      />
      <DocumentCaptureDialog
        open={showBcaCapture} onClose={() => setShowBcaCapture(false)}
        onCapture={handleBcaCapture} title="Capture / Upload BCA Report"
        allowPdf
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
        open={showLabOrder} onOpenChange={setShowLabOrder} patientId={patientId}
        doctorId={doctorId} caseSheetId={caseSheet.id} sessionId={sessionId} clinicId={clinicId}
      />
      <DigitalTwinDialog
        open={showDigitalTwin} onOpenChange={setShowDigitalTwin}
        patientId={patientId} doctorId={doctorId} clinicId={clinicId}
      />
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
