import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { supabase } from '@/integrations/supabase/client';
import { doctorClinicId } from '@/lib/doctorClinic';
import { loadProcedureReportSession } from '@/lib/auditedQueries';
import { useToast } from '@/hooks/use-toast';
import { useClinicalReport } from '@/hooks/useClinicalReport';
import { useComparisonAnalysis } from '@/hooks/useComparisonAnalysis';

import { UnifiedDoctorHairReport } from '@/components/reports/hair/UnifiedDoctorHairReport';
import { TargetedSkinHtmlReport } from '@/components/reports/TargetedSkinHtmlReport';
import { UnifiedDoctorFacialReport } from '@/components/reports/facial/UnifiedDoctorFacialReport';
import { PatientSummaryGenerator } from '@/components/reports/facial/clinical-components/PatientSummaryGenerator';
import { TreatmentProgressComparison } from '@/components/reports/facial/clinical-components/TreatmentProgressComparison';
import { MultiSessionTimeline } from '@/components/reports/facial/clinical-components/MultiSessionTimeline';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { 
  FileText,
  Eye,
  Scissors,
  Stethoscope,
  ArrowLeft,
  Calendar,
  Brain,
  Loader2,
  Plus,
  GitCompare,
  LineChart,
  CheckCircle,
  Edit,
  Download
} from 'lucide-react';

import { TreatmentPlanModal } from '@/components/doctor/TreatmentPlanModal';
import { TreatmentApprovalDialog } from '@/components/doctor/TreatmentApprovalDialog';
import { TreatmentSuggestionModal } from '@/components/doctor/TreatmentSuggestionModal';
import { QuickPrescriptionDialog } from '@/doctor/components/QuickPrescriptionDialog';
import { Mic } from 'lucide-react';
import { SendReportWhatsApp } from '@/components/reports/SendReportWhatsApp';
import { buildPrintElement } from '@/utils/buildPrintElement';
import { useReportLayout } from '@/hooks/useReportLayout';
import { useClinicWatermarkSettings } from '@/hooks/useClinicWatermarkSettings';
import { WatermarkLayer } from '@/lib/print/watermark';
import '@/components/reports/print-styles.css';
import { getDummyDoctorReportDetail, isDummyDoctorReportId } from '@/doctor/data/dummyDoctorReports';
import { useReportsViewMode } from '@/doctor/hooks/useReportsViewMode';
import { ModernUnifiedReportView } from '@/doctor/components/ModernUnifiedReportView';

type ReportType = 'facial' | 'hair' | 'skin';

const tableForType = (reportType: ReportType) =>
  reportType === 'skin'
    ? 'targeted_skin_analysis'
    : reportType === 'facial'
      ? 'comprehensive_facial_analysis'
      : 'comprehensive_hair_analysis';

const analysisTypeAliases: Record<ReportType, string[]> = {
  skin: ['skin', 'targeted_skin', 'targeted'],
  facial: ['facial', 'face', 'comprehensive_facial'],
  hair: ['hair', 'comprehensive_hair'],
};

const matchesReportType = (value: any, reportType: ReportType) => {
  const normalized = String(value ?? '').toLowerCase();
  if (!normalized) return true;
  return analysisTypeAliases[reportType].some((alias) => normalized.includes(alias));
};

const normalizeUnifiedAnalysisRow = (row: any, reportType: ReportType) => ({
  ...row,
  source_table: 'analysis_results',
  analysis_data: row?.analysis_data ?? {},
  image_url: Array.isArray(row?.image_urls) ? row.image_urls[0] ?? null : null,
  additional_image_urls: Array.isArray(row?.image_urls) ? row.image_urls.slice(1) : [],
  primary_diagnosis: row?.analysis_data?.classification?.primary_prediction ?? row?.analysis_context ?? null,
  primary_diagnosis_confidence: row?.confidence_score ?? null,
  region: row?.analysis_context ?? reportType,
});

export default function DoctorUnifiedReport() {
  const { type, id } = useParams<{ type: string; id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isDoctor, loading } = useDoctorAuth();
  const { toast } = useToast();
  const { isModern, setViewMode } = useReportsViewMode();

  // Action availability (Print / Download / WhatsApp) is governed from
  // Super Admin → AI Prompts & Report Studio (report_layouts.settings).
  const layoutReportType =
    type === 'facial' ? 'comprehensive_facial'
    : type === 'hair' ? 'comprehensive_hair'
    : 'targeted_skin';
  const { setting: layoutSetting } = useReportLayout('doctor', layoutReportType, 'doctor');
  const allowDownload = layoutSetting('allow_download');
  const allowPrint = layoutSetting('allow_print');
  const allowShare = layoutSetting('allow_share');


  
  const [reportData, setReportData] = useState<any>(null);
  const [patientName, setPatientName] = useState<string>('');
  const [voiceRxOpen, setVoiceRxOpen] = useState(false);
  const [patientPhone, setPatientPhone] = useState<string>('');
  const [clinicName, setClinicName] = useState<string>('');
  const [clinicLogoUrl, setClinicLogoUrl] = useState<string | null>(null);
  const [clinicId, setClinicId] = useState<string | null>(null);
  const { data: watermarkSettings } = useClinicWatermarkSettings(clinicId);
  const [isLoading, setIsLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(true);
  const [treatmentPlanId, setTreatmentPlanId] = useState<string | null>(null);
  const [canGenerateTreatment, setCanGenerateTreatment] = useState(false);
  const [showClinicalReport, setShowClinicalReport] = useState(false);
  const [treatmentModalOpen, setTreatmentModalOpen] = useState(false);
  const [selectedSessionForTreatment, setSelectedSessionForTreatment] = useState<{
    sessionId: string;
    analysisId: string;
  } | null>(null);
  const [existingTreatmentPlan, setExistingTreatmentPlan] = useState<any>(null);
  const [isLoadingTreatment, setIsLoadingTreatment] = useState(false);
  const [comparisonData, setComparisonData] = useState<any>(null);
  const [showComparisonModal, setShowComparisonModal] = useState(false);
  const [showTimelineModal, setShowTimelineModal] = useState(false);
  const [showApprovalDialog, setShowApprovalDialog] = useState(false);
  const [canGenerateComparison, setCanGenerateComparison] = useState(false);
  const [baselineSessionId, setBaselineSessionId] = useState<string | null>(null);
  const [isProcedureSession, setIsProcedureSession] = useState(false);
  const [procedureReportData, setProcedureReportData] = useState<any>(null);
  const [procedureLoading, setProcedureLoading] = useState(false);

  const patientId = searchParams.get('patientId');
  const sessionId = searchParams.get('sessionId');
  const appointmentId = searchParams.get('appointmentId');
  const resolvedReportId = reportData?.id || id;

  const { 
    isLoading: isGeneratingComparison, 
    generateComparison,
    getComparisonBySession 
  } = useComparisonAnalysis();

  

  const {
    clinicalReport,
    isLoading: isGeneratingReport,
    isGenerating,
    generateClinicalReport,
    viewClinicalReport
  } = useClinicalReport(reportData?.session_id || sessionId, resolvedReportId, reportData?.patient_id);

  const handleClose = () => {
    setIsOpen(false);
    const fromPage = searchParams.get('from');
    
    // Navigate back to where the user came from
    if (fromPage === 'reports') {
      navigate('/doctor/reports');
    } else if (fromPage === 'feedback') {
      navigate('/doctor/ai-feedback');
    } else if (patientId) {
      navigate(`/doctor/patient/${patientId}`);
    } else {
      navigate('/doctor/patients');
    }
  };

  useEffect(() => {
    if (loading) return;
    
    if (!isDoctor || !user) {
      navigate('/doctor/login', { replace: true });
      return;
    }

    if (!type || !id) {
      toast({
        title: "Missing Parameters",
        description: "Report type and ID are required",
        variant: "destructive",
      });
      navigate('/doctor/sessions');
      return;
    }

    loadReport();
  }, [loading, isDoctor, user, type, id]);

  const loadReport = async () => {
    if (!type || !id) return;

    if (isDummyDoctorReportId(id)) {
      const dummy = getDummyDoctorReportDetail(type, id);
      if (dummy) {
        setReportData(dummy.record);
        setPatientName(dummy.patientName);
        setPatientPhone(dummy.patientPhone);
        setIsLoading(false);
        return;
      }
    }

    try {
      if (!['facial', 'hair', 'skin'].includes(type)) {
        throw new Error(`Unknown report type: ${type}`);
      }

      const reportType = type as ReportType;
      const table = tableForType(reportType);

      const fetchByAnalysisId = async (analysisId: string) => {
        const { data, error } = await (supabase as any)
          .from(table)
          .select('*')
          .eq('id', analysisId)
          .maybeSingle();
        if (error) throw error;
        return data;
      };

      const fetchLatestForSession = async (sid: string | null) => {
        if (!sid) return null;
        let query = (supabase as any)
          .from(table)
          .select('*')
          .eq('session_id', sid)
          .order('created_at', { ascending: false })
          .limit(1);
        if (patientId) query = query.eq('patient_id', patientId);
        const { data, error } = await query.maybeSingle();
        if (error) throw error;
        return data;
      };

      const fetchUnified = async (filter: 'id' | 'session_id' | 'scan_id', value: string | null) => {
        if (!value) return null;
        const { data, error } = await (supabase as any)
          .from('analysis_results')
          .select('*')
          .eq(filter, value)
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(5);
        if (error) throw error;
        const row = (data || []).find((item: any) => matchesReportType(item?.analysis_type, reportType));
        return row ? normalizeUnifiedAnalysisRow(row, reportType) : null;
      };

      let reportData = await fetchByAnalysisId(id);

      if (!reportData) {
        const { data: bridgeRows, error: bridgeError } = await (supabase as any)
          .from('analysis_scans')
          .select('analysis_id, analysis_type, created_at')
          .eq('scan_id', id)
          .in('analysis_type', analysisTypeAliases[reportType])
          .order('created_at', { ascending: false })
          .limit(3);
        if (bridgeError) throw bridgeError;
        const linkedId = bridgeRows?.[0]?.analysis_id;
        if (linkedId) reportData = await fetchByAnalysisId(linkedId);
      }

      if (!reportData && reportType === 'skin') {
        const { data: scanLinked, error: scanError } = await (supabase as any)
          .from(table)
          .select('*')
          .eq('scan_id', id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (scanError) throw scanError;
        reportData = scanLinked;
      }

      if (!reportData) reportData = await fetchLatestForSession(sessionId || id);

      if (!reportData) {
        const possibleAppointmentId = appointmentId || id;
        const { data: appt, error: apptError } = await supabase
          .from('appointments')
          .select('linked_analysis_id, ai_scan_session_id, scan_session_id, patient_id, doctor_id')
          .eq('id', possibleAppointmentId)
          .maybeSingle();
        if (apptError) throw apptError;

        if ((appt as any)?.linked_analysis_id) reportData = await fetchByAnalysisId((appt as any).linked_analysis_id);
        if (!reportData) reportData = await fetchLatestForSession((appt as any)?.ai_scan_session_id ?? (appt as any)?.scan_session_id ?? null);

        if (!reportData) {
          const { data: sessions, error: sessionError } = await supabase
            .from('patient_scan_sessions')
            .select('id')
            .eq('appointment_id', possibleAppointmentId)
            .order('created_at', { ascending: false })
            .limit(10);
          if (sessionError) throw sessionError;
          for (const session of sessions || []) {
            reportData = await fetchLatestForSession((session as any).id);
            if (reportData) break;
          }
        }
      }

      if (!reportData) {
        reportData = await fetchUnified('id', id) ?? await fetchUnified('scan_id', id) ?? await fetchUnified('session_id', sessionId || id);
      }

      if (!reportData) throw new Error('Report not found for this scan, session, or appointment.');

      if ((reportData as any).session_id && !searchParams.get('sessionId')) {
        const currentUrl = new URL(window.location.href);
        currentUrl.searchParams.set('sessionId', (reportData as any).session_id);
        window.history.replaceState({}, '', currentUrl.toString());
      }

      // Load patient name if patientId is provided
      if (patientId || reportData.patient_id) {
        const { data: patientData, error: patientError } = await supabase
          .from('profiles')
          .select('full_name, phone')
          .eq('id', patientId || reportData.patient_id)
          .maybeSingle();

        if (patientError) throw patientError;
        setPatientName(patientData?.full_name || 'Unknown Patient');
        if (patientData?.phone) setPatientPhone(patientData.phone);
      }

      // Fetch clinic branding from session doctor (works for staff logins too)
      if (reportData.session_id) {
        const { data: sessionData } = await supabase
          .from('patient_scan_sessions')
          .select('doctor_id, session_category')
          .eq('id', reportData.session_id)
          .maybeSingle();

        if (sessionData?.doctor_id) {
          const { data: doctorData } = await supabase
            .from('doctor_profiles')
            .select('clinic_name, clinic_logo_url, clinic_id')
            .eq('user_id', sessionData.doctor_id)
            .maybeSingle();

          if (doctorData) {
            setClinicName(doctorData.clinic_name || '');
            setClinicLogoUrl(doctorData.clinic_logo_url || null);
            if (doctorData.clinic_id) {
              setClinicId(doctorData.clinic_id);
            }
            console.log('[DoctorUnifiedReport] Clinic branding loaded:', {
              clinicName: doctorData.clinic_name,
              clinicLogoUrl: doctorData.clinic_logo_url
            });
          }
        }

        // Check if this is a procedure session
        if (sessionData?.session_category === 'procedure') {
          setIsProcedureSession(true);
          await loadProcedureReport(reportData.scan_id, reportData.patient_id);
        }
      }

      // Check for associated treatment plan for the SPECIFIC session
      const currentSessionId = reportData.session_id || sessionId;
      console.log('🔍 Checking treatment for session:', currentSessionId);
      console.log('📄 Report data:', { reportId: reportData.id, sessionId: reportData.session_id, urlSessionId: sessionId });
      
      if (currentSessionId) {
        const { data: treatmentPlan, error: treatmentError } = await supabase
          .from('treatment_suggestions')
          .select('id, session_id, approval_status')
          .eq('session_id', currentSessionId)
          .eq('approval_status', 'approved')
          .maybeSingle();

        console.log('💊 Treatment query result:', { treatmentPlan, treatmentError });

        if (treatmentPlan && !treatmentError) {
          console.log('✅ Found treatment plan for current session:', treatmentPlan.id);
          setTreatmentPlanId(treatmentPlan.id);
        } else {
          console.log('❌ No treatment plan found for current session, can generate new one');
          setTreatmentPlanId(null);
          // Can generate treatment if we have a session and patient
          setCanGenerateTreatment(true);
        }
      } else {
        console.log('⚠️ No session ID available, cannot check/generate treatment');
        setTreatmentPlanId(null);
        setCanGenerateTreatment(false);
      }

      setReportData(reportData);
      
      // Load existing treatment plan for this specific session/patient
      await loadTreatmentPlan(currentSessionId, patientId || reportData.patient_id);
      
      // Check if this session can have a comparison (facial analysis with baseline)
      await checkComparisonAvailability(currentSessionId, patientId || reportData.patient_id);
    } catch (error) {
      console.error('Error loading report:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to load the requested report';
      toast({
        title: "Error Loading Report",
        description: errorMessage,
        variant: "destructive",
      });
      navigate('/doctor/sessions');
    } finally {
      setIsLoading(false);
    }
  };

  const loadProcedureReport = async (scanId: string | null, procedurePatientId: string) => {
    try {
      setProcedureLoading(true);

      setProcedureReportData(null);
      if (!scanId) return;
      const clinicId = await doctorClinicId(user?.id);
      const procedureSession = await loadProcedureReportSession(clinicId, procedurePatientId, scanId);

      if (!procedureSession) {
        console.log('No procedure session found for this session');
        return;
      }

      // Get procedure report
      const { data: report, error: reportError } = await (supabase as any)
        .from('procedure_reports')
        .select('*')
        .eq('procedure_session_id', procedureSession.id)
        .maybeSingle();

      if (reportError) {
        console.error('Error fetching procedure report:', reportError);
        return;
      }

      // Combine procedure session info with report data
      setProcedureReportData({
        ...report,
        session_number: procedureSession.session_number,
        procedure_name: procedureSession.procedure_bookings?.clinic_procedures?.procedure_name
      });
    } catch (error) {
      console.error('Error loading procedure report:', error);
    } finally {
      setProcedureLoading(false);
    }
  };

  const loadTreatmentPlan = async (sessionId: string | null, patientId: string) => {
    if (!sessionId || !patientId) return;
    
    setIsLoadingTreatment(true);
    try {
      console.log('Loading treatment plan for:', { sessionId, patientId });
      
      const { data: sessionData, error: sessionError } = await supabase
        .from('treatment_suggestions')
        .select('*')
        .eq('patient_id', patientId)
        .eq('session_id', sessionId)
        .in('approval_status', ['approved', 'pending'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
        
      if (!sessionError && sessionData) {
        console.log('Found treatment plan for current session:', sessionData);
        setExistingTreatmentPlan(sessionData);
      } else {
        console.log('No treatment plan found for current session');
        setExistingTreatmentPlan(null);
      }
      
    } catch (error) {
      console.error('Error loading treatment plan:', error);
    } finally {
      setIsLoadingTreatment(false);
    }
  };

  const checkComparisonAvailability = async (sessionId: string | null, patientId: string) => {
    if (!sessionId || !patientId) {
      setCanGenerateComparison(false);
      return;
    }
    
    // Support both facial and skin analysis
    if (type !== 'facial' && type !== 'skin') {
      setCanGenerateComparison(false);
      return;
    }

    try {
      // Check if session has a baseline_session_id
      const { data: sessionData, error: sessionError } = await supabase
        .from('patient_scan_sessions')
        .select('baseline_session_id, session_type')
        .eq('id', sessionId)
        .maybeSingle();

      if (sessionError || !sessionData?.baseline_session_id) {
        setCanGenerateComparison(false);
        return;
      }

      setBaselineSessionId(sessionData.baseline_session_id);

      // Check if comparison already exists
      const existingComparison = await getComparisonBySession(sessionId, patientId, type as 'facial' | 'hair' | 'skin');
      
      if (existingComparison) {
        setComparisonData(existingComparison);
        setCanGenerateComparison(true);
      } else {
        // Check if both baseline and follow-up analyses exist
        const analysisTable = type === 'facial' 
          ? 'comprehensive_facial_analysis' 
          : 'targeted_skin_analysis';
          
        const { data: baselineAnalysis } = await supabase
          .from(analysisTable)
          .select('id')
          .eq('session_id', sessionData.baseline_session_id)
          .maybeSingle();

        const { data: followupAnalysis } = await supabase
          .from(analysisTable)
          .select('id')
          .eq('session_id', sessionId)
          .maybeSingle();

        setCanGenerateComparison(!!(baselineAnalysis && followupAnalysis));
      }
    } catch (error) {
      console.error('Error checking comparison availability:', error);
      setCanGenerateComparison(false);
    }
  };

  const handleGenerateComparison = async () => {
    if (!user || !reportData || !sessionId || !baselineSessionId || !patientId) {
      toast({
        title: "Missing Information",
        description: "Required data for comparison is not available",
        variant: "destructive",
      });
      return;
    }

    try {
      const comparison = await generateComparison(
        patientId,
        user.id,
        baselineSessionId,
        sessionId,
        // Analyses are stored as 'targeted_skin'; passing the route's 'skin'
        // made the comparison function look for rows that never exist (#9/#14).
        (type === 'skin' ? 'targeted_skin' : type) as 'facial' | 'hair' | 'targeted_skin',
        []
      );

      if (comparison) {
        setComparisonData(comparison);
        setShowComparisonModal(true);
      }
    } catch (error) {
      console.error('Error generating comparison:', error);
    }
  };

  const getReportIcon = (reportType: string) => {
    switch (reportType) {
      case 'facial':
        return Eye;
      case 'hair':
        return Scissors;
      case 'skin':
        return Stethoscope;
      default:
        return FileText;
    }
  };

  const getReportTitle = (reportType: string) => {
    switch (reportType) {
      case 'facial':
        return 'Comprehensive Facial Analysis';
      case 'hair':
        return 'Comprehensive Hair Analysis';
      case 'skin':
        return 'Targeted Skin Analysis';
      default:
        return 'Medical Report';
    }
  };

  const renderProcedureMetrics = () => {
    if (!procedureReportData) {
      return (
        <Card>
          <CardContent className="py-12 text-center">
            <Loader2 className="w-8 h-8 animate-spin mx-auto text-muted-foreground mb-4" />
            <p className="text-sm text-muted-foreground">Loading procedure metrics...</p>
          </CardContent>
        </Card>
      );
    }

    // Support both new JSON schema (report_data) and legacy columns (baseline_metrics / progress_metrics)
    const raw = procedureReportData;
    const data = raw.report_data || {
      baseline_metrics: raw.baseline_metrics,
      clinical_findings: raw.clinical_findings,
      expected_outcomes: raw.expected_outcomes,
      progress_metrics: raw.progress_metrics,
    };
    const isBaseline = raw.report_type === 'baseline';

    if (isBaseline) {
      return (
        <div className="space-y-6">
          <Card>
            <CardContent className="pt-6">
              <div className="space-y-4">
                <div>
                  <h3 className="font-semibold mb-2">Baseline Assessment</h3>
                  {data.baseline_metrics && (
                    <div className="grid grid-cols-2 gap-4 mt-4">
                      <div>
                        <p className="text-sm text-muted-foreground">Overall Condition</p>
                        <p className="text-2xl font-bold text-primary">
                          {data.baseline_metrics.overall_condition_score || 'N/A'}/10
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Severity Level</p>
                        <Badge variant="secondary">{data.baseline_metrics.severity_level || 'N/A'}</Badge>
                      </div>
                    </div>
                  )}
                </div>
                {data.clinical_findings && data.clinical_findings.length > 0 && (
                  <div>
                    <h4 className="font-medium mb-2">Clinical Findings</h4>
                    <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground">
                      {data.clinical_findings.map((finding: any, i: number) => (
                        <li key={i}>{finding.severity} - {finding.location}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {data.expected_outcomes && (
                  <div>
                    <h4 className="font-medium mb-2">Expected Outcomes</h4>
                    <p className="text-sm text-muted-foreground">{data.expected_outcomes.timeline}</p>
                    <p className="text-lg font-bold text-primary mt-2">
                      {data.expected_outcomes.realistic_improvement}% improvement expected
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      );
    }

    // Progress report
    return (
      <div className="space-y-6">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center mb-6">
              <p className="text-4xl font-bold text-primary">
                {data.progress_metrics?.overall_improvement || 0}%
              </p>
              <p className="text-sm text-muted-foreground">Overall Improvement</p>
            </div>
            {data.progress_metrics?.metric_changes && (
              <div className="space-y-2">
                <h4 className="font-medium mb-3">Metric Changes</h4>
                {data.progress_metrics.metric_changes.map((change: any, i: number) => (
                  <div key={i} className="flex items-center justify-between p-3 rounded border">
                    <span className="text-sm font-medium">{change.metric}</span>
                    <span className="text-sm">{change.baseline} → {change.current}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  };

  const renderReport = () => {
    if (!reportData || !type) {
      console.error('[DoctorUnifiedReport] Missing data:', { reportData: !!reportData, type });
      return null;
    }

    try {
      console.log('[DoctorUnifiedReport] Rendering report:', { type, analysisId: reportData.id, isProcedureSession });

      const comprehensiveAnalysisContent = () => {
        switch (type) {
          case 'hair':
            return (
              <UnifiedDoctorHairReport 
                analysis={reportData}
                patientName={patientName}
                mode="embedded"
              />
            );
          case 'skin':
            return (
              <TargetedSkinHtmlReport 
                htmlReport={reportData.html_report || '<p>No report data available</p>'} 
                patientName={patientName}
                analysisData={reportData}
                clinicName={clinicName}
                clinicLogoUrl={clinicLogoUrl}
              />
            );
          case 'facial':
            return (
              <UnifiedDoctorFacialReport 
                analysis={reportData}
                patientName={patientName}
                mode="embedded"
              />
            );
          default:
            return null;
        }
      };

      // If this is a procedure session, show tabs
      if (isProcedureSession) {
        return (
          <Tabs defaultValue="analysis" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="analysis" className="text-sm">
                <Stethoscope className="w-4 h-4 mr-2" />
                Comprehensive Analysis
              </TabsTrigger>
              <TabsTrigger value="procedure" className="text-sm">
                <LineChart className="w-4 h-4 mr-2" />
                Procedure Progress
              </TabsTrigger>
            </TabsList>

            <TabsContent value="analysis" className="mt-0">
              <div className="relative">
                <WatermarkLayer
                  scope={type === 'hair' ? 'hair_trichoscopy_reports' : 'diagnostic_reports'}
                  settings={watermarkSettings}
                  clinicLogoUrl={clinicLogoUrl}
                  clinicName={clinicName}
                />
                {comprehensiveAnalysisContent()}
              </div>
            </TabsContent>

            <TabsContent value="procedure" className="mt-0">
              {procedureLoading ? (
                <Card>
                  <CardContent className="py-12">
                    <div className="flex flex-col items-center space-y-3">
                      <Loader2 className="w-8 h-8 animate-spin text-primary" />
                      <p className="text-sm text-muted-foreground">Loading procedure metrics...</p>
                    </div>
                  </CardContent>
                </Card>
              ) : procedureReportData ? (
                renderProcedureMetrics()
              ) : (
                <Card>
                  <CardContent className="py-12 text-center">
                    <FileText className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-sm text-muted-foreground">
                      Procedure report is being generated. Please check back shortly.
                    </p>
                  </CardContent>
                </Card>
              )}
            </TabsContent>
          </Tabs>
        );
      }

      // Regular clinical session - no tabs
      return (
        <div className="relative">
          <WatermarkLayer
            scope={type === 'hair' ? 'hair_trichoscopy_reports' : 'diagnostic_reports'}
            settings={watermarkSettings}
            clinicLogoUrl={clinicLogoUrl}
            clinicName={clinicName}
          />
          {comprehensiveAnalysisContent()}
        </div>
      );
    } catch (error) {
      console.error('[DoctorUnifiedReport] Error rendering report:', error);
      return (
        <Card>
          <CardContent className="py-12 text-center">
            <FileText className="w-16 h-16 text-destructive mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">
              Error Loading Report
            </h3>
            <p className="text-muted-foreground mb-4">
              There was an error rendering this report. Please try refreshing the page.
            </p>
            <p className="text-xs text-muted-foreground">
              {error instanceof Error ? error.message : 'Unknown error'}
            </p>
          </CardContent>
        </Card>
      );
    }
  };

  if (!type || !id) {
    return (
      <Dialog open={isOpen} onOpenChange={(open) => { if (!open) handleClose(); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-destructive">Missing Parameters</DialogTitle>
          </DialogHeader>
          <div className="p-4 text-center">
            <p className="text-muted-foreground">Report type and ID are required.</p>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (loading || isLoading) {
    return (
      <Dialog open={isOpen} onOpenChange={(open) => { if (!open) handleClose(); }}>
        <DialogContent className="max-w-md">
          <div className="p-8 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading report...</p>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (!reportData) {
    return (
      <Dialog open={isOpen} onOpenChange={(open) => { if (!open) handleClose(); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-destructive">Report Not Found</DialogTitle>
          </DialogHeader>
          <div className="p-4 text-center">
            <FileText className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">The requested report could not be found.</p>
          </div>
        </DialogContent>
      </Dialog>
    );
  }


  const ReportIcon = getReportIcon(type || '');

  const resolvePrintClinicBranding = async () => {
    let resolvedClinicName: string | undefined = clinicName || undefined;
    let resolvedClinicLogoUrl: string | null = clinicLogoUrl || null;

    if (isDummyDoctorReportId(id)) {
      return {
        resolvedClinicName: resolvedClinicName || 'Aurora Skin & Wellness Clinic',
        resolvedClinicLogoUrl,
      };
    }

    if (!resolvedClinicLogoUrl && reportData?.session_id) {
      const { data: sessionRow } = await supabase
        .from('patient_scan_sessions')
        .select('doctor_id')
        .eq('id', reportData.session_id)
        .maybeSingle();

      if (sessionRow?.doctor_id) {
        const { data: doctorProfile } = await supabase
          .from('doctor_profiles')
          .select('clinic_name, clinic_logo_url')
          .eq('user_id', sessionRow.doctor_id)
          .maybeSingle();

        if (doctorProfile) {
          resolvedClinicName = resolvedClinicName || doctorProfile.clinic_name || undefined;
          resolvedClinicLogoUrl = resolvedClinicLogoUrl || doctorProfile.clinic_logo_url || null;
        }
      }
    }

    if (!resolvedClinicLogoUrl) {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (authUser) {
        const { data: profile } = await supabase
          .from('doctor_profiles')
          .select('clinic_name, clinic_logo_url')
          .eq('user_id', authUser.id)
          .maybeSingle();

        if (profile) {
          resolvedClinicName = resolvedClinicName || profile.clinic_name || undefined;
          resolvedClinicLogoUrl = resolvedClinicLogoUrl || profile.clinic_logo_url || null;
        }
      }
    }

    return { resolvedClinicName, resolvedClinicLogoUrl };
  };

  const handleDownloadPdfReport = async () => {
    if (!type || !reportData) return;
    const safePatientName = patientName || 'Patient';

    try {
      const { printWindowPdf } = await import('@/utils/printWindowPdf');
      const { FacialReportPrint } = await import('@/components/reports/facial/FacialReportPrint');
      const { HairReportPrint } = await import('@/components/reports/hair/HairReportPrint');
      const { TargetedSkinReportPrint } = await import('@/components/reports/skin/TargetedSkinReportPrint');

      const { resolvedClinicName, resolvedClinicLogoUrl } = await resolvePrintClinicBranding();

      let facialDataForPrint: any = reportData;
      if (type === 'facial' && (reportData as any)?.unified_analysis_data) {
        facialDataForPrint = {
          ...reportData,
          ...(reportData as any).unified_analysis_data,
          created_at: reportData.created_at,
          patient_id: reportData.patient_id,
          id: reportData.id,
        };
      }

      const reportTypeLabel = type === 'facial' ? 'Facial' : type === 'hair' ? 'Hair' : 'Targeted_Skin';
      const filename = `${safePatientName}_${reportTypeLabel}_Report`;

      let element: React.ReactElement;
      if (type === 'facial') {
        element = (
          <FacialReportPrint
            data={facialDataForPrint}
            patientName={safePatientName}
            clinicName={resolvedClinicName}
            clinicLogoUrl={resolvedClinicLogoUrl}
            created_at={facialDataForPrint.created_at}
          />
        );
      } else if (type === 'hair') {
        element = (
          <HairReportPrint
            analysis={reportData}
            patientName={safePatientName}
            clinicName={resolvedClinicName}
            clinicLogoUrl={resolvedClinicLogoUrl}
          />
        );
      } else {
        element = (
          <TargetedSkinReportPrint
            analysisData={reportData}
            patientName={safePatientName}
            clinicName={resolvedClinicName}
            clinicLogoUrl={resolvedClinicLogoUrl}
          />
        );
      }

      const success = await printWindowPdf(element, filename, {
        settings: watermarkSettings,
        scope: type === 'hair' ? 'hair_trichoscopy_reports' : 'diagnostic_reports',
        logoUrl: resolvedClinicLogoUrl,
        clinicName: resolvedClinicName,
      });
      if (!success) {
        toast({
          title: 'Pop-up Blocked',
          description: 'Please allow pop-ups and try again.',
          variant: 'destructive',
        });
      }
    } catch (error) {
      console.error('Error generating PDF:', error);
      toast({
        title: 'Error',
        description: 'Failed to generate PDF. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const handlePrintReport = async () => {
    if (!type || !reportData) return;
    if (type === 'hair') {
      await handleDownloadPdfReport();
      return;
    }

    try {
      const { resolvedClinicName, resolvedClinicLogoUrl } = await resolvePrintClinicBranding();
      const printDataKey = `print-report-${resolvedReportId}-${Date.now()}`;
      const payload = {
        reportData,
        patientName: patientName || 'Patient',
        clinicName: resolvedClinicName || '',
        clinicLogoUrl: resolvedClinicLogoUrl || null,
        type,
      };

      localStorage.setItem(printDataKey, JSON.stringify(payload));
      localStorage.setItem(`${printDataKey}:ttl`, String(Date.now() + 2 * 60 * 1000));

      const url = `/doctor/report/print/${type}/${resolvedReportId}?key=${encodeURIComponent(printDataKey)}`;
      window.open(url, '_blank', 'noopener');
    } catch (error) {
      console.error('[Print] Error preparing print data:', error);
      toast({
        title: 'Print Failed',
        description: 'Could not prepare report for printing',
        variant: 'destructive',
      });
    }
  };

  if (isModern && !isProcedureSession && (type === 'facial' || type === 'hair' || type === 'skin')) {
    return (
      <>
        <ModernUnifiedReportView
          type={type}
          reportData={reportData}
          patientName={patientName}
          patientPhone={patientPhone}
          clinicName={clinicName}
          clinicLogoUrl={clinicLogoUrl}
          allowPrint={allowPrint}
          allowDownload={allowDownload}
          allowShare={allowShare}
          onBack={handleClose}
          onSwitchToClassic={() => setViewMode('classic')}
          onOpenVoiceRx={() => setVoiceRxOpen(true)}
          onPrint={handlePrintReport}
          onDownloadPdf={handleDownloadPdfReport}
        />
        {voiceRxOpen && (
          <QuickPrescriptionDialog
            open={voiceRxOpen}
            onOpenChange={setVoiceRxOpen}
            patientId={patientId || reportData?.patient_id || ''}
            patientName={patientName}
            sessionId={reportData?.session_id || sessionId || undefined}
          />
        )}
      </>
    );
  }

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => { if (!open) handleClose(); }}>
        <DialogContent className="w-[calc(100vw-1rem)] sm:w-full max-w-7xl h-[92dvh] max-h-[92dvh] flex flex-col overflow-hidden p-0">
        <DialogHeader className="shrink-0 p-4 sm:p-6 pb-4 border-b">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClose}
              className="h-8 w-8 p-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="flex items-center gap-3 flex-1">
              <ReportIcon className="w-6 h-6 text-primary" />
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <DialogTitle className="text-xl font-semibold">
                    {isProcedureSession && procedureReportData?.procedure_name 
                      ? `${procedureReportData.procedure_name} - Session ${procedureReportData.session_number}`
                      : `${getReportTitle(type || '')}${patientName ? ` - ${patientName}` : ''}`
                    }
                  </DialogTitle>
                  {isProcedureSession && procedureReportData?.session_number === 1 && (
                    <Badge variant="default" className="ml-2">Baseline Report</Badge>
                  )}
                  {isProcedureSession && procedureReportData?.session_number && procedureReportData.session_number > 1 && (
                    <Badge variant="secondary" className="ml-2">Progress Report</Badge>
                  )}
                </div>
                {isProcedureSession && patientName && (
                  <p className="text-sm text-muted-foreground mt-1">
                    Patient: {patientName} • {reportData?.created_at ? new Date(reportData.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : ''}
                  </p>
                )}
              </div>
            </div>
            
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setViewMode('modern')}
                className="h-8 text-xs"
              >
                Modern View
              </Button>
              {/* Multi-Session Timeline Button */}
              {reportData && sessionId && patientId && (
                <Button
                  onClick={() => setShowTimelineModal(true)}
                  variant="outline"
                  size="sm"
                  className="h-8"
                >
                  <LineChart className="w-4 h-4 md:mr-1" />
                  <span className="hidden md:inline">Multi-Session Timeline</span>
                </Button>
              )}

              {/* Progress Comparison Button */}
              {canGenerateComparison && (
                <Button
                  onClick={() => {
                    if (comparisonData) {
                      setShowComparisonModal(true);
                    } else {
                      handleGenerateComparison();
                    }
                  }}
                  disabled={isGeneratingComparison}
                  variant={comparisonData ? "default" : "outline"}
                  size="sm"
                  className="h-8"
                >
                  {isGeneratingComparison ? (
                    <Loader2 className="w-4 h-4 animate-spin md:mr-1" />
                  ) : (
                    <GitCompare className="w-4 h-4 md:mr-1" />
                  )}
                  <span className="hidden md:inline">
                    {comparisonData ? 'View Progress' : 'Generate Progress'}
                  </span>
                </Button>
              )}

              {/* Generate AI Clinical Report Button */}
              {reportData && (
                <Button
                  onClick={() => {
                    if (clinicalReport) {
                      setShowClinicalReport(true);
                    } else {
                      generateClinicalReport(reportData, patientName || 'Unknown Patient');
                    }
                  }}
                  disabled={isGenerating || isGeneratingReport}
                  variant="outline"
                  size="sm"
                  className="h-8"
                >
                  {isGenerating || isGeneratingReport ? (
                    <Loader2 className="w-4 h-4 animate-spin md:mr-1" />
                  ) : (
                    <Brain className="w-4 h-4 md:mr-1" />
                  )}
                  <span className="hidden md:inline">{clinicalReport ? 'View AI Report' : 'Generate AI Report'}</span>
                </Button>
              )}

              {/* Generate Treatment Button */}
              {existingTreatmentPlan ? (
                <Button
                  onClick={() => {
                    setSelectedSessionForTreatment({
                      sessionId: reportData.session_id || sessionId || '',
                      analysisId: reportData.id
                    });
                    setTreatmentModalOpen(true);
                  }}
                  size="sm"
                  variant="default"
                  className="h-8"
                  disabled={isLoadingTreatment}
                >
                  {isLoadingTreatment ? (
                    <Loader2 className="w-4 h-4 animate-spin md:mr-1" />
                  ) : (
                    <Eye className="w-4 h-4 md:mr-1" />
                  )}
                  <span className="hidden md:inline">
                    View Treatment ({existingTreatmentPlan.approval_status === 'pending' ? 'Pending Review' : 
                                   existingTreatmentPlan.approval_status === 'approved' ? 'Approved' :
                                   existingTreatmentPlan.approval_status === 'completed' ? 'Completed' :
                                   existingTreatmentPlan.approval_status === 'rejected' ? 'Rejected' :
                                   existingTreatmentPlan.approval_status})
                  </span>
                </Button>
              ) : (
                canGenerateTreatment && user && reportData.patient_id && (
                  <Button
                    onClick={() => {
                      setSelectedSessionForTreatment({
                        sessionId: reportData.session_id || sessionId || '',
                        analysisId: reportData.id
                      });
                      setTreatmentModalOpen(true);
                    }}
                    size="sm"
                    variant="outline"
                    className="h-8"
                    disabled={isLoadingTreatment}
                  >
                    {isLoadingTreatment ? (
                      <Loader2 className="w-4 h-4 animate-spin md:mr-1" />
                    ) : (
                      <Plus className="w-4 h-4 md:mr-1" />
                    )}
                    <span className="hidden md:inline">Generate Treatment</span>
                  </Button>
                )
              )}
              
              {/* Patient Summary Report Button - Replaces Follow-up */}
              {type === 'facial' && reportData?.clinical_report && (
                <PatientSummaryGenerator
                  analysisData={reportData.clinical_report}
                  reportSource={reportData}
                  patientName={patientName}
                  patientId={reportData.patient_id}
                />
              )}
              
              {/* Voice Prescription Scribe Button */}
              {user && reportData.patient_id && (
<>
                  <Button variant="outline" size="icon" className="h-8 w-8" title="Voice prescription" onClick={() => setVoiceRxOpen(true)}>
                    <Mic className="h-4 w-4" />
                  </Button>
                  <QuickPrescriptionDialog
                    open={voiceRxOpen}
                    onOpenChange={setVoiceRxOpen}
                    patientId={reportData.patient_id}
                    patientName={patientName}
                    doctorId={user.id}
                    sessionId={reportData.session_id || sessionId || undefined}
                    initialTab="voice"
                    analysisContext={`${type} analysis for ${patientName}`}
                  />
                </>
              )}

              {/* WhatsApp Send Button */}
              {allowShare && reportData && type && (
                <SendReportWhatsApp
                  analysisId={resolvedReportId || ''}
                  analysisType={type as 'facial' | 'hair' | 'skin'}
                  patientName={patientName || 'Patient'}
                  patientPhone={patientPhone || undefined}
                  patientId={reportData?.patient_id || patientId || undefined}
                  clinicId={clinicId || undefined}
                  variant="outline"
                  size="sm"
                  className="h-8"
                  printElement={buildPrintElement({
                    category: type as 'facial' | 'hair' | 'skin',
                    analysisData: reportData,
                    patientName: patientName || 'Patient',
                    clinicName: clinicName || undefined,
                    clinicLogoUrl,
                  }) || undefined}
                />
              )}
              
              {/* Print Report Button */}
              {allowPrint && (
              <Button
                variant="outline"
                size="sm"
                className="h-8"
                onClick={async () => {
                  try {
                    // For hair reports: Use printWindowPdf (same as Download PDF)
                    if (type === 'hair') {
                      const { printWindowPdf } = await import('@/utils/printWindowPdf');
                      const { HairReportPrint } = await import('@/components/reports/hair/HairReportPrint');
                      
                      let printClinicName = clinicName;
                      let printClinicLogoUrl = clinicLogoUrl;
                      
                      if (!printClinicName && reportData.session_id) {
                        const { data: sessionRow } = await supabase
                          .from('patient_scan_sessions')
                          .select('doctor_id')
                          .eq('id', reportData.session_id)
                          .maybeSingle();
                        if (sessionRow?.doctor_id) {
                          const { data: dp } = await supabase
                            .from('doctor_profiles')
                            .select('clinic_name, clinic_logo_url')
                            .eq('user_id', sessionRow.doctor_id)
                            .maybeSingle();
                          if (dp) {
                            printClinicName = dp.clinic_name || undefined;
                            printClinicLogoUrl = dp.clinic_logo_url || null;
                          }
                        }
                      }
                      
                      const element = (
                        <HairReportPrint
                          analysis={reportData}
                          patientName={patientName}
                          clinicName={printClinicName}
                          clinicLogoUrl={printClinicLogoUrl}
                        />
                      );
                      const success = await printWindowPdf(element, `${patientName}_Hair_Report`, {
                        settings: watermarkSettings,
                        scope: 'hair_trichoscopy_reports',
                        logoUrl: printClinicLogoUrl,
                        clinicName: printClinicName,
                      });
                      if (!success) {
                        toast({
                          title: "Pop-up Blocked",
                          description: "Please allow pop-ups and try again.",
                          variant: "destructive",
                        });
                      }
                      return;
                    }

                    // For other reports: Use localStorage + postMessage
                    const printDataKey = `print-report-${resolvedReportId}-${Date.now()}`;
                    const payload = {
                      reportData,
                      patientName,
                      type,
                      id: resolvedReportId,
                      patientId: reportData?.patient_id || patientId,
                      sessionId: reportData?.session_id || sessionId,
                      clinicName,
                      clinicLogoUrl,
                    };

                    console.log('[Print] Creating print data with key:', printDataKey);
                    console.log('[Print] Payload size:', JSON.stringify(payload).length, 'bytes');
                    
                    // Write to localStorage with TTL
                    localStorage.setItem(printDataKey, JSON.stringify(payload));
                    localStorage.setItem(`${printDataKey}:ttl`, String(Date.now() + 2 * 60 * 1000));
                    
                    console.log('[Print] Data written to localStorage');
                    
                    // Open the print window with the key
                    const url = `/doctor/report/print/${type}/${resolvedReportId}?key=${encodeURIComponent(printDataKey)}`;
                    console.log('[Print] Opening window with URL:', url);
                    
                    const printWin = window.open(url, '_blank', 'width=1200,height=900');
                    
                    if (!printWin) {
                      toast({
                        title: "Popup Blocked",
                        description: "Please allow popups to print reports",
                        variant: "destructive",
                      });
                    } else {
                      const targetOrigin = window.location.origin;

                      const onMessage = (event: MessageEvent) => {
                        if (event.origin !== targetOrigin) return;
                        if (event.source === printWin && (event as any).data?.type === 'PRINT_WINDOW_READY') {
                          console.log('[Print] Handshake received, sending payload via postMessage');
                          try {
                            printWin.postMessage({ type: 'PRINT_REPORT_PAYLOAD', payload }, targetOrigin);
                          } catch (e) {
                            console.warn('[Print] postMessage failed:', e);
                          }
                          window.removeEventListener('message', onMessage);
                        }
                      };

                      window.addEventListener('message', onMessage);

                      // Fallback: try sending after a short delay in case READY was missed
                      setTimeout(() => {
                        if (printWin && !printWin.closed) {
                          console.log('[Print] Fallback: sending payload via postMessage after delay');
                          try {
                            printWin.postMessage({ type: 'PRINT_REPORT_PAYLOAD', payload }, targetOrigin);
                          } catch (e) {
                            console.warn('[Print] Fallback postMessage failed:', e);
                          }
                        }
                      }, 1200);
                    }
                  } catch (error) {
                    console.error('[Print] Error preparing print data:', error);
                    toast({
                      title: "Print Failed",
                      description: "Could not prepare report for printing",
                      variant: "destructive",
                    });
                  }
                }}
              >
                <FileText className="w-4 h-4 md:mr-1" />
                <span className="hidden md:inline">Print</span>
              </Button>
              )}

              {/* Download PDF Button */}
              {allowDownload && (
              <Button
                variant="outline"
                size="sm"
                className="h-8"
                onClick={async () => {
                  if (!type || !patientName) return;
                  
                  try {
                    const { printWindowPdf } = await import('@/utils/printWindowPdf');
                    const { FacialReportPrint } = await import('@/components/reports/facial/FacialReportPrint');
                    const { HairReportPrint } = await import('@/components/reports/hair/HairReportPrint');
                    const { TargetedSkinReportPrint } = await import('@/components/reports/skin/TargetedSkinReportPrint');
                    
                    // Fetch clinic branding
                    let clinicName: string | undefined;
                    let clinicLogoUrl: string | null = null;

                    if (reportData.session_id) {
                      const { data: sessionRow } = await supabase
                        .from('patient_scan_sessions')
                        .select('doctor_id')
                        .eq('id', reportData.session_id)
                        .maybeSingle();

                      if (sessionRow?.doctor_id) {
                        const { data: doctorProfile } = await supabase
                          .from('doctor_profiles')
                          .select('clinic_name, clinic_logo_url')
                          .eq('user_id', sessionRow.doctor_id)
                          .maybeSingle();

                        if (doctorProfile) {
                          clinicName = doctorProfile.clinic_name || undefined;
                          clinicLogoUrl = doctorProfile.clinic_logo_url || null;
                        }
                      }
                    }

                    if (!clinicLogoUrl) {
                      const { data: { user } } = await supabase.auth.getUser();
                      if (user) {
                        const { data: profile } = await supabase
                          .from('doctor_profiles')
                          .select('clinic_name, clinic_logo_url')
                          .eq('user_id', user.id)
                          .maybeSingle();
                        
                        if (profile) {
                          clinicName = clinicName || profile.clinic_name || undefined;
                          clinicLogoUrl = clinicLogoUrl || profile.clinic_logo_url || null;
                        }
                      }
                    }
                    
                    // Normalize facial data
                    let facialDataForPrint: any = reportData;
                    if (type === 'facial' && (reportData as any)?.unified_analysis_data) {
                      facialDataForPrint = {
                        ...reportData,
                        ...(reportData as any).unified_analysis_data,
                        created_at: reportData.created_at,
                        patient_id: reportData.patient_id,
                        id: reportData.id,
                      };
                    }

                    const reportTypeLabel = type === 'facial' ? 'Facial' : type === 'hair' ? 'Hair' : 'Targeted_Skin';
                    const filename = `${patientName}_${reportTypeLabel}_Report`;

                    let element: React.ReactElement;
                    if (type === 'facial') {
                      element = (
                        <FacialReportPrint
                          data={facialDataForPrint}
                          patientName={patientName}
                          clinicName={clinicName}
                          clinicLogoUrl={clinicLogoUrl}
                          created_at={facialDataForPrint.created_at}
                        />
                      );
                    } else if (type === 'hair') {
                      element = (
                        <HairReportPrint
                          analysis={reportData}
                          patientName={patientName}
                          clinicName={clinicName}
                          clinicLogoUrl={clinicLogoUrl}
                        />
                      );
                    } else {
                      element = (
                        <TargetedSkinReportPrint
                          analysisData={reportData}
                          patientName={patientName}
                          clinicName={clinicName}
                          clinicLogoUrl={clinicLogoUrl}
                        />
                      );
                    }

                    const success = await printWindowPdf(element, filename, {
                      settings: watermarkSettings,
                      scope: type === 'hair' ? 'hair_trichoscopy_reports' : 'diagnostic_reports',
                      logoUrl: clinicLogoUrl,
                      clinicName: clinicName,
                    });
                    if (!success) {
                      toast({
                        title: "Pop-up Blocked",
                        description: "Please allow pop-ups and try again.",
                        variant: "destructive",
                      });
                    }
                  } catch (error) {
                    console.error('Error generating PDF:', error);
                    toast({
                      title: "Error",
                      description: "Failed to generate PDF. Please try again.",
                      variant: "destructive",
                    });
                  }
                }}
              >
                <Download className="w-4 h-4 md:mr-1" />
                <span className="hidden md:inline">Download PDF</span>
              </Button>
              )}
            </div>
          </div>
          <p className="text-sm text-muted-foreground mt-2 ml-12">
            Generated on {new Date(reportData.created_at).toLocaleDateString()}
          </p>
        </DialogHeader>
        
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto overscroll-contain p-3 sm:p-6 report-content [-webkit-overflow-scrolling:touch]">
          {renderReport()}
        </div>
      </DialogContent>
    </Dialog>

    {/* Clinical Report Modal */}
    {showClinicalReport && clinicalReport && (
      <Dialog open={showClinicalReport} onOpenChange={setShowClinicalReport}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Brain className="w-5 h-5 text-primary" />
              AI Clinical Report - {patientName}
            </DialogTitle>
          </DialogHeader>
          <div 
            className="prose max-w-none"
            dangerouslySetInnerHTML={{ __html: clinicalReport.report_html }}
          />
        </DialogContent>
      </Dialog>
    )}

    {/* Treatment Plan Modal */}
    {selectedSessionForTreatment && (
      <TreatmentPlanModal
        open={treatmentModalOpen}
        onOpenChange={setTreatmentModalOpen}
        mode={existingTreatmentPlan ? 'view' : 'generate'}
        sessionId={selectedSessionForTreatment.sessionId}
        analysisId={selectedSessionForTreatment.analysisId}
        patientId={patientId || reportData.patient_id || ''}
        existingTreatmentPlan={existingTreatmentPlan}
        doctorId={user?.id || ''}
        onTreatmentSaved={async () => {
          // Reload treatment plan when saved
          await loadTreatmentPlan(
            selectedSessionForTreatment.sessionId, 
            patientId || reportData.patient_id || ''
          );
          // Close modal after state is updated
          setTreatmentModalOpen(false);
        }}
      />
    )}

    {/* Multi-Session Timeline Modal */}
    {showTimelineModal && reportData && sessionId && patientId && (
      <Dialog open={showTimelineModal} onOpenChange={setShowTimelineModal}>
        <DialogContent className="max-w-6xl h-[90vh] flex flex-col p-0">
          <DialogHeader className="p-6 pb-4 border-b">
            <div className="flex items-center gap-3">
              <LineChart className="w-6 h-6 text-primary" />
              <DialogTitle className="text-xl font-semibold">
                Multi-Session Timeline
                {patientName && ` - ${patientName}`}
              </DialogTitle>
            </div>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto p-6">
            <MultiSessionTimeline
              patientId={patientId}
              currentSessionId={sessionId}
              analysisType={type as 'facial' | 'skin' | 'hair'}
            />
          </div>
          <div className="border-t p-4 flex justify-end">
            <Button onClick={() => setShowTimelineModal(false)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    )}

    {/* Progress Comparison Modal */}
    {showComparisonModal && comparisonData && (
      <Dialog open={showComparisonModal} onOpenChange={setShowComparisonModal}>
        <DialogContent className="max-w-6xl h-[90vh] flex flex-col p-0">
          <DialogHeader className="p-6 pb-4 border-b">
            <div className="flex items-center gap-3">
              <GitCompare className="w-6 h-6 text-primary" />
              <DialogTitle className="text-xl font-semibold">
                Progress Comparison Report
                {patientName && ` - ${patientName}`}
              </DialogTitle>
            </div>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto p-6">
            <TreatmentProgressComparison comparisonData={comparisonData} />
          </div>
          <div className="border-t p-4 flex justify-between">
            <Button
              variant="outline"
              onClick={() => handleGenerateComparison()}
              disabled={isGeneratingComparison}
            >
              {isGeneratingComparison ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  Regenerating...
                </>
              ) : (
                'Regenerate Comparison'
              )}
            </Button>
            <Button onClick={() => setShowComparisonModal(false)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    )}

  </>
  );
}
