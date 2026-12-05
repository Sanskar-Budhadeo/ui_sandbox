import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Brain, AlertTriangle, Activity } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ClinicalFacialAnalysisJSON } from '../types/clinicalFacialTypes';
import { ClinicalHeader } from './clinical-components/ClinicalHeader';
import { CompactScoreCard } from './clinical-components/CompactScoreCard';
import { CompactRegionalGrid } from './clinical-components/CompactRegionalGrid';
import { CompactTreatmentPlan } from './clinical-components/CompactTreatmentPlan';
import { ClinicalQuickView } from './clinical-components/ClinicalQuickView';
import { ProceduralSuitabilityMatrix } from './clinical-components/ProceduralSuitabilityMatrix';
import { AIConfidenceIndicators } from './clinical-components/AIConfidenceIndicators';
import { FollowUpPlanSection } from './clinical-components/FollowUpPlanSection';
import { TextureSurfaceCard } from './clinical-components/TextureSurfaceCard';
import { SebumInflammationCard } from './clinical-components/SebumInflammationCard';
import { ScarTypingCard } from './clinical-components/ScarTypingCard';
import { SkinTypeClassificationBadge } from './clinical-components/SkinTypeClassificationBadge';
import { BiologicalAgeAssessment } from './clinical-components/BiologicalAgeAssessment';
import { DifferentialDiagnosisCard } from './clinical-components/DifferentialDiagnosisCard';
import { ClinicalSeverityScoring } from './clinical-components/ClinicalSeverityScoring';
import { RedFlagAlerts } from './clinical-components/RedFlagAlerts';
import { DermatologicalConditionsCard } from './clinical-components/DermatologicalConditionsCard';
import { cn } from '@/lib/utils';
import { KeyMetricsGrid } from './components/KeyMetricsGrid';
import { RadarAnalysisChart } from '../charts/RadarAnalysisChart';
import { facialSummaryMetrics } from '@/lib/reports/facialReportValues';

export interface ClinicalFacialReportProps {
  data: ClinicalFacialAnalysisJSON;
  images?: {
    forehead?: string;
    right_cheek?: string;
    left_cheek?: string;
    chin?: string;
    nose?: string;
    primary?: string;
  };
  created_at?: string;
  patientName?: string;
  patientId?: string;
  patientAge?: number | null;
  clinicName?: string;
  clinicLogoUrl?: string | null;
}

export const ClinicalFacialReport: React.FC<ClinicalFacialReportProps> = ({
  data,
  images,
  created_at,
  patientName,
  patientId,
  patientAge,
  clinicName,
  clinicLogoUrl
}) => {
  // Hooks must be called unconditionally, before any early return (Rules of Hooks).
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get('sessionId');

  if (!data) {
    return (
      <div className="p-8 text-center">
        <p className="text-muted-foreground">No analysis data available</p>
      </div>
    );
  }

  const {
    report_metadata,
    executive_summary,
    comprehensive_scoring,
    regional_analysis,
    treatment_recommendations,
    risk_profiling,
    ai_confidence_indicators,
    follow_up_plan,
    biological_age_assessment,
    differential_diagnosis,
    red_flag_indicators
  } = data;

  const currentPatientId = searchParams.get('patientId');

  // Validate required data
  if (!executive_summary || !report_metadata || !comprehensive_scoring) {
    return (
      <div className="p-8 text-center">
        <AlertTriangle className="w-12 h-12 mx-auto mb-4 text-amber-500" />
        <p className="text-lg font-semibold text-foreground mb-2">Analysis Data Incomplete</p>
        <p className="text-muted-foreground mb-4">
          The AI analysis did not generate complete data. Please try re-analyzing this patient.
        </p>
        {sessionId && currentPatientId && (
          <Button 
            onClick={() => navigate(`/doctor/scan?patientId=${currentPatientId}&sessionId=${sessionId}&sessionType=retry&type=facial`)}
            className="mt-4"
          >
            Retry Analysis
          </Button>
        )}
      </div>
    );
  }

  // Use created_at prop if available, otherwise use metadata date
  const analysisDate = created_at || report_metadata?.analysis_date || new Date().toISOString();
  const metrics = facialSummaryMetrics(comprehensive_scoring);
  const chartLabels: Record<string, string> = { acne: 'Acne', pigmentation: 'Pigmentation', texture: 'Texture', hydration: 'Hydration', aging: 'Aging', redness: 'Redness' };
  const chartData = Object.entries(metrics).filter(([, value]) => Number.isFinite(value))
    .map(([key, value]) => ({ metric: chartLabels[key], value, fullMark: 100 }));

  return (
    <article className="max-w-6xl mx-auto bg-gray-50 print:bg-white">
      {/* Compact Header */}
      <ClinicalHeader
        patientId={patientId}
        patientName={patientName}
        analysisDate={analysisDate}
        overallScore={executive_summary?.overall_score || 0}
        imageQuality={report_metadata?.image_quality || 0}
        confidencePercentage={report_metadata?.confidence_percentage || 0}
        clinicName={clinicName}
        clinicLogoUrl={clinicLogoUrl}
      />

      <div className="p-6 space-y-6 print:p-4">
        <KeyMetricsGrid metrics={metrics} />
        {chartData.length >= 3 && <RadarAnalysisChart chartData={chartData} />}
        {/* Red Flag Alerts - PRIORITY #1 */}
        <RedFlagAlerts redFlagIndicators={red_flag_indicators} />

        {/* Clinical Severity Scoring - PRIORITY #3 */}
        <ClinicalSeverityScoring
          gagsScore={executive_summary.gags_score}
          igaScore={executive_summary.iga_score}
          clinicalSeverity={executive_summary.clinical_severity}
          fitzpatrickType={comprehensive_scoring?.skin_type_classification?.fitzpatrick_type?.type}
        />

        {/* Biological Age Assessment - PRIORITY #1 */}
        <BiologicalAgeAssessment biologicalAgeData={biological_age_assessment} patientAge={patientAge} />

        {/* Differential Diagnosis - PRIORITY #2 */}
        <DifferentialDiagnosisCard differentialDiagnosis={differential_diagnosis} />

        {/* Dermatological Conditions Screening - Comprehensive */}
        <DermatologicalConditionsCard conditions={comprehensive_scoring?.dermatological_conditions_screening} />

        {/* Clinical Quick View - Existing */}
        <ClinicalQuickView
          primaryConcerns={executive_summary.primary_concerns}
          treatmentPriority={executive_summary.treatment_priority}
          riskProfiling={risk_profiling}
        />

        {/* Skin Type Classification */}
        {comprehensive_scoring?.skin_type_classification && (
          <SkinTypeClassificationBadge skinTypeClassification={comprehensive_scoring.skin_type_classification} />
        )}

        {/* Executive Summary - Compact */}
        <section className="bg-white rounded-xl border border-gray-200 p-5 print:border-gray-300">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-indigo-100 rounded-xl flex items-center justify-center flex-shrink-0 print:bg-gray-200">
              <Brain className="w-6 h-6 text-indigo-600 print:text-gray-700" />
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-bold text-gray-900 mb-2">Clinical Assessment</h2>
              <div className="grid md:grid-cols-3 gap-4 mb-4">
                <div>
                  <div className="text-xs text-gray-500 mb-1">Status</div>
                  <div className="font-bold text-gray-900">{executive_summary.assessment_level}</div>
                </div>
                <div>
                  <div className="text-xs text-gray-500 mb-1">Priority</div>
                  <div className={cn(
                    'font-bold capitalize',
                    executive_summary.treatment_priority === 'High' || executive_summary.treatment_priority === 'Urgent'
                      ? 'text-red-600' : executive_summary.treatment_priority === 'Moderate'
                      ? 'text-yellow-600' : 'text-green-600',
                    'print:text-gray-900'
                  )}>
                    {executive_summary.treatment_priority}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-500 mb-1">Prognosis</div>
                  <div className="font-bold text-gray-900 text-sm">{executive_summary.prognosis}</div>
                </div>
              </div>

              {executive_summary.primary_concerns.length > 0 && (
                <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg print:bg-gray-50 print:border-gray-300">
                  <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0 print:text-gray-700" />
                  <div>
                    <div className="text-xs font-bold text-amber-900 mb-1 print:text-gray-900">Primary Concerns</div>
                    <div className="text-xs text-amber-700 print:text-gray-700">
                      {executive_summary.primary_concerns.join(', ')}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Regional Analysis - Compact Grid */}
        <section className="regional-analysis-section">
          <h2 className="text-lg font-bold text-gray-900 mb-3 flex items-center gap-2">
            <Activity className="w-5 h-5 text-indigo-600 print:text-gray-700" />
            Regional Analysis
          </h2>
          <CompactRegionalGrid
            regions={[
              { key: 'forehead', label: 'Forehead', region: regional_analysis?.forehead || {}, image: images?.forehead || images?.primary },
              { key: 'right_cheek', label: 'Right Cheek', region: regional_analysis?.right_cheek || {}, image: images?.right_cheek },
              { key: 'left_cheek', label: 'Left Cheek', region: regional_analysis?.left_cheek || {}, image: images?.left_cheek },
              { key: 'chin', label: 'Chin', region: regional_analysis?.chin_region || {}, image: images?.chin },
              { key: 'nose', label: 'Nose', region: regional_analysis?.nose_profile || {}, image: images?.nose },
              { key: 'periocular', label: 'Eye Area', region: regional_analysis?.periocular || {}, image: images?.primary }
            ]}
          />
        </section>

        {/* Procedural Suitability Matrix */}
        {risk_profiling?.procedural_suitability && (
          <div className="procedural-suitability-section">
            <ProceduralSuitabilityMatrix proceduralSuitability={risk_profiling.procedural_suitability} />
          </div>
        )}

        {/* Comprehensive Scoring - Compact Cards */}
        {comprehensive_scoring && (
          <section>
            <h2 className="text-lg font-bold text-gray-900 mb-3">Detailed Metrics</h2>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Texture & Surface - NEW */}
              <TextureSurfaceCard textureSurface={comprehensive_scoring.texture_surface} />

              {/* Sebum & Inflammation - NEW */}
              <SebumInflammationCard sebumInflammation={comprehensive_scoring.sebum_inflammation} />

              {/* Acne Classification */}
              {comprehensive_scoring.acne_classification && (
                <CompactScoreCard
                  title="Acne Classification"
                  items={[
                    { key: 'blackheads', label: 'Blackheads', data: comprehensive_scoring.acne_classification.blackheads || { score: 0, assessment: 'N/A' } },
                    { key: 'whiteheads', label: 'Whiteheads', data: comprehensive_scoring.acne_classification.whiteheads || { score: 0, assessment: 'N/A' } },
                    { key: 'papules', label: 'Papules', data: comprehensive_scoring.acne_classification.papules || { score: 0, assessment: 'N/A' } },
                    { key: 'pustules', label: 'Pustules', data: comprehensive_scoring.acne_classification.pustules || { score: 0, assessment: 'N/A' } }
                  ]}
                />
              )}

              {/* Pigmentation */}
              {comprehensive_scoring.pigmentation && (
                <CompactScoreCard
                  title="Pigmentation"
                  items={[
                    { key: 'hyperpigmentation', label: 'Hyperpigmentation', data: comprehensive_scoring.pigmentation.hyperpigmentation || { score: 0, assessment: 'N/A' } },
                    { key: 'hypopigmentation', label: 'Hypopigmentation', data: comprehensive_scoring.pigmentation.hypopigmentation || { score: 0, assessment: 'N/A' } },
                    { key: 'uneven_tone', label: 'Uneven Tone', data: comprehensive_scoring.pigmentation.uneven_tone || { score: 0, assessment: 'N/A' } },
                    { key: 'melasma', label: 'Melasma', data: comprehensive_scoring.pigmentation.melasma || { score: 0, assessment: 'N/A' } }
                  ]}
                />
              )}

              {/* Aging & Elasticity */}
              {comprehensive_scoring.aging_elasticity && (
                <CompactScoreCard
                  title="Aging & Elasticity"
                  items={[
                    { key: 'dynamic_wrinkles', label: 'Dynamic Wrinkles', data: comprehensive_scoring.aging_elasticity.dynamic_wrinkles || { score: 0, assessment: 'N/A' } },
                    { key: 'static_wrinkles', label: 'Static Wrinkles', data: comprehensive_scoring.aging_elasticity.static_wrinkles || { score: 0, assessment: 'N/A' } },
                    { key: 'sagging', label: 'Volume Loss', data: comprehensive_scoring.aging_elasticity.sagging_volume_loss || { score: 0, assessment: 'N/A' } },
                    { key: 'elasticity', label: 'Elasticity', data: comprehensive_scoring.aging_elasticity.elasticity_firmness || { score: 0, assessment: 'N/A' } }
                  ]}
                />
              )}

              {/* Hydration & Barrier */}
              {comprehensive_scoring.hydration_barrier && (
                <CompactScoreCard
                  title="Hydration & Barrier"
                  items={[
                    { key: 'hydration', label: 'Hydration Level', data: comprehensive_scoring.hydration_barrier.hydration_level || { score: 0, assessment: 'N/A' } },
                    { key: 'barrier', label: 'Barrier Integrity', data: comprehensive_scoring.hydration_barrier.barrier_integrity || { score: 0, assessment: 'N/A' } }
                  ]}
                />
              )}

              {/* Environmental Damage */}
              {comprehensive_scoring.environmental_damage && (
                <CompactScoreCard
                  title="Environmental Damage"
                  items={[
                    { key: 'uv', label: 'UV Damage', data: comprehensive_scoring.environmental_damage.uv_damage || { score: 0, assessment: 'N/A' } },
                    { key: 'sunspots', label: 'Sunspots', data: comprehensive_scoring.environmental_damage.sunspots || { score: 0, assessment: 'N/A' } },
                    { key: 'photodamage', label: 'Photodamage', data: comprehensive_scoring.environmental_damage.cumulative_photodamage || { score: 0, assessment: 'N/A' } }
                  ]}
                />
              )}

              {/* Conditions Screening */}
              {comprehensive_scoring.conditions_screening && (
                <CompactScoreCard
                  title="Conditions Screening"
                  items={[
                    { key: 'rosacea', label: 'Rosacea', data: comprehensive_scoring.conditions_screening.rosacea_indicators || { score: 0, assessment: 'N/A' } },
                    { key: 'dermatitis', label: 'Dermatitis', data: comprehensive_scoring.conditions_screening.seborrheic_dermatitis || { score: 0, assessment: 'N/A' } },
                    { key: 'lesions', label: 'Suspicious Lesions', data: comprehensive_scoring.conditions_screening.suspicious_lesions || { score: 0, assessment: 'N/A' } }
                  ]}
                />
              )}

              {/* Scar Typing - NEW */}
              <ScarTypingCard scarTyping={comprehensive_scoring.scar_typing} />
            </div>
          </section>
        )}

        {/* AI Confidence Indicators - NEW */}
        <div className="ai-confidence-section">
          <AIConfidenceIndicators aiConfidenceIndicators={ai_confidence_indicators} />
        </div>

        {/* Follow-up Plan - NEW */}
        <div className="follow-up-plan-section">
          <FollowUpPlanSection followUpPlan={follow_up_plan} />
        </div>

        {/* Treatment Recommendations - Compact */}
        {treatment_recommendations && (
          <section className="treatment-plan-section">
            <h2 className="text-lg font-bold text-gray-900 mb-3">Treatment Plan</h2>
            <CompactTreatmentPlan
              highPriority={
                treatment_recommendations.high_priority || 
                treatment_recommendations.immediate_management
              }
              mediumPriority={
                treatment_recommendations.medium_priority || 
                treatment_recommendations.short_term
              }
              lowPriority={
                treatment_recommendations.low_priority || 
                treatment_recommendations.medium_term
              }
            />
          </section>
        )}

        {/* AI Disclaimer */}
        <div className="bg-amber-50 border-l-4 border-amber-500 rounded-lg p-4 text-sm print:bg-gray-50 print:border-gray-400">
          <div className="flex items-start gap-3">
            <Brain className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-amber-900 mb-2">AI-Generated Report Disclaimer</p>
              <p className="text-amber-800 text-xs leading-relaxed">
                This report has been generated using artificial intelligence technology and is intended for informational and clinical reference purposes only. 
                It does not constitute professional medical advice, diagnosis, or treatment. The AI analysis should be used as a supplementary tool to support clinical decision-making. 
                Always exercise professional medical judgment and consult with qualified healthcare providers for accurate diagnosis and treatment planning. 
                The accuracy of this report depends on image quality and AI model limitations.
              </p>
            </div>
          </div>
        </div>

        {/* Footer with Medikno Branding */}
        <div className="text-center text-xs text-gray-500 pt-6 border-t border-gray-200 print:text-gray-600">
          <div className="flex items-center justify-center gap-2 mb-2">
            <span className="text-xl font-bold text-gray-900">Medikno</span>
            {clinicName && <span className="text-gray-400">•</span>}
            {clinicName && <span className="font-semibold text-gray-700">{clinicName}</span>}
          </div>
          <div>Generated: {new Date(analysisDate).toLocaleDateString()} • Confidence: {report_metadata?.confidence_percentage || 'N/A'}% • Quality: {report_metadata?.image_quality || 'N/A'}/10</div>
          <div className="mt-2 text-gray-400">© {new Date().getFullYear()} Karsun Inno LLP. All rights reserved.</div>
        </div>
      </div>
    </article>
  );
};

export default ClinicalFacialReport;
