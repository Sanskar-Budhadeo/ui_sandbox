import React from "react";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FileText, GitCompare, Plus, Eye, Loader2, LineChart, Pill } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { getScoringTextColor, getScoringBgColor } from "@/components/ui/scoring-colors";
import { AIFeedbackButton } from "@/components/doctor/feedback/AIFeedbackButton";
import { MEDIKNO_LOGO_URL } from '@/lib/constants';
import { useReportPatient } from '@/hooks/useReportPatient';

interface DoctorReportHeaderProps {
  analysis: any;
  patientName: string;
  patientId?: string;
  doctorId?: string;
  sessionId?: string;
  analysisType?: 'facial' | 'hair' | 'skin';
  clinicName?: string;
  clinicLogoUrl?: string | null;
  onGenerateReport?: () => void;
  onViewReport?: () => void;
  onCompare?: () => void;
  onGenerateTreatment?: () => void;
  onViewTimeline?: () => void;
  onQuickRx?: () => void;
  isGeneratingReport?: boolean;
  isLoadingComparison?: boolean;
  isLoadingTreatment?: boolean;
  hasReport?: boolean;
  showActions?: boolean;
}

export const DoctorReportHeader: React.FC<DoctorReportHeaderProps> = ({
  analysis,
  patientName,
  patientId: explicitPatientId,
  analysisType = 'hair',
  clinicName,
  clinicLogoUrl,
  onGenerateReport,
  onViewReport,
  onCompare,
  onGenerateTreatment,
  onViewTimeline,
  onQuickRx,
  isGeneratingReport,
  isLoadingComparison,
  isLoadingTreatment,
  hasReport,
  showActions = true
}) => {
  const reportPatient = useReportPatient(analysis);
  const displayPatientId =
    reportPatient.patientId ||
    (explicitPatientId && !/^[0-9a-f]{8}-/i.test(explicitPatientId) ? explicitPatientId : null);

  const formattedDate = analysis?.created_at
    ? format(new Date(analysis.created_at), "MMMM d, yyyy")
    : format(new Date(), "MMMM d, yyyy");

  const healthScore = typeof analysis.overall_health_score === 'number' 
    ? analysis.overall_health_score 
    : parseInt(String(analysis.overall_health_score), 10) || 0;

  const overallAnalysis = analysis?.overall_analysis || {};
  const primaryDiagnosisRaw = overallAnalysis?.primary_diagnosis;
  const primaryDiagnosis =
    typeof primaryDiagnosisRaw === 'string'
      ? primaryDiagnosisRaw
      : (primaryDiagnosisRaw?.name || primaryDiagnosisRaw?.diagnosis || primaryDiagnosisRaw?.classification_stage || "Assessment in progress");

  const diagnosticConfidence = analysis?.diagnostic_confidence || 85;

  // Find most affected regions
  const regions = ['frontal', 'crown', 'left_side', 'right_side', 'back'];
  const affectedRegions = regions
    .map(region => {
      const regionData = analysis[`${region}_analysis`];
      const score = regionData?.region_health_score || 
                    regionData?.health_score || 
                    regionData?.overall_health_score || 
                    100;
      return {
        name: region.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()),
        score
      };
    })
    .filter(r => r.score < 70) // Only show problematic regions
    .sort((a, b) => a.score - b.score) // Sort by worst first
    .slice(0, 3); // Top 3 most affected

  

  return (
    <div className="bg-card border border-border shadow-sm rounded-lg overflow-hidden">
      {/* Hero Section */}
      <div className="bg-card p-8 border-b border-border">
        {/* Logos Header - Clinic Left, Medikno Right */}
        <div className="flex items-center justify-between mb-6 pb-4 border-b border-border/50">
          {/* Clinic Logo - Left */}
          <div className="flex items-center">
            {clinicLogoUrl ? (
              <img 
                src={clinicLogoUrl} 
                alt={`${clinicName || 'Clinic'} Logo`}
                className="h-12 w-auto object-contain"
              />
            ) : (
              <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center">
                <span className="text-primary font-bold text-lg">CLINIC</span>
              </div>
            )}
          </div>

          {/* Medikno Logo - Right */}
          <div className="flex items-center">
            <img 
              src={MEDIKNO_LOGO_URL}
              alt="Medikno Logo"
              className="h-12 w-auto object-contain"
            />
          </div>
        </div>

        <div className="flex items-start justify-between mb-6">
          <div className="flex-1">
            <div className="mb-2">
              <h1 className="text-3xl font-bold text-foreground">Hair Analysis Report</h1>
              <p className="text-sm text-muted-foreground">
                {clinicName ? `${clinicName} • Clinical Assessment` : 'Clinical Assessment'}
              </p>
            </div>
          </div>
          
          <div className="text-right">
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Patient</p>
            <p className="font-semibold text-foreground">{patientName}</p>
            <p className="text-xs text-muted-foreground mt-2">{formattedDate}</p>
            <Badge variant="outline" className="text-xs mt-2">
              {displayPatientId ? `Patient ID: ${displayPatientId}` : `Report ID: ${analysis.id?.slice(-8)}`}
            </Badge>
          </div>
        </div>

        {/* Overall Score & Primary Diagnosis */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Overall Health Score */}
          <div className="bg-background/50 rounded-lg p-6 border border-border/50">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Overall Health Score</h3>
              <Badge className={`${getScoringBgColor(healthScore)} text-white border-0`}>
                {diagnosticConfidence}% Confidence
              </Badge>
            </div>
            <div className="flex items-center space-x-6">
              <div className="relative w-24 h-24">
                <svg className="w-24 h-24 transform -rotate-90">
                  <circle
                    cx="48"
                    cy="48"
                    r="40"
                    stroke="currentColor"
                    strokeWidth="8"
                    fill="none"
                    className="text-border"
                  />
                  <circle
                    cx="48"
                    cy="48"
                    r="40"
                    stroke="currentColor"
                    strokeWidth="8"
                    fill="none"
                    strokeDasharray={`${2 * Math.PI * 40}`}
                    strokeDashoffset={`${2 * Math.PI * 40 * (1 - healthScore / 100)}`}
                    className={getScoringTextColor(healthScore)}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className={`text-2xl font-bold ${getScoringTextColor(healthScore)}`}>
                    {healthScore}
                  </span>
                </div>
              </div>
              <div className="flex-1">
                <p className="text-xs text-muted-foreground mb-2">Health Score</p>
                <Progress value={healthScore} className="h-2 mb-1" />
                <p className="text-xs text-muted-foreground">Out of 100</p>
              </div>
            </div>
          </div>

          {/* Primary Diagnosis & Most Affected Areas */}
          <div className="bg-background/50 rounded-lg p-6 border border-border/50">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Primary Diagnosis</h3>
            <p className="text-lg font-semibold text-foreground leading-relaxed mb-4">
              {primaryDiagnosis}
            </p>
            
            {affectedRegions.length > 0 && (
              <div className="pt-3 border-t border-border/50">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Most Affected Areas</p>
                <div className="flex flex-wrap gap-2">
                  {affectedRegions.map((region, index) => (
                    <Badge 
                      key={index} 
                      variant="outline" 
                      className={`text-xs ${getScoringTextColor(region.score)} border-current`}
                    >
                      {region.name} ({region.score})
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* AI Feedback - Always Visible */}
      <div className="bg-background/30 px-4 py-2 border-t border-border flex justify-end">
        <AIFeedbackButton
          analysisType={analysisType}
          analysisId={analysis.id}
          size="sm"
          variant="outline"
        />
      </div>

      {/* Actions Toolbar */}
      {showActions && (
        <div className="bg-background/30 p-4 border-t border-border">
          <div className="flex flex-wrap gap-2">
            {hasReport ? (
              <Button
                onClick={onViewReport}
                size="sm"
                variant="outline"
                disabled={isGeneratingReport}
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
                onClick={onGenerateReport}
                size="sm"
                variant="outline"
                disabled={isGeneratingReport}
              >
                {isGeneratingReport ? (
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

            <Button
              onClick={onViewTimeline}
              size="sm"
              variant="outline"
            >
              <LineChart className="w-4 h-4 mr-1" />
              Multi-Session Timeline
            </Button>

            <Button
              onClick={onCompare}
              size="sm"
              variant="outline"
              disabled={isLoadingComparison}
            >
              {isLoadingComparison ? (
                <>
                  <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <GitCompare className="w-4 h-4 mr-1" />
                  Compare
                </>
              )}
            </Button>

            <Button
              onClick={onGenerateTreatment}
              size="sm"
              variant="default"
              disabled={isLoadingTreatment}
            >
              {isLoadingTreatment ? (
                <>
                  <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4 mr-1" />
                  Treatment Plan
                </>
              )}
            </Button>

            {/* Quick Rx Button */}
            {onQuickRx && (
              <Button
                onClick={onQuickRx}
                size="sm"
                variant="secondary"
                className="bg-green-600 hover:bg-green-700 text-white"
              >
                <Pill className="w-4 h-4 mr-1" />
                Quick Rx
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
