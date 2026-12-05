import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from "framer-motion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useToast } from '@/hooks/use-toast';
import { useSearchParams } from 'react-router-dom';
import { SafeMarkdown } from '@/components/ui/SafeMarkdown';
import { supabase } from '@/integrations/supabase/client';
import { 
  FileText,
  Eye,
  GitCompare,
  Plus,
  Loader2,
  LineChart,
  Target,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import { DatabaseComprehensiveHairAnalysis, DatabaseRegionAnalysis } from '@/types/database-hair-analysis';
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { useClinicalReport } from '@/hooks/useClinicalReport';
import { useTreatmentRecommendations } from '@/hooks/useTreatmentRecommendations';
import { AIFeedbackButton } from '@/components/doctor/feedback/AIFeedbackButton';

// Importing all necessary sub-components
import { DoctorReportHeader } from './DoctorReportHeader';
import { HairScoreHero } from './HairScoreHero';
import { HairChartsSection } from './HairChartsSection';
import { RegionalHealthVisual } from './RegionalHealthVisual';
import { KeyMetricsGrid } from './KeyMetricsGrid';
import { ClinicalSummaryCard } from './ClinicalSummaryCard';
import { QualityConfidenceMetrics } from './QualityConfidenceMetrics';
import { IndividualImageAnalysisTab } from './IndividualImageAnalysisTab';
import { DifferentialDiagnosisPanel } from './DifferentialDiagnosisPanel';
import { TrichoScoreboardPanel } from './TrichoScoreboardPanel';
import { TreatmentPlanModal } from '@/components/doctor/TreatmentPlanModal';
import { MultiSessionTimeline } from '@/components/reports/facial/clinical-components/MultiSessionTimeline';
import { QuickPrescriptionDialog } from '@/doctor/components/QuickPrescriptionDialog';
import DOMPurify from 'dompurify';

// Section animation wrapper
const SectionWrapper: React.FC<{ children: React.ReactNode; delay?: number }> = ({ children, delay = 0 }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.6, delay }}
  >
    {children}
  </motion.div>
);

interface UnifiedDoctorHairReportProps {
  analysis: DatabaseComprehensiveHairAnalysis;
  patientName: string;
  mode?: 'full' | 'embedded';
  showClinicalActions?: boolean;
  clinicName?: string;
  clinicLogoUrl?: string | null;
}

export const UnifiedDoctorHairReport: React.FC<UnifiedDoctorHairReportProps> = ({ 
  analysis, 
  patientName,
  mode = 'full',
  showClinicalActions = true,
  clinicName,
  clinicLogoUrl
}) => {
  const { isMobile } = useMobileDetection();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const [doctorId, setDoctorId] = useState<string | null>(null);
  
  const [showClinicalReport, setShowClinicalReport] = useState(false);
  const [showComparisonModal, setShowComparisonModal] = useState(false);
  const [showTimelineModal, setShowTimelineModal] = useState(false);
  const [treatmentModalOpen, setTreatmentModalOpen] = useState(false);
  const [showQuickRx, setShowQuickRx] = useState(false);
  const [selectedSessionForTreatment, setSelectedSessionForTreatment] = useState<{
    sessionId: string;
    analysisId: string;
  } | null>(null);
  const [comparisonData, setComparisonData] = useState<any>(null);
  const [isLoadingComparison, setIsLoadingComparison] = useState(false);
  const [showAllRegions, setShowAllRegions] = useState(false);
  const [expandedRegions, setExpandedRegions] = useState<Record<string, boolean>>({});

  // Fetch doctor ID on mount
  useEffect(() => {
    const fetchDoctorId = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setDoctorId(user.id);
      }
    };
    fetchDoctorId();
  }, []);

  // Extract primary diagnosis for Quick Rx auto-population
  const diagnosisFromAnalysis = useMemo(() => {
    const overall = analysis?.overall_analysis as any;
    return overall?.primary_diagnosis?.name || 
           overall?.primary_diagnosis?.diagnosis ||
           overall?.diagnosis?.name ||
           null;
  }, [analysis]);

  const patientId = searchParams.get('patientId') || analysis.patient_id;
  const sessionId = searchParams.get('sessionId') || analysis.session_id;

  // Filter regions by health score - only show concerning regions by default
  const regionData = useMemo(() => {
    const regions = [
      { key: 'frontal', name: 'Frontal', analysis: analysis.frontal_analysis, imageUrl: analysis.frontal_image_url },
      { key: 'crown', name: 'Crown', analysis: analysis.crown_analysis, imageUrl: analysis.crown_image_url },
      { key: 'left', name: 'Left Side', analysis: analysis.left_side_analysis, imageUrl: analysis.left_side_image_url },
      { key: 'right', name: 'Right Side', analysis: analysis.right_side_analysis, imageUrl: analysis.right_side_image_url },
      { key: 'back', name: 'Back', analysis: analysis.back_analysis, imageUrl: analysis.back_image_url },
      { key: 'macro', name: 'Macro', analysis: analysis.macro_analysis, imageUrl: analysis.macro_image_url },
    ];

    return regions.map(region => ({
      ...region,
      healthScore: region.analysis?.region_health_score || region.analysis?.health_score || 75,
      needsAttention: (region.analysis?.region_health_score || region.analysis?.health_score || 75) < 70
    })).sort((a, b) => a.healthScore - b.healthScore); // Sort by score, worst first
  }, [analysis]);

  const concerningRegions = regionData.filter(r => r.needsAttention);
  const normalRegions = regionData.filter(r => !r.needsAttention);
  const displayedRegions = showAllRegions ? regionData : concerningRegions;

  // Extract key findings from overall analysis
  const keyFindings = useMemo(() => {
    const findings: Array<{ type: string; text: string; severity: string }> = [];
    const overall = analysis?.overall_analysis as any || {};
    
    if (overall.primary_diagnosis?.name) {
      findings.push({
        type: 'diagnosis',
        text: overall.primary_diagnosis.name,
        severity: overall.primary_diagnosis.severity_level || 'moderate'
      });
    }
    
    if (Array.isArray(overall.primary_concerns) && overall.primary_concerns.length > 0) {
      overall.primary_concerns.slice(0, 3).forEach((concern: string) => {
        findings.push({ type: 'concern', text: concern, severity: 'moderate' });
      });
    }
    
    return findings;
  }, [analysis]);

  const toggleRegion = (key: string) => {
    setExpandedRegions(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const {
    clinicalReport,
    isLoading: isGeneratingReport,
    isGenerating,
    generateClinicalReport,
    viewClinicalReport
  } = useClinicalReport(sessionId, analysis.id, patientId);

  const {
    isGenerating: isLoadingTreatment
  } = useTreatmentRecommendations();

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

  const handleViewClinicalReport = async () => {
    if (!sessionId || !patientId) {
      toast({
        title: "Missing Information",
        description: "Session or patient information is missing",
        variant: "destructive",
      });
      return;
    }

    try {
      const report = await viewClinicalReport();
      if (report) {
        setShowClinicalReport(true);
      }
    } catch (error) {
      console.error('Error viewing clinical report:', error);
    }
  };

  const handleGenerateTreatment = async () => {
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

  const handleGenerateComparison = async () => {
    if (!sessionId || !patientId) {
      toast({
        title: "Missing Information",
        description: "Session or patient information is missing",
        variant: "destructive",
      });
      return;
    }

    setIsLoadingComparison(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-comparison', {
        body: {
          currentAnalysisId: analysis.id,
          patientId: patientId,
          sessionId: sessionId,
          analysisType: 'hair'
        }
      });

      if (error) throw error;

      if (data?.comparison) {
        setComparisonData(data.comparison);
        setShowComparisonModal(true);
        toast({
          title: "Comparison Generated",
          description: "Treatment progress comparison has been generated successfully",
        });
      }
    } catch (error) {
      console.error('Error generating comparison:', error);
      toast({
        title: "Error",
        description: "Failed to generate comparison. Please try again.",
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
          <p className="text-muted-foreground mt-2">Please complete a hair analysis first.</p>
        </div>
      </div>
    );
  }

  const shouldShowClinicalActions = showClinicalActions && mode === 'full' && sessionId && patientId;

  return (
    <div className="w-full max-w-7xl mx-auto px-2 sm:px-4 lg:px-6 print:max-w-none print:px-0 space-y-8">
      {/* Report Header with Actions */}
      <SectionWrapper>
        <DoctorReportHeader 
          analysis={analysis}
          patientName={patientName}
          analysisType="hair"
          clinicName={clinicName}
          clinicLogoUrl={clinicLogoUrl}
          onGenerateReport={handleGenerateClinicalReport}
          onViewReport={handleViewClinicalReport}
          onCompare={handleGenerateComparison}
          onGenerateTreatment={handleGenerateTreatment}
          onViewTimeline={() => setShowTimelineModal(true)}
          onQuickRx={() => setShowQuickRx(true)}
          isGeneratingReport={isGeneratingReport || isGenerating}
          isLoadingComparison={isLoadingComparison}
          isLoadingTreatment={isLoadingTreatment}
          hasReport={!!clinicalReport}
          showActions={Boolean(shouldShowClinicalActions)}
        />
      </SectionWrapper>

      {/* Visual Score Hero */}
      <SectionWrapper delay={0.1}>
        <HairScoreHero analysis={analysis} />
      </SectionWrapper>

      {/* Clinical Summary — Medikno diagnosis preserved */}
      <SectionWrapper delay={0.12}>
        <ClinicalSummaryCard analysis={analysis} />
      </SectionWrapper>

      <SectionWrapper delay={0.13}>
        <DifferentialDiagnosisPanel analysis={analysis} />
      </SectionWrapper>

      {/* Traya-style scoreboard + regional comparison */}
      <SectionWrapper delay={0.14}>
        <TrichoScoreboardPanel analysis={analysis} />
      </SectionWrapper>

      {/* Charts Section */}
      <SectionWrapper delay={0.15}>
        <HairChartsSection analysis={analysis} />
      </SectionWrapper>

      {/* Regional Health Visual Map */}
      <SectionWrapper delay={0.2}>
        <RegionalHealthVisual analysis={analysis} />
      </SectionWrapper>

      {/* Key Metrics Grid */}
      <SectionWrapper delay={0.25}>
        <KeyMetricsGrid analysis={analysis} />
      </SectionWrapper>

      {/* Quality Metrics */}
      <SectionWrapper delay={0.3}>
        <QualityConfidenceMetrics analysis={analysis} /></SectionWrapper>

      {/* Medical Disclaimer */}
      <SectionWrapper delay={0.8}>
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-xs text-yellow-900 print:bg-gray-50 print:border-gray-300 print:text-gray-700">
          <strong>Medical Disclaimer:</strong> This AI-generated report is for informational purposes only and does not constitute professional medical advice. Always consult with a qualified healthcare provider for diagnosis and treatment.
        </div>
      </SectionWrapper>

      {/* Medikno Footer */}
      <SectionWrapper delay={0.9}>
        <div className="text-center text-xs text-gray-500 pt-4 border-t border-gray-200 print:text-gray-600">
          <div className="font-bold text-gray-900 mb-1">Karsun Inno LLP</div>
          <div>Generated: {new Date(analysis.created_at || new Date()).toLocaleDateString()}</div>
          <div className="mt-2">© {new Date().getFullYear()} All rights reserved</div>
        </div>
      </SectionWrapper>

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
                  Multi-Session Hair Analysis Timeline
                  {patientName && ` - ${patientName}`}
                </DialogTitle>
              </div>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto p-6">
              <MultiSessionTimeline
                patientId={patientId}
                currentSessionId={sessionId}
                analysisType="hair"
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

      {/* Comparison Modal */}
      <Dialog open={showComparisonModal} onOpenChange={setShowComparisonModal}>
        <DialogContent className="max-w-6xl h-[90vh] flex flex-col p-0">
          <DialogHeader className="p-6 pb-4 border-b">
            <DialogTitle>Treatment Progress Comparison</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto p-6">
            {comparisonData && (
              <SafeMarkdown content={comparisonData.comparison_report} />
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
          reportType="hair"
          diagnosisFromAnalysis={diagnosisFromAnalysis}
        />
      )}
    </div>
  );
};
