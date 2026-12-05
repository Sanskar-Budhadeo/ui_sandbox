import React, { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import {
  FileText,
  Eye,
  GitCompare,
  Plus,
  Loader2,
  LineChart,
  Pill
} from 'lucide-react';

// Import the existing report components
import { ClinicalFacialReport } from './ClinicalFacialReport';
import { ComprehensiveFacialReport } from './ComprehensiveFacialReport';
import { MultiSessionTimeline } from './clinical-components/MultiSessionTimeline';
import { TreatmentPlanModal } from '@/components/doctor/TreatmentPlanModal';
import { useClinicalReport } from '@/hooks/useClinicalReport';
import { AIFeedbackButton } from '@/components/doctor/feedback/AIFeedbackButton';
import { QuickPrescriptionDialog } from '@/doctor/components/QuickPrescriptionDialog';
import DOMPurify from 'dompurify';
import { resolveReportPatient } from '@/lib/reports/resolveReportPatient';

interface UnifiedDoctorFacialReportProps {
  analysis: any; // Can be v1, v2, or v3_clinical format
  patientName: string;
  mode?: 'full' | 'embedded';
  showClinicalActions?: boolean;
}

export const UnifiedDoctorFacialReport: React.FC<UnifiedDoctorFacialReportProps> = ({
  analysis,
  patientName,
  mode = 'full',
  showClinicalActions = true
}) => {
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const [doctorProfile, setDoctorProfile] = useState<{ clinic_name: string | null; clinic_logo_url: string | null } | null>(null);
  const [doctorId, setDoctorId] = useState<string | null>(null);
  const [reportPatient, setReportPatient] = useState<{ patientId: string | null; patientAge: number | null }>({ patientId: null, patientAge: null });

  const [showClinicalReport, setShowClinicalReport] = useState(false);
  const [showComparisonModal, setShowComparisonModal] = useState(false);
  const [showComparePreview, setShowComparePreview] = useState(false);
  const [baselineAnalysis, setBaselineAnalysis] = useState<any>(null);
  const [isLoadingBaseline, setIsLoadingBaseline] = useState(false);
  const [showTimelineModal, setShowTimelineModal] = useState(false);
  const [treatmentModalOpen, setTreatmentModalOpen] = useState(false);
  const [showQuickRx, setShowQuickRx] = useState(false);
  const [selectedSessionForTreatment, setSelectedSessionForTreatment] = useState<{
    sessionId: string;
    analysisId: string;
  } | null>(null);
  const [comparisonData, setComparisonData] = useState<any>(null);
  const [isLoadingComparison, setIsLoadingComparison] = useState(false);

  // Extract primary diagnosis for Quick Rx auto-population
  const diagnosisFromAnalysis = useMemo(() => {
    // Try various analysis data structures
    const primaryDiagnosis = analysis?.primary_diagnosis?.name ||
      analysis?.unified_analysis_data?.clinical_assessment?.primary_diagnosis ||
      analysis?.unified_analysis_data?.diagnostic_assessment?.primary_diagnosis?.name ||
      null;
    return primaryDiagnosis;
  }, [analysis]);

  const patientId = searchParams.get('patientId') || analysis.patient_id;
  const sessionId = searchParams.get('sessionId') || analysis.session_id;

  React.useEffect(() => {
    let active = true;
    setReportPatient({ patientId: null, patientAge: null });
    resolveReportPatient(analysis).then(value => { if (active) setReportPatient(value); })
      .catch(() => { if (active) setReportPatient({ patientId: null, patientAge: null }); });
    return () => { active = false; };
  }, [analysis.patient_id, analysis.session_id, analysis.clinic_id, analysis.created_at]);

  // Fetch doctor's clinic logo and ID
  React.useEffect(() => {
    const fetchDoctorProfile = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          setDoctorId(user.id);
          const { data: profile } = await supabase
            .from('doctor_profiles')
            .select('clinic_name, clinic_logo_url')
            .eq('user_id', user.id)
            .single();
          
          if (profile) {
            setDoctorProfile(profile);
          }
        }
      } catch (error) {
        console.error('Error fetching doctor profile:', error);
      }
    };

    fetchDoctorProfile();
  }, []);

  const {
    clinicalReport,
    isLoading: isGeneratingReport,
    isGenerating,
    generateClinicalReport,
    viewClinicalReport
  } = useClinicalReport(sessionId, analysis.id, patientId);

  // Detect analysis version
  const analysisVersion = analysis?.analysis_version || 'v1';
  const isModernAnalysis = analysisVersion === 'v2' || analysisVersion === 'v3_clinical';

  const handleGenerateClinicalReport = async () => {
    if (!sessionId || !analysis.id || !patientId) {
      toast({
        title: "Missing Information",
        description: "Session, analysis, or patient information is missing",
        variant: "destructive",
      });
      return;
    }

    try {
      const report = await generateClinicalReport(analysis, patientName);

      if (report) {
        setShowClinicalReport(true);
      }
    } catch (error) {
      console.error('Error generating clinical report:', error);
    }
  };

  const handleViewClinicalReport = () => {
    const report = viewClinicalReport();
    if (report) {
      setShowClinicalReport(true);
    }
  };

  const handleGenerateTreatment = () => {
    if (!sessionId || !patientId) {
      toast({
        title: "Missing Information",
        description: "Session or patient information is missing",
        variant: "destructive",
      });
      return;
    }

    setSelectedSessionForTreatment({
      sessionId: sessionId,
      analysisId: analysis.id
    });
    setTreatmentModalOpen(true);
  };

  const handleOpenComparePreview = async () => {
    if (!sessionId || !patientId) {
      toast({
        title: "Missing Information",
        description: "Session or patient information is missing",
        variant: "destructive",
      });
      return;
    }

    setIsLoadingBaseline(true);
    try {
      const currentCreatedAt = analysis?.created_at || new Date().toISOString();
      const { data: priorRows, error: priorErr } = await supabase
        .from('comprehensive_facial_analysis')
        .select('*')
        .eq('patient_id', patientId)
        .neq('session_id', sessionId)
        .lt('created_at', currentCreatedAt)
        .order('created_at', { ascending: false })
        .limit(1);

      if (priorErr) throw priorErr;
      const baseline = priorRows?.[0];
      if (!baseline?.session_id) {
        toast({
          title: "No Baseline Found",
          description: "There is no earlier facial scan for this patient to compare against.",
          variant: "destructive",
        });
        return;
      }
      setBaselineAnalysis(baseline);
      setComparisonData(null);
      setShowComparePreview(true);
    } catch (error: any) {
      console.error('Error loading baseline:', error);
      toast({
        title: "Error",
        description: error?.message || "Failed to load baseline scan.",
        variant: "destructive",
      });
    } finally {
      setIsLoadingBaseline(false);
    }
  };

  const handleGenerateComparison = async () => {
    if (!baselineAnalysis?.session_id || !sessionId || !patientId) return;

    setIsLoadingComparison(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-progress-comparison', {
        body: {
          patientId,
          doctorId: doctorId || analysis?.doctor_id,
          baselineSessionId: baselineAnalysis.session_id,
          followUpSessionId: sessionId,
          analysisType: 'skin_facial',
          treatmentTypes: ['dermatological'],
        },
      });

      if (error) throw error;

      const comparison = data?.comparisonData || data?.comparison;
      if (comparison) {
        setComparisonData(comparison);
        setShowComparePreview(false);
        setShowComparisonModal(true);
        toast({
          title: "Comparison Generated",
          description: "Treatment progress comparison has been generated successfully",
        });
      } else if (data?.error) {
        throw new Error(data.error);
      }
    } catch (error: any) {
      console.error('Error generating comparison:', error);
      toast({
        title: "Error",
        description: error?.message || "Failed to generate comparison. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoadingComparison(false);
    }
  };

  if (!analysis) {
    return (
      <div className="bg-white p-6 shadow-lg rounded-lg">
        <div className="text-center py-12">
          <h2 className="text-xl font-semibold">No analysis data available</h2>
          <p className="text-muted-foreground mt-2">Please complete a facial analysis first.</p>
        </div>
      </div>
    );
  }

  const shouldShowClinicalActions = showClinicalActions && mode === 'full' && sessionId && patientId;

  return (
    <div className="w-full">
      {/* AI Feedback - Always Visible */}
      <div className="flex justify-end mb-4">
        <AIFeedbackButton
          analysisType="facial"
          analysisId={analysis.id}
          size="sm"
          variant="outline"
        />
      </div>

      {/* Clinical Actions Toolbar - Only shown in full mode with clinical context */}
      {shouldShowClinicalActions && (
        <Card className="border-primary/20 bg-gradient-to-r from-primary/5 to-secondary/5 mb-6">
          <CardContent className="p-4">
            <div className="flex flex-wrap gap-2">
              {/* Generate Clinical Report Button */}
              {clinicalReport ? (
                <Button
                  onClick={handleViewClinicalReport}
                  size="sm"
                  variant="outline"
                  disabled={isGeneratingReport}
                  className="h-8"
                >
                  {isGeneratingReport ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                      Loading...
                    </>
                  ) : (
                    <>
                      <Eye className="w-4 h-4 mr-1" />
                      View Clinical Report
                    </>
                  )}
                </Button>
              ) : (
                <Button
                  onClick={handleGenerateClinicalReport}
                  size="sm"
                  variant="outline"
                  disabled={isGenerating}
                  className="h-8"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <FileText className="w-4 h-4 mr-1" />
                      Generate Clinical Report
                    </>
                  )}
                </Button>
              )}

              {/* Multi-Session Timeline Button */}
              <Button
                onClick={() => setShowTimelineModal(true)}
                size="sm"
                variant="outline"
                className="h-8"
              >
                <LineChart className="w-4 h-4 mr-1" />
                Multi-Session Timeline
              </Button>

              {/* Comparison Button */}
              <Button
                onClick={handleOpenComparePreview}
                size="sm"
                variant="outline"
                disabled={isLoadingBaseline}
                className="h-8"
              >
                {isLoadingBaseline ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                    Loading baseline...
                  </>
                ) : (
                  <>
                    <GitCompare className="w-4 h-4 mr-1" />
                    Compare with Baseline
                  </>
                )}
              </Button>

              {/* Generate Treatment Plan Button */}
              <Button
                onClick={handleGenerateTreatment}
                size="sm"
                variant="default"
                className="h-8"
              >
                <Plus className="w-4 h-4 mr-1" />
                Generate Treatment Plan
              </Button>

              {/* Quick Rx Button */}
              <Button
                onClick={() => setShowQuickRx(true)}
                size="sm"
                variant="outline"
                className="h-8 text-primary border-primary/30 hover:bg-primary/10"
              >
                <Pill className="w-4 h-4 mr-1" />
                Quick Rx
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Render the appropriate report based on version */}
      {isModernAnalysis ? (
        <ClinicalFacialReport
          data={analysis.unified_analysis_data && Object.keys(analysis.unified_analysis_data).length ? analysis.unified_analysis_data : analysis.clinical_report || analysis}
          created_at={analysis.created_at}
          patientName={patientName}
          patientId={reportPatient.patientId || undefined}
          patientAge={reportPatient.patientAge}
          clinicName={doctorProfile?.clinic_name || undefined}
          clinicLogoUrl={doctorProfile?.clinic_logo_url || null}
          images={{
            forehead: analysis.forehead_image_url,
            right_cheek: analysis.right_cheek_image_url,
            left_cheek: analysis.left_cheek_image_url,
            chin: analysis.chin_image_url,
            nose: analysis.nose_image_url,
            primary: analysis.primary_image_url
          }}
        />
      ) : (
        <ComprehensiveFacialReport analysis={analysis} />
      )}

      {/* Clinical Report Modal */}
      <Dialog open={showClinicalReport} onOpenChange={setShowClinicalReport}>
        <DialogContent className="max-w-4xl h-[80vh] flex flex-col p-0">
          <DialogHeader className="p-6 pb-4 border-b">
            <DialogTitle>Clinical Report - {patientName}</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto p-6">
            {clinicalReport && (
              <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(clinicalReport.report_html || '') }} />
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Multi-Session Timeline Modal */}
      {showTimelineModal && sessionId && patientId && (
        <Dialog open={showTimelineModal} onOpenChange={setShowTimelineModal}>
          <DialogContent className="max-w-6xl h-[90vh] flex flex-col p-0">
            <DialogHeader className="p-6 pb-4 border-b">
              <div className="flex items-center gap-3">
                <LineChart className="w-6 h-6 text-primary" />
                <DialogTitle className="text-xl font-semibold">
                  Multi-Session Facial Analysis Timeline
                  {patientName && ` - ${patientName}`}
                </DialogTitle>
              </div>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto p-6">
              <MultiSessionTimeline
                patientId={patientId}
                currentSessionId={sessionId}
                analysisType="facial"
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

      {/* Compare Preview Modal — shows baseline vs follow-up before running AI comparison */}
      <Dialog open={showComparePreview} onOpenChange={setShowComparePreview}>
        <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col p-0">
          <DialogHeader className="p-6 pb-4 border-b">
            <DialogTitle className="flex items-center gap-2">
              <GitCompare className="w-5 h-5 text-primary" />
              Review Scans Before Comparison
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Baseline */}
              <div className="border rounded-lg p-4 bg-muted/30">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Baseline</span>
                  <span className="text-xs text-muted-foreground">
                    {baselineAnalysis?.created_at ? new Date(baselineAnalysis.created_at).toLocaleDateString() : ''}
                  </span>
                </div>
                {baselineAnalysis?.primary_image_url ? (
                  <img
                    src={baselineAnalysis.primary_image_url}
                    alt="Baseline scan"
                    className="w-full h-64 object-cover rounded-md border"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-full h-64 flex items-center justify-center rounded-md border bg-muted text-sm text-muted-foreground">
                    No image
                  </div>
                )}
                <p className="mt-3 text-sm text-foreground line-clamp-3">
                  {baselineAnalysis?.overall_assessment || baselineAnalysis?.summary || 'Prior facial analysis'}
                </p>
              </div>

              {/* Follow-up (current) */}
              <div className="border rounded-lg p-4 bg-primary/5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold uppercase tracking-wide text-primary">Latest (Follow-up)</span>
                  <span className="text-xs text-muted-foreground">
                    {analysis?.created_at ? new Date(analysis.created_at).toLocaleDateString() : ''}
                  </span>
                </div>
                {analysis?.primary_image_url ? (
                  <img
                    src={analysis.primary_image_url}
                    alt="Follow-up scan"
                    className="w-full h-64 object-cover rounded-md border"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-full h-64 flex items-center justify-center rounded-md border bg-muted text-sm text-muted-foreground">
                    No image
                  </div>
                )}
                <p className="mt-3 text-sm text-foreground line-clamp-3">
                  {analysis?.overall_assessment || analysis?.summary || 'Current facial analysis'}
                </p>
              </div>
            </div>
          </div>
          <div className="border-t p-4 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowComparePreview(false)} disabled={isLoadingComparison}>
              Cancel
            </Button>
            <Button onClick={handleGenerateComparison} disabled={isLoadingComparison}>
              {isLoadingComparison ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Comparing...
                </>
              ) : (
                <>
                  <GitCompare className="w-4 h-4 mr-2" />
                  Compare
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>


      {/* Comparison Modal */}
      <Dialog open={showComparisonModal} onOpenChange={setShowComparisonModal}>
        <DialogContent className="max-w-6xl h-[90vh] flex flex-col p-0">
          <DialogHeader className="p-6 pb-4 border-b">
            <DialogTitle>Treatment Progress Comparison</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto p-6">
            {comparisonData && (
              <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(comparisonData.comparison_report || '') }} />
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Treatment Planning Modal */}
      {selectedSessionForTreatment && (
        <TreatmentPlanModal
          open={treatmentModalOpen}
          onOpenChange={setTreatmentModalOpen}
          sessionId={selectedSessionForTreatment.sessionId}
          analysisId={selectedSessionForTreatment.analysisId}
          patientId={patientId || ''}
          mode="generate"
        />
      )}

      {/* Quick Prescription Dialog */}
      {patientId && doctorId && (
        <QuickPrescriptionDialog
          open={showQuickRx}
          onOpenChange={setShowQuickRx}
          patientId={patientId}
          patientName={patientName}
          doctorId={doctorId}
          sessionId={sessionId || undefined}
          reportType="facial"
          diagnosisFromAnalysis={diagnosisFromAnalysis}
        />
      )}
    </div>
  );
};
