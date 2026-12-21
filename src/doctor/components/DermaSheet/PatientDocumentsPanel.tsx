import { DocumentOcrProvider, DocumentOcrAction } from '@/components/patient-profile/components/DocumentOcr';
import { useClinic } from '@/hooks/useClinic';
import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { resolveStorageUrl } from '@/lib/storage/resolveStorageUrl';
import { isHtmlDocument, openDocumentInNewTab, fetchDocumentHtml } from '@/lib/storage/viewDocument';
import { useLookupValues } from '@/hooks/useLookupValues';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { 
  ChevronLeft, 
  ChevronDown,
  ChevronRight,
  FileText, 
  Image, 
  Activity, 
  Clock, 
  Upload,
  Download,
  Loader2,
  FileImage,
  File,
  Pill,
  ClipboardList,
  FolderOpen,
  Eye,
  Import,
  Target,
  Clipboard,
  Syringe,
  Camera,
  ShoppingBag,
  Shield,
  AlertTriangle,
  TrendingUp,
  ScanLine,
  ExternalLink
} from 'lucide-react';
import { format, differenceInMonths } from 'date-fns';
import { useDocumentUpload } from '@/doctor/hooks/useDocumentUpload';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { PrescriptionProceduresList } from '@/doctor/components/prescriptions';
import { ClinicalReportModal } from '@/components/doctor/ClinicalReportModal';
import { DocumentCaptureDialog } from './DocumentCaptureDialog';
import { PatientJourneyTab } from './PatientJourneyTab';
import CasesheetScanDialog from '@/shared/components/casesheets/CasesheetScanDialog';

interface PatientDocumentsPanelProps {
  patientId: string;
  doctorId: string;
  sessionId?: string;
  caseSheetId?: string;
  onCollapse: () => void;
  onImportCaseSheet?: (data: any) => void;
}

interface PatientDocument {
  id: string;
  document_name: string;
  document_type: string;
  document_category: string;
  file_url: string;
  mime_type?: string | null;
  description?: string | null;
  source?: string | null;
  created_at: string;
}

interface GroupedReport {
  id: string;
  type: 'hair' | 'skin' | 'targeted' | 'procedure' | 'clinical';
  created_at: string;
  title: string;
  diagnosis?: string;
  score?: number;
  sessionId?: string;
  analysisId?: string;
  procedureName?: string;
  reportHtml?: string;
  reportMetadata?: any;
}

interface PrescriptionItem {
  name?: string;
  medicine_name?: string;
  strength?: string;
  dosage?: string;
  frequency?: string;
  frequency_label?: string;
  timing?: string;
  duration?: string;
  instructions?: string;
}

const getMedName = (item: PrescriptionItem) =>
  item.name || item.medicine_name || 'Unnamed medication';

const getMedSubline = (item: PrescriptionItem) =>
  [item.dosage, item.frequency_label || item.frequency, item.timing, item.duration]
    .filter(Boolean)
    .join(' • ');

interface Prescription {
  id: string;
  prescription_number: string;
  created_at: string;
  validity_date?: string;
  is_active: boolean;
  prescription_items: PrescriptionItem[];
  procedures?: Array<{
    name: string;
    type?: string;
    frequency?: string;
    sessions?: number;
    instructions?: string;
  }>;
}

interface PreviousCaseSheet {
  id: string;
  case_sheet_number: string;
  visit_date: string;
  visit_type: string;
  chief_complaint: string;
  primary_diagnosis: string;
  status: string;
}

interface ConsumerScan {
  id: string;
  product_name: string;
  product_category: string;
  image_url: string | null;
  created_at: string;
}

interface ConsumerScanDetail {
  scan: ConsumerScan;
  safety_score: number | null;
  authenticity_score: number | null;
  risk_factor_rating: number | null;
  ingredients: string[] | null;
  warnings: string[] | null;
  usage_guidelines: string | null;
}

// Helper function to get age-based color styling
const getReportAgeStyle = (createdAt: string, isLatestInCategory: boolean): string => {
  if (isLatestInCategory) {
    return 'border-l-4 border-l-scoring-excellent bg-scoring-excellent/5'; // GREEN - Latest
  }
  
  const reportDate = new Date(createdAt);
  const now = new Date();
  const monthsDiff = differenceInMonths(now, reportDate);
  
  if (monthsDiff >= 3) {
    return 'border-l-4 border-l-scoring-average bg-scoring-average/5'; // YELLOW - 3+ months old
  }
  
  return 'border-l-4 border-l-category-hair bg-category-hair/5'; // AMBER - Recent but not latest
};

export const PatientDocumentsPanel: React.FC<PatientDocumentsPanelProps> = ({
  patientId,
  doctorId,
  sessionId,
  caseSheetId,
  onCollapse,
  onImportCaseSheet
}) => {
  const navigate = useNavigate();
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const activeScope = useRef('');
  activeScope.current = `${clinicId}:${patientId}`;
  const { data: patientDocCategories = [] } = useLookupValues('patient_document_category');
  const [documents, setDocuments] = useState<PatientDocument[]>([]);
  const [groupedReports, setGroupedReports] = useState<{
    hair: GroupedReport[];
    skin: GroupedReport[];
    targeted: GroupedReport[];
    procedure: GroupedReport[];
    clinical: GroupedReport[];
  }>({
    hair: [],
    skin: [],
    targeted: [],
    procedure: [],
    clinical: []
  });
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [previousCaseSheets, setPreviousCaseSheets] = useState<PreviousCaseSheet[]>([]);
  const [consumerScans, setConsumerScans] = useState<ConsumerScan[]>([]);
  const [selectedScanDetail, setSelectedScanDetail] = useState<ConsumerScanDetail | null>(null);
  const [loadingScanDetail, setLoadingScanDetail] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedDocument, setSelectedDocument] = useState<PatientDocument | null>(null);
  const [resolvedDocUrl, setResolvedDocUrl] = useState<string | null>(null);
  const [resolvingDoc, setResolvingDoc] = useState(false);
  const [selectedReport, setSelectedReport] = useState<GroupedReport | null>(null);
  const [selectedPrescription, setSelectedPrescription] = useState<Prescription | null>(null);
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [showCameraCapture, setShowCameraCapture] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('general');
  const [resolvedDocHtml, setResolvedDocHtml] = useState<string | null>(null);

  const handleOpenDocument = async (doc: PatientDocument) => {
    setSelectedDocument(doc);
    setResolvedDocHtml(null);
    if (!doc.file_url) {
      setResolvedDocUrl(null);
      return;
    }
    setResolvingDoc(true);
    try {
      const url = await resolveStorageUrl(doc.file_url);
      setResolvedDocUrl(url);
      if (!url) {
        toast.error('This file could not be found in storage');
      } else if (isHtmlDocument(doc)) {
        try {
          const html = await fetchDocumentHtml(url, doc.document_name);
          setResolvedDocHtml(html);
        } catch (fetchErr) {
          console.error('Could not fetch HTML document content', fetchErr);
        }
      }
    } catch {
      setResolvedDocUrl(null);
      toast.error('Could not open this file');
    } finally {
      setResolvingDoc(false);
    }
  };
  const [clinicalReportModal, setClinicalReportModal] = useState<{
    reportType: 'facial' | 'hair' | 'skin';
    reportId: string;
    sessionId?: string;
  } | null>(null);
  const [showCasesheetScanDialog, setShowCasesheetScanDialog] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    hair: true,
    skin: true,
    targeted: true,
    procedure: true,
    clinical: true,
    consumerScans: true
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const { uploadDocument, isUploading, uploadProgress } = useDocumentUpload();

  useEffect(() => {
    loadAllData();
  }, [patientId, caseSheetId, sessionId, clinicId]);

  const loadAllData = async () => {
    setDocuments([]);
    setGroupedReports({ hair: [], skin: [], targeted: [], procedure: [], clinical: [] });
    setPrescriptions([]);
    setPreviousCaseSheets([]);
    if (!clinicId) { setLoading(false); return; }
    const scope = activeScope.current;
    try {
      setLoading(true);
      const { data: ownedSessions, error: sessionsError } = await supabase.from('patient_scan_sessions').select('id').eq('patient_id', patientId).eq('clinic_id', clinicId);
      if (sessionsError) throw sessionsError;
      const sessionIds = (ownedSessions || []).map(row => row.id);

      // Load all data in parallel. Use allSettled so one slow/failed query
      // doesn't keep the whole panel stuck in the loading state.
      const settled = await Promise.allSettled([
        // Documents
        supabase
          .from('patient_documents')
          .select('id, document_name, document_type, document_category, file_url, mime_type, description, source, created_at')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(100),

        // Facial analyses (Skin) — patient_id is now guaranteed in sync with
        // session.patient_id by a DB trigger, so a plain filter is correct.
        supabase
          .from('comprehensive_facial_analysis')
          .select('id, created_at, session_id, primary_diagnosis')
          .eq('patient_id', patientId).in('session_id', sessionIds)
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(20),

        // Hair analyses
        supabase
          .from('comprehensive_hair_analysis')
          .select('id, created_at, session_id, overall_health_score')
          .eq('patient_id', patientId).in('session_id', sessionIds)
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(20),

        // Targeted skin analyses
        supabase
          .from('targeted_skin_analysis')
          .select('id, created_at, session_id, diagnosis_name, severity_assessment, confidence_score')
          .eq('patient_id', patientId).in('session_id', sessionIds)
          .order('created_at', { ascending: false })
          .limit(20),


        // Procedure reports — filter by patient through the nested join so we
        // don't scan the entire table.
        supabase
          .from('procedure_reports')
          .select(`
            id, report_type, generated_at, report_html,
            procedure_sessions!inner(
              id, session_number, scheduled_date,
              procedure_bookings!inner(
                patient_id,
                clinic_procedures!inner(clinic_id, procedure_name)
              )
            )
          `)
          .eq('procedure_sessions.procedure_bookings.patient_id', patientId).eq('procedure_sessions.procedure_bookings.clinic_procedures.clinic_id', clinicId)
          .order('generated_at', { ascending: false })
          .limit(20),

        // Clinical reports
        supabase
          .from('clinical_reports')
          .select('id, analysis_id, generated_at, report_metadata, report_html')
          .eq('patient_id', patientId).in('session_id', sessionIds)
          .eq('is_active', true)
          .order('generated_at', { ascending: false })
          .limit(20),

        // Prescriptions - medications stored as JSONB on prescriptions table (no child table)
        supabase
          .from('prescriptions')
          .select(`
            id, prescription_number, created_at, validity_date, is_active, procedures, medications
          `)
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .order('created_at', { ascending: false })
          .limit(100),

        // Previous case sheets (excluding current). Only chain .neq when we
        // actually have a uuid — passing '' makes Postgres throw
        // "invalid input syntax for type uuid", which floods the logs.
        (() => {
          let q = supabase
            .from('derma_case_sheets')
            .select('id, case_sheet_number, visit_date, visit_type, chief_complaint, primary_diagnosis, status')
            .eq('patient_id', patientId).eq('clinic_id', clinicId)
            .eq('is_active', true)
            .order('visit_date', { ascending: false })
            .limit(50);
          if (caseSheetId) q = q.neq('id', caseSheetId);
          return q;
        })(),

        // Consumer scans (medicines/cosmetics scanned in consumer app)
        supabase
          .from('scans')
          .select('id, product_name, product_category, image_url, created_at')
          .eq('user_id', patientId).in('session_id', sessionIds)
          .order('created_at', { ascending: false })
          .limit(20)
      ]);

      if (scope !== activeScope.current) return;
      // Unwrap each settled result into the familiar { data, error } shape.
      const unwrap = (idx: number): { data: any[] | null; error: any } => {
        const r = settled[idx];
        if (r.status === 'fulfilled') return r.value as any;
        console.error(`PatientDocumentsPanel query ${idx} rejected`, r.reason);
        return { data: null, error: r.reason };
      };

      const docsResult = unwrap(0);
      const facialResult = unwrap(1);
      const hairResult = unwrap(2);
      const targetedResult = unwrap(3);
      const procedureResult = unwrap(4);
      const reportsResult = unwrap(5);
      const prescriptionsResult = unwrap(6);
      const caseSheetsResult = unwrap(7);
      const consumerScansResult = unwrap(8);

      // Process documents
      if (!docsResult.error) {
        setDocuments((docsResult.data || []).map((d: any) => ({
          id: d.id,
          document_name: d.document_name,
          document_type: d.document_type,
          document_category: d.document_category,
          file_url: d.file_url || '',
          mime_type: d.mime_type,
          description: d.description,
          source: d.source,
          created_at: d.created_at
        })));
      }

      // Process all reports into grouped structure
      const hairReports: GroupedReport[] = (hairResult.data || []).map((a: any) => ({
        id: a.id,
        type: 'hair' as const,
        created_at: a.created_at || '',
        title: 'Hair Analysis',
        sessionId: a.session_id || undefined,
        score: a.overall_health_score || undefined
      }));

      const skinReports: GroupedReport[] = (facialResult.data || []).map((a: any) => ({
        id: a.id,
        type: 'skin' as const,
        created_at: a.created_at || '',
        title: 'Skin Analysis',
        sessionId: a.session_id || undefined,
        diagnosis: (a.primary_diagnosis as any)?.condition || undefined
      }));

      const targetedReports: GroupedReport[] = (targetedResult.data || []).map((a: any) => ({
        id: a.id,
        type: 'targeted' as const,
        created_at: a.created_at || '',
        title: a.diagnosis_name || 'Targeted Skin Analysis',
        sessionId: a.session_id || undefined,
        diagnosis: a.severity_assessment || undefined,
        score: a.confidence_score || undefined
      }));

      // procedure_reports is already filtered server-side by patient
      const procedureReports: GroupedReport[] = (procedureResult.data || [])
        .map((p: any) => ({
          id: p.id,
          type: 'procedure' as const,
          created_at: p.generated_at || '',
          title: `${p.procedure_sessions?.procedure_bookings?.clinic_procedures?.procedure_name || 'Procedure'} - Session ${p.procedure_sessions?.session_number || ''}`,
          procedureName: p.procedure_sessions?.procedure_bookings?.clinic_procedures?.procedure_name,
          reportHtml: p.report_html
        }));

      const clinicalReports: GroupedReport[] = (reportsResult.data || []).map((r: any) => ({
        id: r.id,
        type: 'clinical' as const,
        created_at: r.generated_at || '',
        title: (r.report_metadata as any)?.report_type || 'Clinical Report',
        analysisId: r.analysis_id,
        diagnosis: (r.report_metadata as any)?.primary_diagnosis,
        reportHtml: r.report_html,
        reportMetadata: r.report_metadata
      }));

      setGroupedReports({
        hair: hairReports,
        skin: skinReports,
        targeted: targetedReports,
        procedure: procedureReports,
        clinical: clinicalReports
      });

      // Process prescriptions (include inactive for history)
      if (!prescriptionsResult.error) {
        setPrescriptions((prescriptionsResult.data || []).map((p: any) => ({
          id: p.id,
          prescription_number: p.prescription_number,
          created_at: p.created_at,
          validity_date: p.validity_date || undefined,
          is_active: p.is_active,
          prescription_items: (Array.isArray((p as any).medications) ? (p as any).medications : []) as PrescriptionItem[],
          procedures: Array.isArray(p.procedures) ? p.procedures as any[] : []
        })));
      }

      // Process case sheets
      if (!caseSheetsResult.error) {
        setPreviousCaseSheets((caseSheetsResult.data || []).map((cs: any) => ({
          id: cs.id,
          case_sheet_number: cs.case_sheet_number,
          visit_date: cs.visit_date,
          visit_type: cs.visit_type,
          chief_complaint: cs.chief_complaint || '',
          primary_diagnosis: cs.primary_diagnosis || '',
          status: cs.status
        })));
      }

      // Process consumer scans
      if (!consumerScansResult.error) {
        setConsumerScans((consumerScansResult.data || []).map((s: any) => ({
          id: s.id,
          product_name: s.product_name,
          product_category: s.product_category,
          image_url: s.image_url,
          created_at: s.created_at
        })));
      }

    } catch (error) {
      console.error('Error loading patient data:', error);
    } finally {
      if (activeScope.current === `${clinicId}:${patientId}`) setLoading(false);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const result = await uploadDocument(file, {
      patientId,
      doctorId,
      sessionId,
      caseSheetId,
      clinicId
    }, selectedCategory);

    if (result) {
      setDocuments(prev => [result, ...prev]);
      setShowUploadDialog(false);
      setSelectedCategory('general');
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };


  const handleViewReport = (report: GroupedReport) => {
    if (report.type === 'clinical' || report.type === 'procedure') {
      setSelectedReport(report);
    } else if (report.type === 'hair') {
      setClinicalReportModal({ reportType: 'hair', reportId: report.id, sessionId: report.sessionId });
    } else if (report.type === 'skin') {
      setClinicalReportModal({ reportType: 'facial', reportId: report.id, sessionId: report.sessionId });
    } else if (report.type === 'targeted') {
      setClinicalReportModal({ reportType: 'skin', reportId: report.id, sessionId: report.sessionId });
    }
  };

  const handleViewConsumerScan = async (scan: ConsumerScan) => {
    try {
      setLoadingScanDetail(true);
      // Fetch the report for this scan
      const { data: report } = await supabase
        .from('reports')
        .select('safety_score, authenticity_score, risk_factor_rating, ingredients, warnings, usage_guidelines')
        .eq('scan_id', scan.id)
        .single();

      setSelectedScanDetail({
        scan,
        safety_score: report?.safety_score ?? null,
        authenticity_score: report?.authenticity_score ?? null,
        risk_factor_rating: report?.risk_factor_rating ?? null,
        ingredients: report?.ingredients ?? null,
        warnings: report?.warnings ?? null,
        usage_guidelines: report?.usage_guidelines ?? null,
      });
    } catch (err) {
      // Even if no report, show the scan info
      setSelectedScanDetail({
        scan,
        safety_score: null,
        authenticity_score: null,
        risk_factor_rating: null,
        ingredients: null,
        warnings: null,
        usage_guidelines: null,
      });
    } finally {
      setLoadingScanDetail(false);
    }
  };

  const handleImportCaseSheet = async (cs: PreviousCaseSheet) => {
    if (onImportCaseSheet) {
      const { data, error } = await supabase
        .from('derma_case_sheets')
        .select('*')
        .eq('id', cs.id)
        .single();
      
      if (data && !error) {
        onImportCaseSheet(data);
        toast.success('Case sheet data imported');
      } else {
        toast.error('Failed to import case sheet');
      }
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'hair':
        return <Activity className="h-4 w-4 text-category-hair" />;
      case 'skin':
        return <Image className="h-4 w-4 text-category-skin" />;
      case 'targeted':
        return <Target className="h-4 w-4 text-category-medicine" />;
      case 'procedure':
        return <Clipboard className="h-4 w-4 text-category-cosmetic" />;
      case 'clinical':
        return <FileText className="h-4 w-4 text-category-medicine" />;
      default:
        return <FileText className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getDocTypeIcon = (type: string, category?: string, source?: string | null) => {
    if (category === 'historical_case_sheet' || source === 'casesheet_scan') {
      return <ScanLine className="h-4 w-4 text-amber-600 shrink-0" />;
    }
    switch (type) {
      case 'image':
        return <FileImage className="h-4 w-4 text-pink-500 shrink-0" />;
      case 'pdf':
        return <FileText className="h-4 w-4 text-red-500 shrink-0" />;
      default:
        return <File className="h-4 w-4 text-blue-500 shrink-0" />;
    }
  };

  const getCategoryBadge = (category: string) => {
    const colors: Record<string, string> = {
      historical_case_sheet: 'bg-amber-500/20 text-amber-800 border border-amber-500/30',
      prior_prescription: 'bg-category-medicine/20 text-category-medicine',
      lab_result: 'bg-scoring-good/20 text-scoring-good',
      prescription: 'bg-category-cosmetic/20 text-category-cosmetic',
      external_report: 'bg-category-medicine/20 text-category-medicine',
      bca_report: 'bg-category-skin/20 text-category-skin',
      lab_report_photo: 'bg-scoring-good/20 text-scoring-good',
      photo: 'bg-pink-100 text-pink-700',
      consent: 'bg-category-hair/20 text-category-hair',
      referral: 'bg-orange-100 text-orange-700',
      consultation_audio: 'bg-purple-500/20 text-purple-700',
      case_sheet_audio: 'bg-purple-500/20 text-purple-700',
      general: 'bg-muted text-muted-foreground'
    };
    return colors[category] || colors.general;
  };

  const getCategoryLabel = (value: string) => {
    if (value === 'historical_case_sheet') return 'Historical case sheet';
    if (value === 'prior_prescription') return 'Prior prescription';
    if (value === 'consultation_audio' || value === 'case_sheet_audio') return 'Audio notes';
    return patientDocCategories.find(c => c.value_code === value)?.value_label || value;
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-scoring-good/20 text-scoring-good';
      case 'draft':
        return 'bg-category-hair/20 text-category-hair';
      case 'in_progress':
        return 'bg-category-cosmetic/20 text-category-cosmetic';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const renderReportSection = (
    title: string, 
    icon: React.ReactNode, 
    reports: GroupedReport[], 
    sectionKey: string
  ) => {
    if (reports.length === 0) return null;

    return (
      <Collapsible 
        open={expandedSections[sectionKey]} 
        onOpenChange={() => toggleSection(sectionKey)}
        className="mb-3"
      >
        <CollapsibleTrigger className="flex items-center justify-between w-full p-2 rounded-lg hover:bg-accent/50 transition-colors">
          <div className="flex items-center gap-2">
            {icon}
            <span className="text-xs font-semibold uppercase tracking-wide">{title}</span>
            <Badge variant="secondary" className="text-xs h-5 px-1.5">
              {reports.length}
            </Badge>
          </div>
          {expandedSections[sectionKey] ? (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          )}
        </CollapsibleTrigger>
        <CollapsibleContent className="space-y-1 mt-1">
          {reports.map((report, index) => (
            <button
              key={report.id}
              onClick={() => handleViewReport(report)}
              className={`w-full p-2 rounded-lg border bg-background hover:bg-accent/50 transition-colors text-left ${getReportAgeStyle(report.created_at, index === 0)}`}
            >
              <div className="flex items-center gap-2">
                {getTypeIcon(report.type)}
                <span className="font-medium text-sm truncate flex-1">
                  {report.title}
                </span>
              </div>
              <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
                <Clock className="h-3 w-3" />
                {format(new Date(report.created_at), 'MMM d, yyyy')}
              </div>
              {report.diagnosis && (
                <Badge variant="secondary" className="mt-1 text-xs">
                  {report.diagnosis}
                </Badge>
              )}
              {report.score !== undefined && (
                <Badge variant="secondary" className="mt-1 ml-1 text-xs">
                  {report.score}%
                </Badge>
              )}
            </button>
          ))}
        </CollapsibleContent>
      </Collapsible>
    );
  };

  const totalReports = 
    groupedReports.hair.length + 
    groupedReports.skin.length + 
    groupedReports.targeted.length + 
    groupedReports.procedure.length +
    groupedReports.clinical.length;

  return (
    <DocumentOcrProvider clinicId={clinicId} documentIds={documents.map(doc => doc.id)}>
    <div className="h-full min-h-0 min-w-0 flex flex-col bg-card">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border/70 flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-sm">Patient Records</h3>
          <p className="text-[11px] text-muted-foreground">Reports, Rx, prior sheets &amp; files</p>
        </div>
        <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground" onClick={onCollapse} aria-label="Close records">
          <ChevronLeft className="h-4 w-4" />
        </Button>
      </div>

      {/* Content */}
      <Tabs defaultValue="reports" className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden">
        <TabsList className="mx-2 mt-2 grid shrink-0 grid-cols-5 h-9">
          <TabsTrigger value="reports" className="text-xs px-1 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <FileText className="h-3.5 w-3.5" />
          </TabsTrigger>
          <TabsTrigger value="prescriptions" className="text-xs px-1 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <Pill className="h-3.5 w-3.5" />
          </TabsTrigger>
          <TabsTrigger value="sheets" className="text-xs px-1 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <ClipboardList className="h-3.5 w-3.5" />
          </TabsTrigger>
          <TabsTrigger value="documents" className="text-xs px-1 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <FolderOpen className="h-3.5 w-3.5" />
          </TabsTrigger>
          <TabsTrigger value="journey" className="text-xs px-1 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <TrendingUp className="h-3.5 w-3.5" />
          </TabsTrigger>
        </TabsList>

        {/* Reports Tab */}
        <TabsContent value="reports" className="flex-1 min-h-0 min-w-0 m-0 p-2 overflow-hidden">
          <ScrollArea className="h-full">
            {loading ? (
              <div className="flex items-center justify-center h-20">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              </div>
            ) : totalReports === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                No reports yet
              </div>
            ) : (
              <div>
                {/* Color Legend */}
                <div className="flex items-center gap-3 mb-3 px-1 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 rounded-full bg-scoring-excellent" />
                    <span>Latest</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 rounded-full bg-category-hair" />
                    <span>Recent</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 rounded-full bg-scoring-average" />
                    <span>&gt;3 mo</span>
                  </div>
                </div>

                {/* Grouped Reports */}
                {renderReportSection(
                  'Hair Analysis',
                  <Activity className="h-4 w-4 text-category-hair" />,
                  groupedReports.hair,
                  'hair'
                )}
                {renderReportSection(
                  'Skin Analysis',
                  <Image className="h-4 w-4 text-category-skin" />,
                  groupedReports.skin,
                  'skin'
                )}
                {renderReportSection(
                  'Targeted Skin',
                  <Target className="h-4 w-4 text-category-medicine" />,
                  groupedReports.targeted,
                  'targeted'
                )}
                {renderReportSection(
                  'Procedure Reports',
                  <Clipboard className="h-4 w-4 text-category-cosmetic" />,
                  groupedReports.procedure,
                  'procedure'
                )}
                {renderReportSection(
                  'Clinical Reports',
                  <FileText className="h-4 w-4 text-category-medicine" />,
                  groupedReports.clinical,
                  'clinical'
                )}

                {/* Consumer Scans Section */}
                {consumerScans.length > 0 && (
                  <Collapsible 
                    open={expandedSections.consumerScans} 
                    onOpenChange={() => toggleSection('consumerScans')}
                    className="mb-3"
                  >
                    <CollapsibleTrigger className="flex items-center justify-between w-full p-2 rounded-lg hover:bg-accent/50 transition-colors">
                      <div className="flex items-center gap-2">
                        <ShoppingBag className="h-4 w-4 text-category-cosmetic" />
                        <span className="text-xs font-semibold uppercase tracking-wide">Consumer Scans</span>
                        <Badge variant="secondary" className="text-xs h-5 px-1.5">
                          {consumerScans.length}
                        </Badge>
                      </div>
                      {expandedSections.consumerScans ? (
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      )}
                    </CollapsibleTrigger>
                    <CollapsibleContent className="space-y-1 mt-1">
                      {consumerScans.map((scan) => (
                        <button
                          key={scan.id}
                          onClick={() => handleViewConsumerScan(scan)}
                          className="w-full p-2 rounded-lg border bg-background hover:bg-accent/50 transition-colors text-left"
                        >
                          <div className="flex items-center gap-2">
                            {scan.product_category === 'medicine' ? (
                              <Pill className="h-4 w-4 text-category-medicine" />
                            ) : (
                              <ShoppingBag className="h-4 w-4 text-category-cosmetic" />
                            )}
                            <span className="font-medium text-sm truncate flex-1">
                              {scan.product_name}
                            </span>
                            <Badge variant="outline" className="text-xs capitalize">
                              {scan.product_category}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            {format(new Date(scan.created_at), 'MMM d, yyyy')}
                          </div>
                        </button>
                      ))}
                    </CollapsibleContent>
                  </Collapsible>
                )}
              </div>
            )}
          </ScrollArea>
        </TabsContent>

        {/* Prescriptions Tab */}
        <TabsContent value="prescriptions" className="flex-1 min-h-0 min-w-0 m-0 p-2 overflow-hidden">
          <ScrollArea className="h-full">
            {loading ? (
              <div className="flex items-center justify-center h-20">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              </div>
            ) : prescriptions.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                No prescriptions yet
              </div>
            ) : (
              <div className="space-y-2">
                {prescriptions.map((rx, index) => {
                  const isExpired = rx.validity_date && new Date(rx.validity_date) < new Date();
                  const isLatest = index === 0;
                  
                  return (
                    <button
                      key={rx.id}
                      onClick={() => setSelectedPrescription(rx)}
                      className={`w-full p-2 rounded-lg border bg-background hover:bg-accent/50 transition-colors text-left ${
                        isLatest ? 'border-l-4 border-l-scoring-excellent bg-scoring-excellent/5' :
                        !rx.is_active || isExpired ? 'border-l-4 border-l-scoring-average bg-scoring-average/5 opacity-75' :
                        'border-l-4 border-l-category-hair bg-category-hair/5'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Pill className="h-4 w-4 text-category-cosmetic" />
                        <span className="font-medium text-sm flex-1">
                          {rx.prescription_number}
                        </span>
                        {(!rx.is_active || isExpired) && (
                          <Badge variant="outline" className="text-xs text-muted-foreground">
                            {isExpired ? 'Expired' : 'Inactive'}
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {format(new Date(rx.created_at), 'MMM d, yyyy')}
                        {rx.validity_date && (
                          <>
                            <span className="mx-1">•</span>
                            <span>Valid till: {format(new Date(rx.validity_date), 'MMM d')}</span>
                          </>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {rx.prescription_items.slice(0, 3).map((item, i) => (
                          <Badge key={i} variant="outline" className="text-xs">
                            {getMedName(item)}{item.strength ? ` ${item.strength}` : ''}
                          </Badge>
                        ))}
                        {rx.prescription_items.length > 3 && (
                          <Badge variant="outline" className="text-xs">
                            +{rx.prescription_items.length - 3} more
                          </Badge>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </ScrollArea>
        </TabsContent>

        {/* Previous Case Sheets Tab */}
        <TabsContent value="sheets" className="flex-1 min-h-0 min-w-0 m-0 p-2 overflow-hidden">
          <ScrollArea className="h-full">
            {loading ? (
              <div className="flex items-center justify-center h-20">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              </div>
            ) : previousCaseSheets.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                No previous case sheets
              </div>
            ) : (
              <div className="space-y-2">
                {previousCaseSheets.map(cs => (
                  <div
                    key={cs.id}
                    className="p-2 rounded-lg border bg-background"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <ClipboardList className="h-4 w-4 text-category-skin" />
                        <span className="font-medium text-sm">
                          {cs.case_sheet_number || 'Case Sheet'}
                        </span>
                      </div>
                      <Badge className={getStatusBadge(cs.status)}>
                        {cs.status}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {format(new Date(cs.visit_date), 'MMM d, yyyy')}
                      <span className="mx-1">•</span>
                      <span className="capitalize">{cs.visit_type}</span>
                    </div>
                    {cs.chief_complaint && (
                      <p className="text-xs text-muted-foreground mt-1 truncate">
                        CC: {cs.chief_complaint}
                      </p>
                    )}
                    {cs.primary_diagnosis && (
                      <Badge variant="secondary" className="mt-1 text-xs">
                        {cs.primary_diagnosis}
                      </Badge>
                    )}
                    {/* Actions */}
                    <div className="flex gap-1 mt-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs flex-1"
                        onClick={() => navigate(`/doctor/case-sheet/${patientId}?caseSheetId=${cs.id}`)}
                      >
                        <Eye className="h-3 w-3 mr-1" />
                        View
                      </Button>
                      {onImportCaseSheet && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs flex-1"
                          onClick={() => handleImportCaseSheet(cs)}
                        >
                          <Import className="h-3 w-3 mr-1" />
                          Import
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </TabsContent>

        {/* Documents Tab */}
        <TabsContent value="documents" className="flex-1 min-h-0 min-w-0 m-0 p-2 overflow-hidden">
          <ScrollArea className="h-full">
            {/* Upload Buttons */}
            <div className="flex gap-2 mb-3">
              <Button 
                variant="outline" 
                size="sm" 
                className="flex-1"
                onClick={() => setShowUploadDialog(true)}
                disabled={isUploading}
              >
                {isUploading ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Uploading...</>
                ) : (
                  <><Upload className="h-4 w-4 mr-2" />Upload</>
                )}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="gap-1 border-amber-500/40 text-amber-800 dark:text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 text-xs px-2.5"
                onClick={() => setShowCasesheetScanDialog(true)}
                title="Upload Scanned Case Sheet / Past Record & auto-extract via AI"
              >
                <ScanLine className="h-3.5 w-3.5 text-amber-600" />
                OCR Scan
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => { setShowUploadDialog(true); setShowCameraCapture(true); }}
                title="Camera Capture"
              >
                <Camera className="h-4 w-4" />
              </Button>
            </div>

            {isUploading && (
              <Progress value={uploadProgress} className="mb-3 h-1" />
            )}

            {/* Historical Case Sheets & Scanned Records Section */}
            {documents.filter(d => d.document_category === 'historical_case_sheet' || d.source === 'casesheet_scan').length > 0 && (
              <Collapsible defaultOpen className="mb-3">
                <CollapsibleTrigger className="flex items-center justify-between w-full p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/20 transition-colors">
                  <div className="flex items-center gap-2">
                    <ScanLine className="h-4 w-4 text-amber-600 shrink-0" />
                    <span className="text-xs font-semibold uppercase tracking-wide text-amber-900 dark:text-amber-300">
                      Historical Case Sheets & Scans
                    </span>
                    <Badge variant="secondary" className="text-xs h-5 px-1.5 bg-amber-500/20 text-amber-800">
                      {documents.filter(d => d.document_category === 'historical_case_sheet' || d.source === 'casesheet_scan').length}
                    </Badge>
                  </div>
                  <ChevronDown className="h-4 w-4 text-amber-700" />
                </CollapsibleTrigger>
                <CollapsibleContent className="space-y-1.5 mt-1.5">
                  {documents
                    .filter(d => d.document_category === 'historical_case_sheet' || d.source === 'casesheet_scan')
                    .map(doc => (
                      <div
                        key={doc.id}
                        onClick={() => handleOpenDocument(doc)}
                        className="w-full p-2.5 rounded-lg border border-amber-500/30 bg-amber-500/5 hover:bg-amber-500/10 transition-colors text-left cursor-pointer flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            {getDocTypeIcon(doc.document_type, doc.document_category, doc.source)}
                            <span className="font-medium text-sm truncate flex-1 text-foreground">
                              {doc.document_name}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                            <span>{format(new Date(doc.created_at), 'MMM d, yyyy')}</span>
                            {doc.description && <span className="truncate">· {doc.description}</span>}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0" onClick={e => e.stopPropagation()}>
                          <DocumentOcrAction clinicId={clinicId} documentId={doc.id} name={doc.document_name} />
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-amber-800 hover:bg-amber-500/20"
                            onClick={() => handleOpenDocument(doc)}
                            title="Preview file"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                </CollapsibleContent>
              </Collapsible>
            )}

            {/* Prior Prescriptions Section */}
            {documents.filter(d => d.document_category === 'prior_prescription').length > 0 && (
              <Collapsible defaultOpen className="mb-3">
                <CollapsibleTrigger className="flex items-center justify-between w-full p-2 rounded-lg bg-category-medicine/10 hover:bg-category-medicine/20 transition-colors">
                  <div className="flex items-center gap-2">
                    <Syringe className="h-4 w-4 text-category-medicine shrink-0" />
                    <span className="text-xs font-semibold uppercase tracking-wide">Prior Prescriptions</span>
                    <Badge variant="secondary" className="text-xs h-5 px-1.5">
                      {documents.filter(d => d.document_category === 'prior_prescription').length}
                    </Badge>
                  </div>
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                </CollapsibleTrigger>
                <CollapsibleContent className="space-y-1 mt-1">
                  {documents.filter(d => d.document_category === 'prior_prescription').map(doc => (
                    <div
                      key={doc.id}
                      onClick={() => handleOpenDocument(doc)}
                      className="w-full p-2 rounded-lg border border-category-medicine/20 bg-background hover:bg-accent/50 transition-colors text-left cursor-pointer flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          {getDocTypeIcon(doc.document_type, doc.document_category, doc.source)}
                          <span className="font-medium text-sm truncate flex-1">{doc.document_name}</span>
                          <DocumentOcrAction clinicId={clinicId} documentId={doc.id} name={doc.document_name} />
                        </div>
                        <span className="text-xs text-muted-foreground">{format(new Date(doc.created_at), 'MMM d, yyyy')}</span>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0"
                        onClick={(e) => { e.stopPropagation(); handleOpenDocument(doc); }}
                        title="View prescription"
                      >
                        <Eye className="h-3.5 w-3.5 text-category-medicine" />
                      </Button>
                    </div>
                  ))}
                </CollapsibleContent>
              </Collapsible>
            )}

            {/* Other Patient Documents Section */}
            {documents.filter(d => d.document_category !== 'prior_prescription' && d.document_category !== 'historical_case_sheet' && d.source !== 'casesheet_scan').length === 0 && documents.filter(d => d.document_category === 'prior_prescription' || d.document_category === 'historical_case_sheet' || d.source === 'casesheet_scan').length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                No documents uploaded yet
              </div>
            ) : (
              <div className="space-y-2">
                {documents.filter(d => d.document_category !== 'prior_prescription' && d.document_category !== 'historical_case_sheet' && d.source !== 'casesheet_scan').map(doc => (
                  <div
                    key={doc.id}
                    onClick={() => handleOpenDocument(doc)}
                    className="w-full p-2 rounded-lg border bg-background hover:bg-accent/50 transition-colors text-left cursor-pointer flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {getDocTypeIcon(doc.document_type, doc.document_category, doc.source)}
                        <span className="font-medium text-sm truncate flex-1">
                          {doc.document_name}
                        </span>
                        {(doc.document_type === 'pdf' || doc.document_type === 'image') && <DocumentOcrAction clinicId={clinicId} documentId={doc.id} name={doc.document_name} />}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge className={getCategoryBadge(doc.document_category)}>
                          {getCategoryLabel(doc.document_category)}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(doc.created_at), 'MMM d')}
                        </span>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 shrink-0"
                      onClick={(e) => { e.stopPropagation(); handleOpenDocument(doc); }}
                      title="View file"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </TabsContent>

        {/* Journey Tab */}
        <TabsContent value="journey" className="flex-1 min-h-0 min-w-0 m-0 p-2 overflow-hidden">
          <div className="h-full min-w-0 overflow-auto">
            <PatientJourneyTab patientId={patientId} doctorId={doctorId} />
          </div>
        </TabsContent>
      </Tabs>

      {/* Upload Dialog */}
      <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Upload Document</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Document Category</label>
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {patientDocCategories.map(cat => (
                    <SelectItem key={cat.value_code} value={cat.value_code}>
                      {cat.value_label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <label className="text-sm font-medium mb-2 block">Select File</label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx"
                onChange={handleFileSelect}
                className="block w-full text-sm text-muted-foreground
                  file:mr-4 file:py-2 file:px-4
                  file:rounded-md file:border-0
                  file:text-sm file:font-medium
                  file:bg-primary file:text-primary-foreground
                  hover:file:bg-primary/90
                  cursor-pointer"
              />
              <p className="text-xs text-muted-foreground mt-2">
                Max 10MB. Allowed: PDF, Images, Word documents
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Camera Capture Dialog */}
      <DocumentCaptureDialog
        open={showCameraCapture}
        onClose={() => setShowCameraCapture(false)}
        onCapture={async (file) => {
          setShowCameraCapture(false);
          const result = await uploadDocument(file, {
            patientId,
            doctorId,
            sessionId,
            caseSheetId,
            clinicId
          }, selectedCategory);
          if (result) {
            setDocuments(prev => [result, ...prev]);
            setShowUploadDialog(false);
            setSelectedCategory('general');
          }
        }}
        title="Capture Document"
      />

      {/* Document Preview Dialog */}
      <Dialog open={!!selectedDocument} onOpenChange={() => { setSelectedDocument(null); setResolvedDocUrl(null); }}>
        <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <div className="flex items-center gap-2">
              {selectedDocument?.document_category === 'historical_case_sheet' || selectedDocument?.source === 'casesheet_scan' ? (
                <ScanLine className="h-5 w-5 text-amber-600 shrink-0" />
              ) : (
                <FileText className="h-5 w-5 text-primary shrink-0" />
              )}
              <DialogTitle className="truncate text-base">{selectedDocument?.document_name}</DialogTitle>
            </div>
            {selectedDocument?.description && (
              <p className="text-xs text-muted-foreground">{selectedDocument.description}</p>
            )}
          </DialogHeader>

          <div className="flex-1 overflow-auto min-h-[400px] flex items-center justify-center bg-muted/20 rounded border">
            {resolvingDoc ? (
              <div className="flex flex-col items-center gap-2 py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="text-xs text-muted-foreground">Loading document securely...</p>
              </div>
            ) : resolvedDocUrl ? (
              selectedDocument?.document_type === 'image' || (selectedDocument?.mime_type && selectedDocument.mime_type.startsWith('image/')) ? (
                <img 
                  src={resolvedDocUrl} 
                  alt={selectedDocument.document_name}
                  className="w-full max-h-[65vh] object-contain rounded"
                />
              ) : (
                <iframe
                  {...(resolvedDocHtml ? { srcDoc: resolvedDocHtml } : { src: resolvedDocUrl })}
                  title={selectedDocument?.document_name}
                  className="w-full h-[65vh] border rounded bg-white"
                />
              )
            ) : (
              <div className="text-center py-8 text-muted-foreground text-sm">
                Could not load document preview
              </div>
            )}
          </div>

          <div className="flex justify-between items-center gap-2 pt-2">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {selectedDocument?.created_at && (
                <span>Uploaded {format(new Date(selectedDocument.created_at), 'PPP')}</span>
              )}
              {selectedDocument?.source && (
                <Badge variant="outline" className="text-[10px]">
                  {selectedDocument.source}
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => { setSelectedDocument(null); setResolvedDocUrl(null); setResolvedDocHtml(null); }}>
                Close
              </Button>
              {resolvedDocUrl && (
                <Button size="sm" className="gap-1.5 text-xs" onClick={() => { if (selectedDocument) { const win = window.open('about:blank', '_blank'); openDocumentInNewTab(selectedDocument, win); } }}>

                    <ExternalLink className="h-3.5 w-3.5" />
                    Open in New Tab

                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Report Preview Dialog */}
      <Dialog open={!!selectedReport} onOpenChange={() => setSelectedReport(null)}>
        <DialogContent className="max-w-5xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>{selectedReport?.title || 'Report'}</DialogTitle>
          </DialogHeader>
          <ScrollArea className="flex-1 max-h-[70vh]">
            {selectedReport?.reportHtml && (
              <div 
                className="prose prose-sm max-w-none"
                dangerouslySetInnerHTML={{ __html: selectedReport.reportHtml }}
              />
            )}
          </ScrollArea>
          <div className="flex justify-end">
            <Button variant="outline" onClick={() => setSelectedReport(null)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Prescription Preview Dialog */}
      <Dialog open={!!selectedPrescription} onOpenChange={() => setSelectedPrescription(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Prescription {selectedPrescription?.prescription_number}</DialogTitle>
          </DialogHeader>
          <ScrollArea className="max-h-[70vh]">
            <div className="py-4 space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  Issued: {selectedPrescription && format(new Date(selectedPrescription.created_at), 'PPP')}
                </p>
                {selectedPrescription && !selectedPrescription.is_active && (
                  <Badge variant="outline" className="text-muted-foreground">Inactive</Badge>
                )}
              </div>
              {selectedPrescription?.validity_date && (
                <p className="text-sm text-muted-foreground">
                  Valid until: {format(new Date(selectedPrescription.validity_date), 'PPP')}
                </p>
              )}
              
              {/* Medications */}
              <div className="space-y-2">
                <p className="text-sm font-medium flex items-center gap-2">
                  <Pill className="h-4 w-4" />
                  Medications ({selectedPrescription?.prescription_items.length || 0})
                </p>
                {selectedPrescription?.prescription_items.map((item, i) => (
                  <div key={i} className="p-2 bg-muted rounded-lg">
                    <p className="font-medium text-sm">
                      {getMedName(item)}{item.strength ? ` ${item.strength}` : ''}
                    </p>
                    {getMedSubline(item) && (
                      <p className="text-xs text-muted-foreground">{getMedSubline(item)}</p>
                    )}
                    {item.instructions && (
                      <p className="text-xs text-muted-foreground mt-1 italic">{item.instructions}</p>
                    )}
                  </div>
                ))}
              </div>

              {/* Procedures from prescription */}
              {selectedPrescription?.procedures && selectedPrescription.procedures.length > 0 && (
                <div className="pt-2 border-t">
                  <PrescriptionProceduresList
                    prescriptionId={selectedPrescription.id}
                    prescriptionNumber={selectedPrescription.prescription_number}
                    patientId={patientId}
                    doctorId={doctorId}
                    procedures={selectedPrescription.procedures}
                    onBookingCreated={loadAllData}
                  />
                </div>
              )}
            </div>
          </ScrollArea>
          <div className="flex justify-end">
            <Button variant="outline" onClick={() => setSelectedPrescription(null)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {clinicalReportModal && (
        <ClinicalReportModal
          reportType={clinicalReportModal.reportType}
          reportId={clinicalReportModal.reportId}
          patientId={patientId}
          sessionId={clinicalReportModal.sessionId}
          open={!!clinicalReportModal}
          onOpenChange={(open) => { if (!open) setClinicalReportModal(null); }}
        />
      )}

      {/* Consumer Scan Detail Dialog */}
      <Dialog open={!!selectedScanDetail} onOpenChange={() => setSelectedScanDetail(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selectedScanDetail?.scan.product_category === 'medicine' ? (
                <Pill className="h-5 w-5 text-category-medicine" />
              ) : (
                <ShoppingBag className="h-5 w-5 text-category-cosmetic" />
              )}
              {selectedScanDetail?.scan.product_name}
            </DialogTitle>
          </DialogHeader>
          {loadingScanDetail ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : selectedScanDetail && (
            <ScrollArea className="max-h-[60vh]">
              <div className="space-y-4 py-2">
                {/* Product Image */}
                {selectedScanDetail.scan.image_url && (
                  <img 
                    src={selectedScanDetail.scan.image_url} 
                    alt={selectedScanDetail.scan.product_name}
                    className="w-full max-h-48 object-contain rounded-lg border"
                  />
                )}

                {/* Category & Date */}
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="capitalize">
                    {selectedScanDetail.scan.product_category}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {format(new Date(selectedScanDetail.scan.created_at), 'PPP')}
                  </span>
                </div>

                {/* Scores */}
                {(selectedScanDetail.safety_score !== null || selectedScanDetail.authenticity_score !== null) && (
                  <div className="grid grid-cols-3 gap-2 min-w-0">
                    {selectedScanDetail.safety_score !== null && (
                      <div className="p-2 rounded-lg bg-muted text-center">
                        <Shield className="h-4 w-4 mx-auto mb-1 text-scoring-excellent" />
                        <p className="text-lg font-bold">{selectedScanDetail.safety_score}</p>
                        <p className="text-xs text-muted-foreground">Safety</p>
                      </div>
                    )}
                    {selectedScanDetail.authenticity_score !== null && (
                      <div className="p-2 rounded-lg bg-muted text-center">
                        <Shield className="h-4 w-4 mx-auto mb-1 text-category-cosmetic" />
                        <p className="text-lg font-bold">{selectedScanDetail.authenticity_score}</p>
                        <p className="text-xs text-muted-foreground">Authenticity</p>
                      </div>
                    )}
                    {selectedScanDetail.risk_factor_rating !== null && (
                      <div className="p-2 rounded-lg bg-muted text-center">
                        <AlertTriangle className="h-4 w-4 mx-auto mb-1 text-scoring-average" />
                        <p className="text-lg font-bold">{selectedScanDetail.risk_factor_rating}</p>
                        <p className="text-xs text-muted-foreground">Risk</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Warnings */}
                {selectedScanDetail.warnings && selectedScanDetail.warnings.length > 0 && (
                  <div>
                    <p className="text-sm font-medium mb-1 flex items-center gap-1">
                      <AlertTriangle className="h-4 w-4 text-scoring-poor" />
                      Warnings
                    </p>
                    <div className="space-y-1">
                      {selectedScanDetail.warnings.map((w, i) => (
                        <p key={i} className="text-xs text-muted-foreground bg-scoring-poor/10 rounded p-1.5">
                          {w}
                        </p>
                      ))}
                    </div>
                  </div>
                )}

                {/* Ingredients */}
                {selectedScanDetail.ingredients && selectedScanDetail.ingredients.length > 0 && (
                  <div>
                    <p className="text-sm font-medium mb-1">Ingredients</p>
                    <div className="flex flex-wrap gap-1">
                      {selectedScanDetail.ingredients.map((ing, i) => (
                        <Badge key={i} variant="outline" className="text-xs">
                          {ing}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Usage Guidelines */}
                {selectedScanDetail.usage_guidelines && (
                  <div>
                    <p className="text-sm font-medium mb-1">Usage Guidelines</p>
                    <p className="text-xs text-muted-foreground">{selectedScanDetail.usage_guidelines}</p>
                  </div>
                )}

                {!selectedScanDetail.safety_score && !selectedScanDetail.warnings?.length && !selectedScanDetail.ingredients?.length && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No AI analysis available for this scan
                  </p>
                )}
              </div>
            </ScrollArea>
          )}
          <div className="flex justify-end">
            <Button variant="outline" onClick={() => setSelectedScanDetail(null)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <CasesheetScanDialog
        open={showCasesheetScanDialog}
        onOpenChange={setShowCasesheetScanDialog}
        initialPatientId={patientId}
        onSaved={() => {
          loadAllData();
        }}
      />
    </div>
    </DocumentOcrProvider>
  );
};


