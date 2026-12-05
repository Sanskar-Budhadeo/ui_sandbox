
import React from 'react';
import { SafeMarkdown } from '@/components/ui/SafeMarkdown';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { AlertTriangle, CheckCircle, Info, TrendingUp, TrendingDown, Phone } from 'lucide-react';
import { motion } from 'framer-motion';
import { AnomalyDetection } from '@/components/reports/sections/AnomalyDetection';
import { detectHairAnomalies } from '@/utils/anomalyDetectors';
import { ClinicalDiagnosisCard } from '@/components/reports/sections/ClinicalDiagnosisCard';
import { TreatmentProtocolCard } from '@/components/reports/sections/TreatmentProtocolCard';
import { EnhancedZoneMapping } from '@/components/reports/sections/EnhancedZoneMapping';
import { GrowthPhaseDistributionChart } from '@/components/reports/charts/GrowthPhaseDistributionChart';
import { MicroscopicImagesGallery } from '@/components/reports/sections/MicroscopicImagesGallery';
import { averageReportScore } from '@/lib/reportScores';

interface RegionAnalysis {
  hair_density: {
    follicles_per_cm2: number;
    density_score: number;
    density_status: string;
  };
  hair_thickness: {
    average_thickness_microns: number;
    thickness_uniformity: string;
  };
  scalp_health: {
    scalp_condition: string;
    hydration_score: number;
    dandruff_flakes_present: boolean;
    redness_or_scaling: boolean;
  };
  growth_cycle: {
    anagen_to_telogen_ratio: number;
    growth_phase_distribution: string;
  };
  follicular_health: {
    visible_follicles_per_cm2: number;
    miniaturized_hairs_count: number;
    empty_follicle_count: number;
    dormant_follicles_visible: boolean;
    blocked_follicles: number;
    follicle_inflammation_detected: boolean;
  };
  hair_shedding: {
    visible_shedding_hairs: number;
    early_signs_of_alopecia: string;
  };
  hairline?: {
    recession_score: number;
    hairline_shape: string;
  };
  crown_thinning?: {
    thinning_level: string;
    whorl_pattern: string;
  };
  scalp_sensitivity: {
    scalp_sensitivity_score: number;
    painful_zones_on_touch: string[];
  };
  infection_signs: {
    scalp_infection_signs: boolean;
    fungal_pattern_detected: boolean;
    seborrheic_dermatitis_risk: string;
  };
  oil_sebum: {
    sebum_level_score: number;
    shine_detected: boolean;
  };
  hair_breakage: {
    hair_breakage_signs: boolean;
    split_ends_ratio: number;
  };
  vascularity: {
    capillary_visibility: string;
    vascular_issues_suspected: boolean;
  };
  zone_map: {
    thinning_zones?: string[];
    dandruff_zones?: string[];
    blocked_follicles_zones?: string[];
    painful_zones_on_touch?: string[];
  };
  region_health_score: number;
  summary: string;
  recommended_actions: string[];
}

interface ComprehensiveHairAnalysis {
  frontal: RegionAnalysis;
  crown: RegionAnalysis;
  left_side: RegionAnalysis;
  right_side: RegionAnalysis;
  back: RegionAnalysis;
  macro: RegionAnalysis;
  overall_analysis: {
    overall_health_score: number;
    primary_concerns: string[];
    treatment_priority: string;
    recommended_follow_up: string;
    professional_consultation_needed: boolean;
    primary_diagnosis?: {
      diagnosis: string;
      confidence_score: number;
      stage?: string;
      severity?: string;
    };
    differential_diagnoses?: Array<{
      diagnosis: string;
      likelihood: string;
      supporting_evidence: string[];
    }>;
    triage_level?: string;
    clinical_summary?: string;
  };
  // Additional fields from the comprehensive JSON
  scalp_zone_map?: {
    frontal?: { severity: number; concerns: string[] };
    temporal?: { severity: number; concerns: string[] };
    parietal?: { severity: number; concerns: string[] };
    occipital?: { severity: number; concerns: string[] };
    priority_zones?: string[];
  };
  treatment_timeline?: Array<{
    week: number;
    action: string;
    expected_outcome: string;
    focus: 'hydration' | 'strength' | 'growth' | 'scalp_health';
  }>;
  lifestyle_recommendations?: Array<{
    category: 'Diet' | 'Stress Management' | 'Styling Habits' | 'Environmental Protection';
    recommendation: string;
    reason: string;
  }>;
  scalp_health_metrics?: Array<{
    metric: string;
    value: number;
    fullMark: number;
  }>;
  growth_phase_distribution?: {
    anagen: string | number;
    catagen: string | number;
    telogen: string | number;
  };
  microscopic_images?: string[];
}

interface ComprehensiveHairReportProps {
  analysis: ComprehensiveHairAnalysis;
  imageUrls?: {
    frontal?: string;
    crown?: string;
    left_side?: string;
    right_side?: string;
    back?: string;
    macro?: string;
  };
}

const getSeverityColor = (score: number) => {
  if (score >= 80) return 'text-green-600 bg-green-50';
  if (score >= 60) return 'text-yellow-600 bg-yellow-50';
  if (score >= 40) return 'text-orange-600 bg-orange-50';
  return 'text-red-600 bg-red-50';
};

const getSeverityIcon = (score: number) => {
  if (score >= 80) return CheckCircle;
  if (score >= 60) return Info;
  return AlertTriangle;
};

const RegionCard: React.FC<{ title: string; analysis: RegionAnalysis; imageUrl?: string }> = ({
  title,
  analysis,
  imageUrl
}) => {
  // Safety check - if analysis is null/undefined, return a placeholder card
  if (!analysis) {
    return (
      <Card className="h-full">
        <CardHeader>
          <CardTitle className="text-lg">{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-500">Analysis data not available</p>
        </CardContent>
      </Card>
    );
  }

  const SeverityIcon = getSeverityIcon(analysis.region_health_score || 0);
  
  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">{title}</CardTitle>
          <div className={`flex items-center gap-2 px-3 py-1 rounded-full ${getSeverityColor(analysis.region_health_score)}`}>
            <SeverityIcon className="w-4 h-4" />
            <span className="font-semibold">{analysis.region_health_score}/100</span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Image */}
        {imageUrl && (
          <div className="aspect-video rounded-lg overflow-hidden bg-gray-100">
            <img src={imageUrl} alt={title} className="w-full h-full object-cover" />
          </div>
        )}

        {/* Key Metrics */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-gray-600">Hair Density</p>
            <p className="font-semibold">{analysis?.hair_density?.follicles_per_cm2 || 'N/A'}/cm²</p>
            <Badge variant="outline" className="text-xs">
              {analysis?.hair_density?.density_status || 'Unknown'}
            </Badge>
          </div>
          <div>
            <p className="text-sm text-gray-600">Hair Thickness</p>
            <p className="font-semibold">{analysis?.hair_thickness?.average_thickness_microns || 'N/A'}μm</p>
            <Badge variant="outline" className="text-xs">
              {analysis?.hair_thickness?.thickness_uniformity || 'Unknown'}
            </Badge>
          </div>
        </div>

        {/* Scalp Health */}
        <div>
          <p className="text-sm text-gray-600 mb-2">Scalp Health</p>
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-sm">Hydration</span>
              <div className="flex items-center gap-2">
                <Progress value={analysis?.scalp_health?.hydration_score || 0} className="w-16 h-2" />
                <span className="text-xs font-medium">{analysis?.scalp_health?.hydration_score || 0}%</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-1">
              <Badge variant={analysis?.scalp_health?.dandruff_flakes_present ? "destructive" : "outline"} className="text-xs">
                {analysis?.scalp_health?.dandruff_flakes_present ? "Dandruff" : "No Dandruff"}
              </Badge>
              <Badge variant={analysis?.scalp_health?.redness_or_scaling ? "destructive" : "outline"} className="text-xs">
                {analysis?.scalp_health?.redness_or_scaling ? "Irritation" : "No Irritation"}
              </Badge>
            </div>
          </div>
        </div>

        {/* Follicular Health */}
        <div>
          <p className="text-sm text-gray-600 mb-2">Follicular Health</p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-gray-500">Visible:</span>
              <span className="font-medium ml-1">{analysis?.follicular_health?.visible_follicles_per_cm2 || 0}/cm²</span>
            </div>
            <div>
              <span className="text-gray-500">Miniaturized:</span>
              <span className="font-medium ml-1">{analysis?.follicular_health?.miniaturized_hairs_count || 0}</span>
            </div>
            <div>
              <span className="text-gray-500">Empty:</span>
              <span className="font-medium ml-1">{analysis?.follicular_health?.empty_follicle_count || 0}</span>
            </div>
            <div>
              <span className="text-gray-500">Blocked:</span>
              <span className="font-medium ml-1">{analysis?.follicular_health?.blocked_follicles || 0}</span>
            </div>
          </div>
        </div>

        {/* Summary */}
        <div className="pt-2 border-t">
          <SafeMarkdown 
            content={analysis.summary}
            className="text-sm text-gray-700 prose prose-sm max-w-none"
          />
        </div>

        {/* Recommended Actions */}
        {analysis.recommended_actions.length > 0 && (
          <div>
            <p className="text-sm font-medium text-gray-800 mb-2">Recommendations:</p>
            <ul className="space-y-1">
              {analysis.recommended_actions.slice(0, 3).map((action, index) => (
                <li key={index} className="text-xs text-gray-600 flex items-start gap-1">
                  <span className="w-1 h-1 rounded-full bg-gray-400 mt-1.5 flex-shrink-0" />
                  {action}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export const ComprehensiveHairReport: React.FC<ComprehensiveHairReportProps> = ({
  analysis,
  imageUrls = {}
}) => {
  const regions = [
    { key: 'frontal', title: 'Frontal Scalp', analysis: analysis.frontal },
    { key: 'crown', title: 'Crown', analysis: analysis.crown },
    { key: 'left_side', title: 'Left Side', analysis: analysis.left_side },
    { key: 'right_side', title: 'Right Side', analysis: analysis.right_side },
    { key: 'back', title: 'Back of Head', analysis: analysis.back },
    { key: 'macro', title: 'Macro Close-up', analysis: analysis.macro },
  ];

  const getTreatmentPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent': return 'bg-red-100 text-red-800';
      case 'high': return 'bg-orange-100 text-orange-800';
      case 'medium': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-green-100 text-green-800';
    }
  };

  // Detect anomalies for this analysis
  const anomalies = detectHairAnomalies(analysis);
  
  // Handle consult doctor action
  const handleConsultDoctor = () => {
    console.log("Redirecting to doctor consultation for hair analysis");
    // In a real app, this would navigate to booking or contact system
  };

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-8">
      {/* Overall Assessment */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl flex items-center gap-3">
              Comprehensive Hair Analysis Report
              <div className={`flex items-center gap-2 px-4 py-2 rounded-full ${getSeverityColor(analysis.overall_analysis.overall_health_score)}`}>
                <span className="font-bold">{analysis.overall_analysis.overall_health_score}/100</span>
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Overall Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="text-center">
                <div className="text-2xl font-bold text-gray-900 mb-1">
                  {analysis.overall_analysis.overall_health_score}/100
                </div>
                <p className="text-sm text-gray-600">Overall Health Score</p>
              </div>
              <div className="text-center">
                <div className={`inline-flex px-3 py-1 rounded-full text-sm font-medium ${getTreatmentPriorityColor(analysis.overall_analysis.treatment_priority)}`}>
                  {analysis.overall_analysis.treatment_priority.toUpperCase()}
                </div>
                <p className="text-sm text-gray-600 mt-1">Treatment Priority</p>
              </div>
              <div className="text-center">
                <div className={`text-2xl mb-1 ${analysis.overall_analysis.professional_consultation_needed ? 'text-orange-600' : 'text-green-600'}`}>
                  {analysis.overall_analysis.professional_consultation_needed ? '⚠️' : '✅'}
                </div>
                <p className="text-sm text-gray-600">
                  {analysis.overall_analysis.professional_consultation_needed ? 'Consultation Needed' : 'Self-Care Sufficient'}
                </p>
              </div>
            </div>

            {/* Primary Concerns */}
            <div>
              <h3 className="font-semibold text-gray-800 mb-3">Primary Concerns</h3>
              <div className="flex flex-wrap gap-2">
                {analysis.overall_analysis.primary_concerns.map((concern, index) => (
                  <Badge key={index} variant="outline" className="text-sm">
                    {concern}
                  </Badge>
                ))}
              </div>
            </div>

            {/* Follow-up Recommendation */}
            <div className="bg-blue-50 p-4 rounded-lg">
              <h3 className="font-semibold text-blue-800 mb-2">Follow-up Recommendation</h3>
              <p className="text-blue-700 text-sm">{analysis.overall_analysis.recommended_follow_up}</p>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Anomaly Detection Section */}
      <AnomalyDetection 
        anomalies={anomalies}
        analysisType="hair"
        patientId="hair-analysis" // This would be passed as a prop in real implementation
        onConsultDoctor={handleConsultDoctor}
      />

      {/* Regional Analysis Grid */}
      <div>
        <h2 className="text-xl font-bold text-gray-900 mb-6">Regional Analysis</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {regions.map((region, index) => (
            <motion.div
              key={region.key}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <RegionCard
                title={region.title}
                analysis={region.analysis}
                imageUrl={imageUrls[region.key as keyof typeof imageUrls]}
              />
            </motion.div>
          ))}
        </div>
      </div>

      {/* Clinical Diagnosis Section */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
      >
        <ClinicalDiagnosisCard overallAnalysis={analysis.overall_analysis} />
      </motion.div>

      {/* Growth Phase Distribution Chart */}
      {analysis.growth_phase_distribution && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
        >
          <Card className="border-none shadow-xl">
            <CardHeader className="bg-gradient-to-r from-indigo-50 to-purple-50 border-b border-indigo-100">
              <CardTitle className="text-xl text-indigo-800">Growth Phase Distribution</CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <GrowthPhaseDistributionChart
                anagen={typeof analysis.growth_phase_distribution.anagen === 'string' 
                  ? parseInt(analysis.growth_phase_distribution.anagen) 
                  : analysis.growth_phase_distribution.anagen}
                catagen={typeof analysis.growth_phase_distribution.catagen === 'string' 
                  ? parseInt(analysis.growth_phase_distribution.catagen) 
                  : analysis.growth_phase_distribution.catagen}
                telogen={typeof analysis.growth_phase_distribution.telogen === 'string' 
                  ? parseInt(analysis.growth_phase_distribution.telogen) 
                  : analysis.growth_phase_distribution.telogen}
              />
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Enhanced Zone Mapping */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.8 }}
      >
        <EnhancedZoneMapping
          scalpZoneMap={analysis.scalp_zone_map}
          scalpHealthMetrics={analysis.scalp_health_metrics}
          regionData={regions.reduce((acc, region) => {
            acc[region.key] = region.analysis;
            return acc;
          }, {} as any)}
        />
      </motion.div>

      {/* Treatment Protocol */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.9 }}
      >
        <TreatmentProtocolCard
          treatmentTimeline={analysis.treatment_timeline}
          lifestyleRecommendations={analysis.lifestyle_recommendations}
          regionRecommendations={regions.reduce((acc, region) => {
            if (region.analysis?.recommended_actions) {
              acc[region.key] = region.analysis.recommended_actions;
            }
            return acc;
          }, {} as any)}
        />
      </motion.div>

      {/* Microscopic Images Gallery */}
      {analysis.microscopic_images && analysis.microscopic_images.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.0 }}
        >
          <MicroscopicImagesGallery analysis={{
            microscopic_images: analysis.microscopic_images
          } as any} />
        </motion.div>
      )}

      {/* Detailed Metrics Summary */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.1 }}
      >
        <Card>
          <CardHeader>
            <CardTitle>Clinical Metrics Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Average scores across all regions */}
              <div>
                <h4 className="font-medium text-gray-800 mb-2">Average Density</h4>
                <div className="text-2xl font-bold text-gray-900">
                  {Math.round(regions.filter(r => r.analysis?.hair_density?.follicles_per_cm2).reduce((sum, r) => sum + r.analysis.hair_density.follicles_per_cm2, 0) / regions.filter(r => r.analysis?.hair_density?.follicles_per_cm2).length) || 0}
                </div>
                <p className="text-sm text-gray-600">follicles/cm²</p>
              </div>
              
              <div>
                <h4 className="font-medium text-gray-800 mb-2">Average Thickness</h4>
                <div className="text-2xl font-bold text-gray-900">
                  {Math.round(regions.filter(r => r.analysis?.hair_thickness?.average_thickness_microns).reduce((sum, r) => sum + r.analysis.hair_thickness.average_thickness_microns, 0) / regions.filter(r => r.analysis?.hair_thickness?.average_thickness_microns).length) || 0}
                </div>
                <p className="text-sm text-gray-600">microns</p>
              </div>
              
              <div>
                <h4 className="font-medium text-gray-800 mb-2">Scalp Health</h4>
                <div className="text-2xl font-bold text-gray-900">
                  {averageReportScore(regions.map(r => r.analysis?.scalp_health?.hydration_score))}%
                </div>
                <p className="text-sm text-gray-600">hydration</p>
              </div>
              
              <div>
                <h4 className="font-medium text-gray-800 mb-2">Regional Health</h4>
                <div className="text-2xl font-bold text-gray-900">
                  {Math.round(regions.filter(r => r.analysis?.region_health_score !== undefined).reduce((sum, r) => sum + r.analysis.region_health_score, 0) / regions.filter(r => r.analysis?.region_health_score !== undefined).length) || 0}
                </div>
                <p className="text-sm text-gray-600">average score</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
};
