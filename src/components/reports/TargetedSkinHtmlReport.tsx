import React, { useState, useEffect, useMemo } from 'react';
import DOMPurify from 'dompurify';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PrescriptionButton } from '@/components/doctor/PrescriptionButton';
import { AIFeedbackButton } from '@/components/doctor/feedback/AIFeedbackButton';
import { QuickPrescriptionDialog } from '@/doctor/components/QuickPrescriptionDialog';
import { TriageAlert, ClinicalSummaryCard, ClinicalFeaturesGrid, SkinScoreHero, SkinQuickSummaryCard, RiskRadarChart, riskToNumber, ABCDEVisualGrid, LegacyReportDashboard, CancerScreeningPanel, LeprosyAssessmentCard, PreciseDiagnosisCard } from '@/components/reports/targeted-skin';
import { isDermAIVisionSchema } from '@/components/reports/reportSchemaBadge';
import { DesktopDermReport } from '@/components/reports/DesktopDermReport';
import { useReportPatient } from '@/hooks/useReportPatient';
import { RegionSpecificFindings } from '@/components/reports/RegionSpecificFindings';
import { ReportSchemaBadge } from '@/components/reports/reportSchemaBadge';
import { parseLegacyHtmlReport, LegacyReportData } from '@/utils/legacySkinReportParser';
import { Camera, Clock, FileText, Microscope, Target, Brain, Shield, TrendingUp, AlertCircle, Pill, Eye, Loader2 } from 'lucide-react';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useClinicalReport } from '@/hooks/useClinicalReport';
import { GenerateTreatmentButton } from '@/components/doctor/GenerateTreatmentButton';
interface TargetedSkinHtmlReportProps {
  htmlReport: string;
  patientName?: string;
  patientAge?: string | number;
  patientSex?: string;
  patientSkinType?: string;
  analysisData?: any; // Pass the full analysis object to get scan_id and analysis_data
  doctorId?: string;
  patientId?: string;
  sessionId?: string;
  treatmentPlanId?: string;
  clinicLogoUrl?: string;
  clinicName?: string;
}

// Helper function to map Gemini JSON structure to component props
const mapGeminiDataToComponentProps = (analysisData: any) => {
  const clinical = analysisData?.clinical_assessment || {};
  const findings = analysisData?.clinical_findings || {};
  const risk = analysisData?.risk_stratification || {};
  const recommendations = analysisData?.clinical_recommendations || {};

  // New V2 fields from updated prompt
  const doctorSummary = analysisData?.doctor_summary || {};
  const clinicalScores = analysisData?.clinical_scores || {};
  const skinTypeConsiderations = analysisData?.skin_type_considerations || {};
  const imageQuality = analysisData?.image_quality_assessment || {};
  const specialAssessments = analysisData?.special_assessments || {};

  // Map differential diagnoses from new format
  const differentialDiagnoses = (analysisData?.differential_diagnoses || clinical.differential_diagnoses || []).map((d: any) => ({
    name: d.name || d.condition,
    confidence_percent: d.confidence_percent,
    clinical_rationale: d.clinical_rationale,
    key_differentiator: d.key_differentiator || d.distinguishing_features?.[0] || ''
  }));
  return {
    // V2 Hero Scores - prefer new clinical_scores, fallback to calculated
    diagnosticConfidence: clinicalScores.diagnostic_confidence_score || analysisData?.primary_diagnosis?.diagnostic_confidence_percent || 75,
    severityScore: clinicalScores.severity_score || mapSeverityToGrade(analysisData?.severity_level || clinical.severity_grading?.overall_severity) * 25,
    riskCompositeScore: clinicalScores.risk_composite_score || (riskToNumber(risk.malignancy_risk) + riskToNumber(risk.infection_risk) + riskToNumber(risk.progression_risk)) / 3,
    treatmentUrgencyScore: clinicalScores.treatment_urgency_score || 50,
    imageQualityScore: imageQuality.overall_score || 75,
    // V2 Doctor Summary
    oneLineDiagnosis: doctorSummary.one_line_diagnosis || analysisData?.primary_diagnosis?.name || clinical.primary_diagnosis?.condition || 'Analysis in progress',
    keyFinding: doctorSummary.key_finding || analysisData?.summary || '',
    prognosis: doctorSummary.prognosis_outlook || 'favorable',
    actionRequired: doctorSummary.action_required || mapActionFromTriage(analysisData?.triage_level || clinical.severity_grading?.triage_category),
    // V2 Differential diagnoses with new format
    differentialDiagnoses: doctorSummary.differential_diagnoses_summary || differentialDiagnoses,
    // V2 Indian Skin Type Considerations
    skinTypeConsiderations: skinTypeConsiderations,
    // V2 ABCDE Criteria
    abcdeCriteria: specialAssessments.abcde_melanoma_criteria || findings.special_features?.melanoma_abcde || null,
    // V2 Risk values for radar chart
    malignancyRisk: riskToNumber(risk.malignancy_risk || analysisData?.risk_stratification?.malignancy_risk),
    infectionRisk: riskToNumber(risk.infection_risk || analysisData?.risk_stratification?.infection_risk),
    progressionRisk: riskToNumber(risk.progression_risk || analysisData?.risk_stratification?.progression_risk),
    pihRisk: skinTypeConsiderations.pih_risk === 'high' ? 75 : skinTypeConsiderations.pih_risk === 'moderate' ? 50 : 25,
    functionalImpact: mapSeverityToGrade(analysisData?.functional_impact || clinical.severity_grading?.functional_impact) * 25,
    // For TriageAlert component
    urgencyLevel: mapUrgencyLevel(analysisData?.triage_level || clinical.severity_grading?.urgency_level),
    // For ClinicalSummaryCard component (legacy support)
    primaryDiagnosis: analysisData?.primary_diagnosis ? {
      name: analysisData.primary_diagnosis.name || clinical.primary_diagnosis?.condition || 'Unknown',
      confidence_percent: analysisData.primary_diagnosis.diagnostic_confidence_percent || clinical.primary_diagnosis?.confidence_percent,
      clinical_rationale: analysisData.primary_diagnosis.rationale || clinical.primary_diagnosis?.clinical_rationale
    } : clinical.primary_diagnosis ? {
      name: clinical.primary_diagnosis.condition || 'Unknown',
      confidence_percent: clinical.primary_diagnosis.confidence_percent,
      clinical_rationale: clinical.primary_diagnosis.clinical_rationale
    } : null,
    clinicalSeverity: {
      inflammation_grade: mapSeverityToGrade(analysisData?.severity_level || clinical.severity_grading?.overall_severity),
      surface_involvement_percent: analysisData?.visual_features?.size_mm || findings.descriptive_features?.size_mm || null,
      functional_impact: analysisData?.functional_impact || clinical.severity_grading?.functional_impact
    },
    // For ClinicalFeaturesGrid component
    morphology: analysisData?.visual_features || findings.morphology ? {
      primary_lesion_type: analysisData?.visual_features?.morphology || findings.morphology?.primary_lesion_type,
      secondary_features: findings.morphology?.secondary_changes || [],
      color_description: analysisData?.visual_features?.color || findings.descriptive_features?.color
    } : null,
    distribution: analysisData?.visual_features?.distribution_pattern || findings.morphology?.distribution_pattern ? {
      pattern: analysisData?.visual_features?.distribution_pattern || findings.morphology?.distribution_pattern || 'Unknown',
      location_specifics: analysisData?.visual_features?.configuration ? [analysisData.visual_features.configuration] : findings.morphology?.configuration ? [findings.morphology.configuration] : []
    } : null,
    descriptiveFeatures: analysisData?.visual_features || findings.descriptive_features ? {
      texture: analysisData?.visual_features?.surface_texture || findings.descriptive_features?.surface_texture,
      borders: analysisData?.visual_features?.borders || findings.descriptive_features?.borders,
      symmetry: findings.descriptive_features?.symmetry || 'Not specified'
    } : null,
    // Rationale fields
    severityRationale: analysisData?.severity_rationale || clinical.severity_grading?.severity_rationale,
    urgencyRationale: analysisData?.triage_rationale || clinical.severity_grading?.urgency_rationale,
    functionalImpactRationale: analysisData?.functional_impact_rationale || clinical.severity_grading?.functional_impact_rationale,
    riskStratificationRationale: {
      malignancy: risk.malignancy_rationale || analysisData?.risk_stratification?.malignancy_rationale,
      infection: risk.infection_rationale || analysisData?.risk_stratification?.infection_rationale,
      progression: risk.progression_rationale || analysisData?.risk_stratification?.progression_rationale,
      safety_concerns: risk.safety_concerns_rationale
    },
    recommendationsRationale: {
      immediate_actions: recommendations.immediate_actions_rationale || analysisData?.clinical_recommendations?.immediate_actions_rationale,
      follow_up: recommendations.follow_up_rationale || analysisData?.clinical_recommendations?.follow_up_rationale,
      monitoring: recommendations.monitoring_rationale || analysisData?.clinical_recommendations?.monitoring_rationale,
      education: recommendations.education_rationale,
      referral: recommendations.referral_rationale
    },
    // These are at root level in the Gemini response, not under clinical_findings
    preventiveCare: analysisData?.preventive_care || findings?.preventive_care || null,
    progressTracking: analysisData?.progress_tracking || findings?.progress_tracking || null,
    imageQualityRationale: imageQuality.quality_impact_rationale || findings.image_quality_assessment?.quality_impact_rationale,
    specialAssessmentsRationale: {
      vascular: specialAssessments.vascular_findings?.vascular_significance || findings.special_features?.vascular_significance,
      abcde: specialAssessments.abcde_melanoma_criteria?.abcde_interpretation || findings.special_features?.melanoma_abcde?.abcde_interpretation,
      infection: specialAssessments.infection_markers?.infection_likelihood || findings.special_features?.infection_signs?.infection_likelihood
    },
    // Treatment and recommendations
    treatmentPlan: {
      immediate_actions: analysisData?.clinical_recommendations?.immediate_actions || recommendations.immediate_actions || [],
      follow_up_timeline: analysisData?.clinical_recommendations?.follow_up_timeline || recommendations.follow_up_timeline,
      monitoring_parameters: analysisData?.clinical_recommendations?.monitoring_parameters || recommendations.monitoring_parameters || []
    },
    // Cancer screening
    cancerScreening: analysisData?.cancer_screening || null,
    // Leprosy assessment
    leprosyAssessment: analysisData?.leprosy_assessment || null,
    // Precise diagnosis
    preciseDiagnosis: analysisData?.precise_diagnosis || null,
  };
};

// Helper to map triage to action required
const mapActionFromTriage = (triage?: string): 'immediate' | 'urgent' | 'routine' | 'monitor' => {
  if (!triage) return 'routine';
  if (triage.includes('immediate') || triage.includes('same_day')) return 'immediate';
  if (triage.includes('urgent') || triage.includes('48hrs') || triage.includes('1-2wks')) return 'urgent';
  if (triage.includes('monitor')) return 'monitor';
  return 'routine';
};

// Helper mapping functions
const mapUrgencyLevel = (urgency: string | undefined): 'immediate' | 'urgent' | 'routine' | 'monitor' => {
  const map: Record<string, any> = {
    'immediate': 'immediate',
    'urgent': 'urgent',
    'routine': 'routine',
    'monitor_only': 'monitor'
  };
  return map[urgency || ''] || 'routine';
};
const mapSeverityToGrade = (severity: string | undefined): number => {
  const map: Record<string, number> = {
    '0_none': 0,
    '1_mild': 1,
    '2_moderate': 2,
    '3_severe': 3,
    '4_critical': 4,
    'none': 0,
    'mild': 1,
    'moderate': 2,
    'severe': 3,
    'critical': 4
  };
  return map[severity || ''] || 2;
};
export const TargetedSkinHtmlReport: React.FC<TargetedSkinHtmlReportProps> = ({
  htmlReport,
  patientName,
  patientAge,
  patientSex,
  patientSkinType,
  analysisData,
  doctorId,
  patientId,
  sessionId,
  treatmentPlanId,
  clinicLogoUrl,
  clinicName
}) => {
  const reportPatient = useReportPatient({
    patient_id: analysisData?.patient_id || patientId,
    clinic_id: analysisData?.clinic_id,
    session_id: analysisData?.session_id || sessionId,
    created_at: analysisData?.created_at,
  });

  const [scanImage, setScanImage] = useState<string | null>(null);
  const [isLoadingImage, setIsLoadingImage] = useState(false);
  const [showQuickRx, setShowQuickRx] = useState(false);

  const [showClinicalReport, setShowClinicalReport] = useState(false);
  const {
    clinicalReport,
    isGenerating: isGeneratingClinicalReport,
    isLoading: isLoadingClinicalReport,
    generateClinicalReport,
  } = useClinicalReport(sessionId, analysisData?.id, patientId);

  const hasStructuredData = analysisData?.analysis_data && Object.keys(analysisData.analysis_data).length > 0;
  const isLegacyReport = !hasStructuredData && htmlReport;
  const useDermAIUI = hasStructuredData && isDermAIVisionSchema(analysisData.analysis_data);

  // Parse legacy HTML report for visual display
  const legacyParsedData: LegacyReportData | null = isLegacyReport ? parseLegacyHtmlReport(htmlReport) : null;

  // Map Gemini data to component props if available
  const mappedData = hasStructuredData ? mapGeminiDataToComponentProps(analysisData.analysis_data) : null;
  const reportImages = useMemo(() => {
    // Priority: real capture from the analysis row → real capture from
    // `scans` table → any additional captures. We intentionally do NOT fall
    // back to `analysis_data.image_url` — that is the LLM's illustrative
    // reference URL, not a real photo, and using it as the hero makes the
    // desktop viewer look like a generic AI visualization.
    const urls = [
      analysisData?.image_url,
      scanImage,
      ...((analysisData?.additional_image_urls || analysisData?.analysis_data?.additional_image_urls || []) as string[]),
    ].filter((url): url is string => typeof url === 'string' && url.trim().length > 0);
    return Array.from(new Set(urls));
  }, [analysisData, scanImage]);

  // Extract primary diagnosis for Quick Rx auto-population
  const diagnosisFromAnalysis = useMemo(() => {
    const clinical = analysisData?.analysis_data?.clinical_assessment;
    return clinical?.primary_diagnosis?.condition || clinical?.primary_diagnosis?.name || mappedData?.primaryDiagnosis?.name || null;
  }, [analysisData, mappedData]);

  // Fetch scan image only when the analysis row itself has no image_url.
  // Prevents a stale scans row from clobbering the real capture.
  useEffect(() => {
    const fetchScanImage = async () => {
      if (!analysisData?.scan_id) return;
      if (analysisData?.image_url) return;
      setIsLoadingImage(true);
      try {
        const {
          data: scanData,
          error
        } = await supabase.from('scans').select('image_url').eq('id', analysisData.scan_id).single();
        if (!error && scanData?.image_url) {
          setScanImage(scanData.image_url);
        }
      } catch (error) {
        console.error('Error fetching scan image:', error);
      } finally {
        setIsLoadingImage(false);
      }
    };
    fetchScanImage();
  }, [analysisData?.scan_id, analysisData?.image_url]);

  // Sanitize the HTML to prevent XSS attacks
  const sanitizedHtml = DOMPurify.sanitize(htmlReport, {
    ALLOWED_TAGS: ['div', 'span', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'strong', 'b', 'i', 'em', 'u', 'br', 'hr', 'section', 'header', 'footer', 'article', 'table', 'tr', 'td', 'th', 'thead', 'tbody'],
    ALLOWED_ATTR: ['style', 'class', 'id']
  });
  return <div className="w-full h-full bg-background max-w-none mx-auto">
      {/* Enhanced Header with Logos — hidden when the DermAI Vision layout is
          active because DesktopDermReport renders its own clinical letterhead.
          Keeps the action buttons available via a compact bar below. */}
      {!useDermAIUI && (
      <div className="bg-gradient-to-r from-category-skin to-category-skin-light text-white p-4 lg:p-6 mb-4 lg:mb-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            {/* Left: Clinic Logo */}
            <div className="flex items-center">
              {clinicLogoUrl ? <img src={clinicLogoUrl} alt={`${clinicName || 'Clinic'} Logo`} className="h-14 w-auto object-contain max-w-[150px]" /> : <div className="w-14 h-14 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm">
                  <Microscope className="h-7 w-7" />
                </div>}
            </div>

            {/* Center: Title */}
            <div className="flex-1 mx-6">
              <div className="flex items-center gap-3 mb-2 flex-wrap">
                <h1 className="text-xl lg:text-2xl font-bold">
                  Comprehensive Targeted Skin Analysis
                </h1>
                <ReportSchemaBadge data={analysisData?.analysis_data ?? analysisData} className="bg-white/15 border-white/30 text-white" />
              </div>
              {patientName && <p className="text-skin-light/90 text-base lg:text-lg">Patient: {patientName}</p>}
            </div>

            {/* Right: Medikno Logo */}
            <div className="flex items-center">
              <img src={MEDIKNO_LOGO_URL} alt="Medikno Logo" className="h-12 w-auto object-contain max-w-[150px]" />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 lg:gap-4">
            <div className="flex flex-wrap items-center gap-2 lg:gap-4 text-xs lg:text-sm text-skin-light/80">
              <div className="flex items-center gap-1">
                <Clock className="h-3 w-3 lg:h-4 lg:w-4" />
                <span>{analysisData?.created_at ? new Date(analysisData.created_at).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                }) : 'Unknown date'}</span>
              </div>
              <div className="flex items-center gap-1">
                <Target className="h-3 w-3 lg:h-4 lg:w-4" />
                <span>Region: {analysisData?.region || 'Full face'}</span>
              </div>
              <div className="flex items-center gap-1">
                <Brain className="h-3 w-3 lg:h-4 lg:w-4" />
                <span>AI Provider: MediKno LLM</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-2">
              {doctorId && patientId && treatmentPlanId && <PrescriptionButton treatmentPlanId={treatmentPlanId} doctorId={doctorId} patientId={patientId} sessionId={sessionId} size="sm" variant="secondary" className="bg-white text-skin-primary hover:bg-white/90 border-white/20" />}
              {doctorId && patientId && <Button onClick={() => setShowQuickRx(true)} size="sm" variant="secondary" className="text-skin-primary border-white/20 bg-sidebar-accent">
                  <Pill className="w-4 h-4 mr-1" />
                  Quick Rx
                </Button>}
              {analysisData?.id && <AIFeedbackButton analysisType="skin" analysisId={analysisData.id} size="sm" variant="outline" className="bg-white text-skin-primary hover:bg-white/90 border-white/20" />}
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Compact action bar when DermAI Vision layout is active (its own header handles branding). */}
      {useDermAIUI && (doctorId || analysisData?.id) && (
        <div className="max-w-7xl mx-auto px-4 lg:px-6 pt-4">
          <div className="flex flex-wrap gap-2 justify-end">
            {doctorId && patientId && treatmentPlanId && (
              <PrescriptionButton treatmentPlanId={treatmentPlanId} doctorId={doctorId} patientId={patientId} sessionId={sessionId} size="sm" variant="outline" />
            )}
            {doctorId && patientId && (
              <Button onClick={() => setShowQuickRx(true)} size="sm" variant="outline">
                <Pill className="w-4 h-4 mr-1" />
                Quick Rx
              </Button>
            )}
            {analysisData?.id && (
              <AIFeedbackButton analysisType="skin" analysisId={analysisData.id} size="sm" variant="outline" />
            )}
          </div>
        </div>
      )}


      {/* Clinical Actions Toolbar (AI Report + Treatment Plan) */}
      {doctorId && patientId && analysisData?.id && (
        <div className="max-w-7xl mx-auto px-4 lg:px-6 mb-4">
          <Card className="border-primary/20 bg-gradient-to-r from-primary/5 to-secondary/5">
            <CardContent className="p-3 flex flex-wrap gap-2 items-center">
              {clinicalReport ? (
                <Button onClick={() => setShowClinicalReport(true)} size="sm" variant="outline" disabled={isLoadingClinicalReport} className="h-8">
                  <Eye className="w-4 h-4 mr-1" /> View AI Clinical Report
                </Button>
              ) : (
                <Button
                  onClick={() => generateClinicalReport(analysisData, patientName || 'Patient')}
                  size="sm"
                  variant="outline"
                  disabled={isGeneratingClinicalReport}
                  className="h-8"
                >
                  {isGeneratingClinicalReport ? (
                    <><Loader2 className="w-4 h-4 mr-1 animate-spin" /> Generating…</>
                  ) : (
                    <><FileText className="w-4 h-4 mr-1" /> Generate AI Clinical Report</>
                  )}
                </Button>
              )}
              {sessionId && (
                <GenerateTreatmentButton
                  reportId={analysisData.id}
                  reportType="skin"
                  patientId={patientId}
                  doctorId={doctorId}
                  sessionId={sessionId}
                />
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Clinical Report Modal */}
      <Dialog open={showClinicalReport} onOpenChange={setShowClinicalReport}>
        <DialogContent className="max-w-4xl h-[80vh] flex flex-col p-0">
          <DialogHeader className="p-6 pb-4 border-b">
            <DialogTitle>AI Clinical Report — {patientName || 'Patient'}</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto p-6">
            {clinicalReport && (
              <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(clinicalReport.report_html || '') }} />
            )}
          </div>
        </DialogContent>
      </Dialog>

      <div className="max-w-7xl mx-auto px-4 lg:px-6 space-y-6">

      {/* New Medikno DermAI Vision schema — richer desktop layout */}
      {useDermAIUI && (
        <DesktopDermReport
          data={{
            ...analysisData.analysis_data,
            id: analysisData.id,
            collage_url: analysisData.collage_url ?? analysisData.analysis_data?.collage_url ?? null,
          }}
          patientName={patientName}
          patientId={reportPatient.patientId || analysisData?.patient_id?.slice?.(0, 8)?.toUpperCase?.()}
          patientAge={patientAge}
          patientSex={patientSex}
          patientSkinType={patientSkinType}
          createdAt={analysisData?.created_at}
          bodyLocation={analysisData?.region}
          deviceId={analysisData?.device_id || 'MK-DS-01'}
          images={reportImages}
          regionKey={analysisData?.region_key ?? analysisData?.analysis_data?.region_key ?? null}
        />
      )}

      {/* Region-specific findings (layered prompt) — shown for both layouts */}
      {!useDermAIUI && (
        <RegionSpecificFindings
          regionSpecific={analysisData?.analysis_data?.region_specific}
          regionKey={analysisData?.region_key ?? analysisData?.analysis_data?.region_key ?? null}
        />
      )}

      {!useDermAIUI && (<>



      {/* Legacy Report Visual Dashboard - Extracted from HTML */}
      {isLegacyReport && legacyParsedData && <LegacyReportDashboard data={legacyParsedData} />}

      {/* Legacy Report Fallback Banner (only if parsing failed) */}
      {isLegacyReport && !legacyParsedData && <Card className="border-2 border-muted bg-muted/30">
          <CardContent className="p-4 flex items-start gap-3">
            <FileText className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-foreground">Legacy Report Format</p>
              <p className="text-sm text-muted-foreground mt-1">
                This analysis was generated before structured data format. Showing detailed HTML report below.
              </p>
            </div>
          </CardContent>
        </Card>}

      {/* Triage Alert - Only for new structured reports with urgent/immediate classification */}
      {mappedData && (mappedData.urgencyLevel === 'immediate' || mappedData.urgencyLevel === 'urgent') && <TriageAlert urgencyLevel={mappedData.urgencyLevel} />}

      {/* V2 Score Hero Dashboard - New Visual-First Component */}
      {mappedData && <SkinScoreHero diagnosticConfidence={mappedData.diagnosticConfidence} severityScore={mappedData.severityScore} riskCompositeScore={mappedData.riskCompositeScore} imageQualityScore={mappedData.imageQualityScore} oneLineDiagnosis={mappedData.oneLineDiagnosis} prognosis={mappedData.prognosis} actionRequired={mappedData.actionRequired} differentialDiagnoses={mappedData.differentialDiagnoses} />}

      {/* V2 Quick Summary + Risk Radar + ABCDE Row */}
      {mappedData && <div className="grid lg:grid-cols-3 gap-4">
          <SkinQuickSummaryCard oneLineDiagnosis={mappedData.oneLineDiagnosis} keyFinding={mappedData.keyFinding} prognosis={mappedData.prognosis} actionRequired={mappedData.actionRequired} differentialDiagnoses={mappedData.differentialDiagnoses} skinTypeConsiderations={mappedData.skinTypeConsiderations} className="lg:col-span-1" />
          <RiskRadarChart malignancyRisk={mappedData.malignancyRisk} infectionRisk={mappedData.infectionRisk} progressionRisk={mappedData.progressionRisk} pihRisk={mappedData.pihRisk} functionalImpact={mappedData.functionalImpact} className="lg:col-span-1" />
          {mappedData.abcdeCriteria && <ABCDEVisualGrid criteria={mappedData.abcdeCriteria} className="lg:col-span-1" />}
        </div>}

      {/* Precise Diagnosis Card */}
      {mappedData?.preciseDiagnosis && (
        <PreciseDiagnosisCard
          icd10Code={mappedData.preciseDiagnosis.icd10_code}
          icd10Description={mappedData.preciseDiagnosis.icd10_description}
          clinicalStage={mappedData.preciseDiagnosis.clinical_stage}
          diagnosticCertainty={mappedData.preciseDiagnosis.diagnostic_certainty}
          diagnosticPathway={mappedData.preciseDiagnosis.diagnostic_pathway}
        />
      )}

      {/* Cancer Screening Panel */}
      {mappedData?.cancerScreening && (
        <CancerScreeningPanel
          overallCancerRiskScore={mappedData.cancerScreening.overall_cancer_risk_score}
          cancerTypeProbabilities={mappedData.cancerScreening.cancer_type_probabilities}
          biopsyRecommendation={mappedData.cancerScreening.biopsy_recommendation}
          dermoscopyFindings={mappedData.cancerScreening.dermoscopy_findings}
        />
      )}

      {/* Leprosy Assessment - Conditional on suspicion level */}
      {mappedData?.leprosyAssessment && mappedData.leprosyAssessment.suspicion_level !== 'none' && (
        <LeprosyAssessmentCard
          suspicionLevel={mappedData.leprosyAssessment.suspicion_level}
          clinicalSigns={mappedData.leprosyAssessment.clinical_signs}
          whoClassification={mappedData.leprosyAssessment.who_classification}
          ridleyJopling={mappedData.leprosyAssessment.ridley_jopling}
          recommendedTests={mappedData.leprosyAssessment.recommended_tests}
          disabilityGrade={mappedData.leprosyAssessment.disability_grade}
          rationale={mappedData.leprosyAssessment.rationale}
        />
      )}
      {(scanImage || isLoadingImage) && <Card className="shadow-lg">
          <CardHeader className="bg-skin-light border-b border-skin-primary/20">
            <CardTitle className="flex items-center gap-2 text-skin-primary">
              <Camera className="h-5 w-5" />
              Clinical Imaging Analysis
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid lg:grid-cols-2 gap-6">
              {/* Scan Image */}
              <div className="space-y-4">
                {isLoadingImage ? <div className="bg-muted animate-pulse rounded-lg h-80 flex items-center justify-center">
                    <span className="text-muted-foreground flex items-center gap-2">
                      <Camera className="h-5 w-5 animate-pulse" />
                      Loading clinical image...
                    </span>
                  </div> : scanImage ? <div className="relative">
                    <img src={scanImage} alt={`${analysisData?.region || 'Targeted skin'} clinical image`} className="w-full h-auto rounded-lg shadow-md border border-border" style={{
                  maxHeight: '500px',
                  objectFit: 'contain'
                }} />
                    <Badge className="absolute top-2 right-2 bg-category-skin text-white">
                      High Resolution
                    </Badge>
                  </div> : null}

                {/* Image Metadata */}
                <Card className="bg-muted/30">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-semibold text-foreground">Image Metadata</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <span className="text-xs text-muted-foreground">Region</span>
                        <p className="font-medium text-foreground">{analysisData?.region || 'Not specified'}</p>
                      </div>
                      <div>
                        <span className="text-xs text-muted-foreground">Capture Date</span>
                        <p className="font-medium text-foreground">
                          {analysisData?.created_at ? new Date(analysisData.created_at).toLocaleDateString() : 'Unknown'}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
              
              {/* Clinical Summary Card - Only for new structured reports */}
              {mappedData && <ClinicalSummaryCard primaryDiagnosis={mappedData.primaryDiagnosis} differentialDiagnoses={mappedData.differentialDiagnoses} clinicalSeverity={mappedData.clinicalSeverity} severityRationale={mappedData.severityRationale} urgencyRationale={mappedData.urgencyRationale} functionalImpactRationale={mappedData.functionalImpactRationale} />}
            </div>
          </CardContent>
        </Card>}

      {/* Clinical Features Grid - Only for new structured reports */}
      {mappedData && <ClinicalFeaturesGrid morphology={mappedData.morphology} distribution={mappedData.distribution} descriptiveFeatures={mappedData.descriptiveFeatures} />}

      {/* Diagnostic Certainty and Look-Alike Conditions Warning */}
      {analysisData?.analysis_data?.look_alike_conditions && <Card className="shadow-md border-2 border-amber-500/50">
          <CardHeader className="bg-amber-50 dark:bg-amber-950/30 border-b border-amber-200">
            <CardTitle className="flex items-center gap-2 text-amber-900 dark:text-amber-100">
              <AlertCircle className="h-5 w-5" />
              Diagnostic Verification & Similar Conditions
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            {/* Overall Diagnostic Certainty */}
            <div className="p-4 bg-blue-50 dark:bg-blue-950/20 rounded-lg border border-blue-200">
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-semibold text-blue-900 dark:text-blue-100">
                  Diagnostic Certainty: {analysisData.analysis_data.look_alike_conditions.overall_diagnostic_certainty?.toUpperCase() || 'MODERATE'}
                </h4>
                <Badge variant={analysisData.analysis_data.look_alike_conditions.overall_diagnostic_certainty === 'very_high' ? 'default' : analysisData.analysis_data.look_alike_conditions.overall_diagnostic_certainty === 'high' ? 'secondary' : 'outline'} className={analysisData.analysis_data.look_alike_conditions.overall_diagnostic_certainty === 'very_high' ? 'bg-green-500' : analysisData.analysis_data.look_alike_conditions.overall_diagnostic_certainty === 'high' ? 'bg-blue-500' : analysisData.analysis_data.look_alike_conditions.overall_diagnostic_certainty === 'moderate' ? 'bg-amber-500 text-white' : 'bg-red-500 text-white'}>
                  {analysisData.analysis_data.look_alike_conditions.overall_diagnostic_certainty === 'very_high' ? '85-95%' : analysisData.analysis_data.look_alike_conditions.overall_diagnostic_certainty === 'high' ? '75-85%' : analysisData.analysis_data.look_alike_conditions.overall_diagnostic_certainty === 'moderate' ? '65-75%' : '50-65%'}
                </Badge>
              </div>
              <p className="text-sm text-blue-800 dark:text-blue-200">
                {analysisData.analysis_data.look_alike_conditions.certainty_rationale}
              </p>
            </div>

            {/* Similar Conditions That Could Be Confused */}
            {analysisData.analysis_data.look_alike_conditions.similar_presentations?.length > 0 && <div>
                <h4 className="font-semibold text-foreground mb-3 flex items-center gap-2">
                  <Target className="h-4 w-4 text-amber-600" />
                  Conditions with Similar Appearance
                </h4>
                <div className="space-y-4">
                  {analysisData.analysis_data.look_alike_conditions.similar_presentations.map((condition: any, idx: number) => <div key={idx} className={`p-4 rounded-lg border-l-4 ${condition.misdiagnosis_risk === 'high' ? 'border-red-500 bg-red-50 dark:bg-red-950/20' : condition.misdiagnosis_risk === 'moderate' ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/20' : 'border-green-500 bg-green-50 dark:bg-green-950/20'}`}>
                      <div className="flex items-start justify-between mb-2">
                        <h5 className="font-semibold text-foreground">{condition.condition_name}</h5>
                        <Badge variant="outline" className={condition.misdiagnosis_risk === 'high' ? 'border-red-500 text-red-700 dark:text-red-300' : condition.misdiagnosis_risk === 'moderate' ? 'border-amber-500 text-amber-700 dark:text-amber-300' : 'border-green-500 text-green-700 dark:text-green-300'}>
                          {condition.misdiagnosis_risk} risk of confusion
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mb-3">
                        <strong>Similarity:</strong> {condition.similarity_description}
                      </p>
                      
                      {condition.key_differentiators?.length > 0 && <div className="mb-2">
                          <p className="text-xs font-semibold text-foreground mb-1">Key Differentiators:</p>
                          <ul className="text-sm space-y-1">
                            {condition.key_differentiators.map((diff: string, i: number) => <li key={i} className="flex items-start gap-2">
                                <span className="text-green-600 dark:text-green-400">✓</span>
                                <span className="text-muted-foreground">{diff}</span>
                              </li>)}
                          </ul>
                        </div>}
                      
                      {condition.confirmation_method && <div className="mt-2 p-2 bg-white dark:bg-gray-900 rounded border border-border">
                          <p className="text-xs font-semibold text-foreground">Confirmation Method:</p>
                          <p className="text-sm text-muted-foreground">{condition.confirmation_method}</p>
                        </div>}
                    </div>)}
                </div>
              </div>}

            {/* Verification Recommendations */}
            {analysisData.analysis_data.look_alike_conditions.verification_recommendations?.length > 0 && <div className="p-4 bg-gradient-to-r from-purple-50 to-blue-50 dark:from-purple-950/20 dark:to-blue-950/20 rounded-lg border border-purple-200">
                <h4 className="font-semibold text-foreground mb-3 flex items-center gap-2">
                  <Shield className="h-4 w-4 text-purple-600" />
                  Recommended Verification Steps
                </h4>
                <ul className="space-y-2">
                  {analysisData.analysis_data.look_alike_conditions.verification_recommendations.map((rec: string, idx: number) => <li key={idx} className="flex items-start gap-2 text-sm">
                      <span className="text-purple-600 dark:text-purple-400 font-bold">{idx + 1}.</span>
                      <span className="text-foreground">{rec}</span>
                    </li>)}
                </ul>
              </div>}
          </CardContent>
        </Card>}

      {/* Detailed Analysis Report - Only show if HTML content exists */}
      {htmlReport && sanitizedHtml.trim().length > 0 && sanitizedHtml !== '<p>No report data available</p>' && <Card className="shadow-lg">
          <CardHeader className="bg-gradient-to-r from-gray-50 to-gray-100 border-b">
            <CardTitle className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-skin-primary" />
              Detailed Analysis Report
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 lg:p-6">
            <div className="prose prose-sm lg:prose-lg max-w-none" dangerouslySetInnerHTML={{
            __html: sanitizedHtml
          }} style={{
            fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
            lineHeight: '1.7',
            color: '#374151'
          }} />
          </CardContent>
        </Card>}


      {/* Preventive Care - AI Generated */}
      {mappedData?.preventiveCare && <Card className="shadow-md">
          <CardHeader className="bg-muted/30 border-b">
            <CardTitle className="flex items-center gap-2 text-foreground">
              <Shield className="h-5 w-5 text-category-skin" />
              Preventive Care Plan
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            {mappedData.preventiveCare.overall_rationale && <div className="p-4 bg-blue-50 dark:bg-blue-950/30 border-l-4 border-blue-500 mb-6 rounded">
                <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
                  <strong>Clinical Reasoning:</strong> {mappedData.preventiveCare.overall_rationale}
                </p>
              </div>}
            
            <div className="grid md:grid-cols-3 gap-6">
              {/* Daily Care */}
              {mappedData.preventiveCare.daily_care && mappedData.preventiveCare.daily_care.length > 0 && <div>
                  <h4 className="font-semibold text-foreground mb-3 flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    Daily Care
                  </h4>
                  <ul className="space-y-3">
                    {mappedData.preventiveCare.daily_care.map((item: any, idx: number) => <li key={idx} className="border-l-2 border-green-500 pl-3">
                        <p className="font-medium text-sm text-foreground">{item.recommendation}</p>
                        {item.rationale && <p className="text-xs text-muted-foreground mt-1 italic">
                            {item.rationale}
                          </p>}
                        {item.frequency && <Badge variant="outline" className="mt-1 text-xs">
                            {item.frequency}
                          </Badge>}
                      </li>)}
                  </ul>
                </div>}
              
              {/* Lifestyle */}
              {mappedData.preventiveCare.lifestyle && mappedData.preventiveCare.lifestyle.length > 0 && <div>
                  <h4 className="font-semibold text-foreground mb-3">Lifestyle Modifications</h4>
                  <ul className="space-y-3">
                    {mappedData.preventiveCare.lifestyle.map((item: any, idx: number) => <li key={idx} className="border-l-2 border-amber-500 pl-3">
                        <p className="font-medium text-sm text-foreground">{item.recommendation}</p>
                        {item.rationale && <p className="text-xs text-muted-foreground mt-1 italic">
                            {item.rationale}
                          </p>}
                      </li>)}
                  </ul>
                </div>}
              
              {/* Environmental */}
              {mappedData.preventiveCare.environmental && mappedData.preventiveCare.environmental.length > 0 && <div>
                  <h4 className="font-semibold text-foreground mb-3">Environmental Factors</h4>
                  <ul className="space-y-3">
                    {mappedData.preventiveCare.environmental.map((item: any, idx: number) => <li key={idx} className="border-l-2 border-purple-500 pl-3">
                        <p className="font-medium text-sm text-foreground">{item.recommendation}</p>
                        {item.rationale && <p className="text-xs text-muted-foreground mt-1 italic">
                            {item.rationale}
                          </p>}
                      </li>)}
                  </ul>
                </div>}
            </div>
          </CardContent>
        </Card>}

      {/* Progress Tracking - AI Generated */}
      {mappedData?.progressTracking && <Card className="shadow-md">
          <CardHeader className="bg-muted/30 border-b">
            <CardTitle className="flex items-center gap-2 text-foreground">
              <Target className="h-5 w-5 text-category-skin" />
              Progress Tracking Protocol
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            {mappedData.progressTracking.overall_rationale && <div className="p-4 bg-indigo-50 dark:bg-indigo-950/30 border-l-4 border-indigo-500 mb-6 rounded">
                <p className="text-sm font-medium text-indigo-900 dark:text-indigo-100">
                  <strong>Clinical Reasoning:</strong> {mappedData.progressTracking.overall_rationale}
                </p>
              </div>}
            
            {/* Key Metrics */}
            {mappedData.progressTracking.key_metrics && mappedData.progressTracking.key_metrics.length > 0 && <div className="mb-6">
                <h4 className="font-semibold text-lg mb-3 text-foreground">Key Metrics to Track</h4>
                <div className="grid md:grid-cols-2 gap-4">
                  {mappedData.progressTracking.key_metrics.map((metric: any, idx: number) => <Card key={idx} className="bg-muted/20 border-l-4 border-green-500">
                      <CardContent className="p-4">
                        <h5 className="font-medium text-foreground mb-2">{metric.metric}</h5>
                        <div className="space-y-2 text-sm">
                          <div>
                            <span className="font-semibold">Method:</span> {metric.tracking_method}
                          </div>
                          <div>
                            <span className="font-semibold">Timeline:</span> {metric.expected_timeline}
                          </div>
                          {metric.clinical_significance && <div className="p-2 bg-white/50 dark:bg-black/20 rounded mt-2">
                              <p className="text-xs italic text-muted-foreground">
                                <strong>Clinical Significance:</strong> {metric.clinical_significance}
                              </p>
                            </div>}
                        </div>
                      </CardContent>
                    </Card>)}
                </div>
              </div>}
            
            {/* Treatment Efficacy Indicators */}
            {mappedData.progressTracking.treatment_efficacy_indicators && mappedData.progressTracking.treatment_efficacy_indicators.length > 0 && <div className="mb-6">
                <h4 className="font-semibold text-lg mb-3 flex items-center gap-2 text-foreground">
                  <TrendingUp className="h-5 w-5 text-green-600" />
                  Signs of Improvement
                </h4>
                <div className="space-y-2">
                  {mappedData.progressTracking.treatment_efficacy_indicators.map((indicator: any, idx: number) => <div key={idx} className="flex items-start gap-3 p-3 bg-green-50 dark:bg-green-950/30 rounded">
                      <TrendingUp className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                      <div className="flex-1">
                        <p className="font-medium text-sm text-foreground">{indicator.indicator}</p>
                        <p className="text-xs text-muted-foreground">Expected: {indicator.expected_timeframe}</p>
                        {indicator.significance && <p className="text-xs italic text-green-700 dark:text-green-400 mt-1">{indicator.significance}</p>}
                      </div>
                    </div>)}
                </div>
              </div>}
            
            {/* Warning Signs */}
            {mappedData.progressTracking.warning_signs && mappedData.progressTracking.warning_signs.length > 0 && <div>
                <h4 className="font-semibold text-lg mb-3 flex items-center gap-2 text-foreground">
                  <AlertCircle className="h-5 w-5 text-red-600" />
                  Warning Signs
                </h4>
                <div className="space-y-2">
                  {mappedData.progressTracking.warning_signs.map((warning: any, idx: number) => <div key={idx} className="flex items-start gap-3 p-3 bg-red-50 dark:bg-red-950/30 rounded border-l-4 border-red-500">
                      <AlertCircle className="h-4 w-4 text-red-600 mt-0.5 flex-shrink-0" />
                      <div className="flex-1">
                        <p className="font-medium text-sm text-red-900 dark:text-red-100">{warning.sign}</p>
                        <p className="text-xs text-red-700 dark:text-red-300 mt-1">
                          <strong>Action:</strong> {warning.action_required}
                        </p>
                      </div>
                    </div>)}
                </div>
              </div>}
           </CardContent>
         </Card>}

        {/* AI Disclaimer */}
        <div className="bg-amber-50 border-l-4 border-amber-500 rounded-lg p-4 text-sm mt-6">
          <div className="flex items-start gap-3">
            <Brain className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-amber-900 mb-2">AI-Generated Report Disclaimer</p>
              <p className="text-amber-800 text-xs leading-relaxed">
                This targeted skin analysis has been generated using artificial intelligence technology and is intended for clinical reference purposes only. 
                It does not constitute professional medical advice, diagnosis, or treatment. The AI analysis should be used as a supplementary tool to support clinical decision-making. 
                Always exercise professional medical judgment and conduct appropriate clinical examinations for accurate diagnosis and treatment planning. 
                The accuracy of this report depends on image quality and AI model limitations.
              </p>
            </div>
          </div>
        </div>
      </>)}


        {/* Footer with Medikno Branding */}
        <div className="text-center text-sm text-muted-foreground pt-6 border-t border-border mt-6">
          <div className="flex items-center justify-center gap-2 mb-2">
            <span className="text-xl font-bold text-foreground">Medikno</span>
          </div>
          <div className="text-xs">Generated: {analysisData?.created_at ? new Date(analysisData.created_at).toLocaleDateString() : 'Unknown date'}</div>
          <div className="mt-2 text-xs text-muted-foreground/60">© {new Date().getFullYear()} Medikno Healthcare Technologies. All rights reserved.</div>
        </div>

      </div>

      {/* Quick Prescription Dialog */}
      {patientId && doctorId && patientName && <QuickPrescriptionDialog open={showQuickRx} onOpenChange={setShowQuickRx} patientId={patientId} patientName={patientName} doctorId={doctorId} sessionId={sessionId} reportType="skin" diagnosisFromAnalysis={diagnosisFromAnalysis} />}
    </div>;
};