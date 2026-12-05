import React from 'react';
import { SafeMarkdown } from '@/components/ui/SafeMarkdown';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Activity, 
  AlertTriangle, 
  Calendar, 
  Camera, 
  ChevronRight, 
  CircuitBoard, 
  Heart, 
  MapPin, 
  Target, 
  TrendingUp,
  User,
  Zap
} from 'lucide-react';
import { motion } from 'framer-motion';

interface RegionAnalysis {
  hair_density: {
    value: number;
    status: string;
    details: string;
  };
  hair_thickness: {
    average_diameter: number;
    variation: string;
    assessment: string;
  };
  scalp_health: {
    hydration_score: number;
    dandruff_flakes_present: boolean;
    redness_or_scaling: boolean;
    overall_condition: string;
  };
  follicular_health: {
    miniaturization_score: number;
    inflammation_present: boolean;
    sebum_production: string;
    assessment: string;
  };
  summary: string;
  recommendations: string[];
}

interface ClinicalDiagnosis {
  primary_diagnosis: {
    condition: string;
    confidence_score: number;
    severity: string;
  };
  differential_diagnoses: Array<{
    condition: string;
    probability: number;
    notes: string;
  }>;
  triage_level: string;
  clinical_summary: string;
  treatment_priority: string;
  consultation_requirement: string;
  follow_up_recommendation: string;
}

interface TreatmentTimelineEvent {
  week: number;
  action: string;
  expected_outcome: string;
  focus: 'hydration' | 'strength' | 'growth' | 'scalp_health';
}

interface LifestyleRecommendation {
  category: 'Diet' | 'Stress Management' | 'Styling Habits' | 'Environmental Protection';
  recommendation: string;
  reason: string;
}

interface EnhancedComprehensiveHairAnalysis {
  id: string;
  patient_id: string;
  frontal_analysis: RegionAnalysis;
  crown_analysis: RegionAnalysis;
  left_side_analysis: RegionAnalysis;
  right_side_analysis: RegionAnalysis;
  back_analysis: RegionAnalysis;
  macro_analysis: RegionAnalysis;
  overall_analysis: {
    overall_health_score: number;
    primary_concerns: string[];
    anomaly_detection: {
      unusual_patterns: string[];
      risk_factors: string[];
      requires_attention: string[];
    };
    clinical_diagnosis: ClinicalDiagnosis;
    growth_phase_distribution: {
      anagen_percentage: number;
      catagen_percentage: number;
      telogen_percentage: number;
      assessment: string;
    };
    scalp_zone_map: {
      priority_zones: string[];
      severity_mapping: Record<string, number>;
    };
    treatment_timeline: TreatmentTimelineEvent[];
    lifestyle_recommendations: LifestyleRecommendation[];
  };
  frontal_image_url?: string;
  crown_image_url?: string;
  left_side_image_url?: string;
  right_side_image_url?: string;
  back_image_url?: string;
  macro_image_url?: string;
  microscopic_images?: string[];
  created_at: string;
}

interface EnhancedComprehensiveHairReportProps {
  analysis: EnhancedComprehensiveHairAnalysis;
  imageUrls?: {
    frontal?: string;
    crown?: string;
    left_side?: string;
    right_side?: string;
    back?: string;
    macro?: string;
  };
}

const RegionalAnalysisCard: React.FC<{
  title: string;
  analysis: RegionAnalysis;
  imageUrl?: string;
}> = ({ title, analysis, imageUrl }) => {
  const getDensityColor = (value: number) => {
    if (value >= 80) return 'bg-scoring-excellent text-scoring-excellent';
    if (value >= 60) return 'bg-scoring-good text-scoring-good';
    if (value >= 40) return 'bg-scoring-average text-scoring-average';
    if (value >= 20) return 'bg-scoring-poor text-scoring-poor';
    return 'bg-scoring-critical text-scoring-critical';
  };

  const getHealthColor = (score: number) => {
    if (score >= 80) return 'text-scoring-excellent';
    if (score >= 60) return 'text-scoring-good';
    if (score >= 40) return 'text-scoring-average';
    if (score >= 20) return 'text-scoring-poor';
    return 'text-scoring-critical';
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="card-minimal">
        <CardHeader className="bg-category-hair-light border-b border-category-hair/20">
          <CardTitle className="text-lg text-category-hair flex items-center gap-2">
            <MapPin className="h-4 w-4" />
            {title} Region
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          {/* Image */}
          {imageUrl && (
            <div className="aspect-video bg-muted rounded-lg overflow-hidden">
              <img
                src={imageUrl}
                alt={`${title} region view`}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          {/* Key Metrics */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Hair Density</span>
                <Badge className={getDensityColor(analysis.hair_density.value)}>
                  {analysis.hair_density.value}%
                </Badge>
              </div>
              <Progress value={analysis.hair_density.value} className="h-2" />
              <p className="text-xs text-muted-foreground">{analysis.hair_density.details}</p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Scalp Health</span>
                <span className={`text-sm font-medium ${getHealthColor(analysis.scalp_health.hydration_score)}`}>
                  {Number(analysis?.scalp_health?.hydration_score) || 0}%
                </span>
              </div>
              <Progress value={analysis.scalp_health.hydration_score} className="h-2" />
              <div className="flex gap-1">
                {analysis.scalp_health.dandruff_flakes_present && (
                  <Badge variant="destructive" className="text-xs">Dandruff</Badge>
                )}
                {analysis.scalp_health.redness_or_scaling && (
                  <Badge variant="destructive" className="text-xs">Irritation</Badge>
                )}
              </div>
            </div>
          </div>

          {/* Hair Thickness */}
          <div className="space-y-2">
            <h4 className="font-medium text-sm">Hair Thickness Analysis</h4>
            <div className="bg-muted/50 p-3 rounded-lg">
              <div className="flex justify-between items-center mb-1">
                <span className="text-xs text-muted-foreground">Average Diameter</span>
                <span className="text-sm font-medium">{analysis.hair_thickness.average_diameter}μm</span>
              </div>
              <p className="text-xs text-muted-foreground">{analysis.hair_thickness.assessment}</p>
            </div>
          </div>

          {/* Follicular Health */}
          <div className="space-y-2">
            <h4 className="font-medium text-sm flex items-center gap-2">
              <CircuitBoard className="h-3 w-3" />
              Follicular Health
            </h4>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs text-muted-foreground">Miniaturization Score</span>
                <span className="text-sm font-medium">{analysis.follicular_health.miniaturization_score}%</span>
              </div>
              <Progress value={100 - analysis.follicular_health.miniaturization_score} className="h-1" />
              {analysis.follicular_health.inflammation_present && (
                <Badge variant="destructive" className="text-xs">Inflammation Present</Badge>
              )}
            </div>
          </div>

          {/* Summary */}
          <div className="space-y-2">
            <h4 className="font-medium text-sm">Regional Summary</h4>
            <SafeMarkdown 
              content={analysis.summary}
              className="text-sm text-muted-foreground prose prose-sm max-w-none"
            />
          </div>

          {/* Recommendations */}
          {analysis.recommendations && analysis.recommendations.length > 0 && (
            <div className="space-y-2">
              <h4 className="font-medium text-sm">Recommendations</h4>
              <ul className="space-y-1">
                {analysis.recommendations.slice(0, 3).map((recommendation, index) => (
                  <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                    <ChevronRight className="h-3 w-3 mt-0.5 text-category-hair flex-shrink-0" />
                    {recommendation}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};

const ClinicalDiagnosisSection: React.FC<{ diagnosis: ClinicalDiagnosis }> = ({ diagnosis }) => {
  const getTriageColor = (level: string) => {
    switch (level.toLowerCase()) {
      case 'critical': return 'bg-scoring-critical text-scoring-critical';
      case 'urgent': return 'bg-scoring-poor text-scoring-poor';
      case 'routine': return 'bg-scoring-good text-scoring-good';
      default: return 'bg-scoring-average text-scoring-average';
    }
  };

  const getConfidenceColor = (score: number) => {
    if (score >= 90) return 'text-scoring-excellent';
    if (score >= 70) return 'text-scoring-good';
    if (score >= 50) return 'text-scoring-average';
    return 'text-scoring-poor';
  };

  return (
    <Card className="card-minimal">
      <CardHeader className="bg-category-medicine-light border-b border-category-medicine/20">
        <CardTitle className="text-xl text-category-medicine flex items-center gap-2">
          <Activity className="h-5 w-5" />
          Clinical Diagnosis & Assessment
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6 space-y-6">
        {/* Primary Diagnosis */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-lg">Primary Diagnosis</h3>
            <div className="flex items-center gap-2">
              <Badge className={getTriageColor(diagnosis.triage_level)}>
                {diagnosis.triage_level}
              </Badge>
              <span className={`text-sm font-medium ${getConfidenceColor(diagnosis.primary_diagnosis.confidence_score)}`}>
                {diagnosis.primary_diagnosis.confidence_score}% confidence
              </span>
            </div>
          </div>
          <div className="bg-muted/50 p-4 rounded-lg">
            <h4 className="font-medium text-lg mb-2">{diagnosis.primary_diagnosis.condition}</h4>
            <Badge variant="outline" className="mb-2">{diagnosis.primary_diagnosis.severity}</Badge>
            <p className="text-sm text-muted-foreground">{diagnosis.clinical_summary}</p>
          </div>
        </div>

        {/* Differential Diagnoses */}
        {diagnosis.differential_diagnoses && diagnosis.differential_diagnoses.length > 0 && (
          <div className="space-y-3">
            <h3 className="font-semibold">Differential Diagnoses</h3>
            <div className="space-y-2">
              {diagnosis.differential_diagnoses.map((diff, index) => (
                <div key={index} className="border border-border rounded-lg p-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-medium">{diff.condition}</span>
                    <span className="text-sm text-muted-foreground">{diff.probability}% probability</span>
                  </div>
                  <p className="text-sm text-muted-foreground">{diff.notes}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Treatment & Follow-up */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <h4 className="font-medium flex items-center gap-2">
              <Target className="h-4 w-4" />
              Treatment Priority
            </h4>
            <p className="text-sm text-muted-foreground">{diagnosis.treatment_priority}</p>
          </div>
          <div className="space-y-2">
            <h4 className="font-medium flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Follow-up Recommendation
            </h4>
            <p className="text-sm text-muted-foreground">{diagnosis.follow_up_recommendation}</p>
          </div>
        </div>

        {diagnosis.consultation_requirement && (
          <div className="bg-amber-50 border border-amber-200 p-4 rounded-lg">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5" />
              <div>
                <h4 className="font-medium text-amber-800">Consultation Requirement</h4>
                <p className="text-sm text-amber-700">{diagnosis.consultation_requirement}</p>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const TreatmentTimelineSection: React.FC<{ timeline: TreatmentTimelineEvent[] }> = ({ timeline }) => {
  const getFocusColor = (focus: string) => {
    switch (focus) {
      case 'hydration': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'strength': return 'bg-green-100 text-green-800 border-green-200';
      case 'growth': return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'scalp_health': return 'bg-orange-100 text-orange-800 border-orange-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getFocusIcon = (focus: string) => {
    switch (focus) {
      case 'hydration': return <Zap className="h-3 w-3" />;
      case 'strength': return <Heart className="h-3 w-3" />;
      case 'growth': return <TrendingUp className="h-3 w-3" />;
      case 'scalp_health': return <Activity className="h-3 w-3" />;
      default: return <Target className="h-3 w-3" />;
    }
  };

  return (
    <Card className="card-minimal">
      <CardHeader className="bg-category-skin-light border-b border-category-skin/20">
        <CardTitle className="text-xl text-category-skin flex items-center gap-2">
          <Calendar className="h-5 w-5" />
          Treatment Protocol Timeline
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <div className="space-y-4">
          {timeline.map((event, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3, delay: index * 0.1 }}
              className="relative pl-8 border-l border-border last:border-l-0"
            >
              <div className="absolute -left-2 top-0 w-4 h-4 bg-background border-2 border-category-skin rounded-full"></div>
              <div className="bg-muted/50 p-4 rounded-lg">
                <div className="flex items-center justify-between mb-3">
                  <span className="font-semibold text-lg">Week {event.week}</span>
                  <Badge className={getFocusColor(event.focus)} variant="outline">
                    {getFocusIcon(event.focus)}
                    <span className="ml-1 capitalize">{event.focus.replace('_', ' ')}</span>
                  </Badge>
                </div>
                <h4 className="font-medium text-foreground mb-2">{event.action}</h4>
                <p className="text-sm text-muted-foreground">{event.expected_outcome}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

const LifestyleRecommendationsSection: React.FC<{ recommendations: LifestyleRecommendation[] }> = ({ recommendations }) => {
  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'Diet': return '🥗';
      case 'Stress Management': return '🧘';
      case 'Styling Habits': return '💇';
      case 'Environmental Protection': return '🛡️';
      default: return '📋';
    }
  };

  return (
    <Card className="card-minimal">
      <CardHeader className="bg-category-cosmetic-light border-b border-category-cosmetic/20">
        <CardTitle className="text-xl text-category-cosmetic flex items-center gap-2">
          <User className="h-5 w-5" />
          Lifestyle Recommendations
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {recommendations.map((recommendation, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: index * 0.1 }}
              className="border border-border rounded-lg p-4 bg-card"
            >
              <div className="flex items-center gap-2 mb-3">
                <span className="text-lg">{getCategoryIcon(recommendation.category)}</span>
                <h4 className="font-medium text-category-cosmetic">{recommendation.category}</h4>
              </div>
              <p className="text-sm text-foreground mb-2">{recommendation.recommendation}</p>
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-3 w-3 mt-0.5 text-muted-foreground flex-shrink-0" />
                <p className="text-xs text-muted-foreground">{recommendation.reason}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

const MicroscopicImagesSection: React.FC<{ images: string[] }> = ({ images }) => {
  if (!images || images.length === 0) {
    return null;
  }

  return (
    <Card className="card-minimal">
      <CardHeader className="bg-category-hair-light border-b border-category-hair/20">
        <CardTitle className="text-xl text-category-hair flex items-center gap-2">
          <Camera className="h-5 w-5" />
          Microscopic Analysis Images
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {images.map((imageUrl, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3, delay: index * 0.1 }}
              className="relative group aspect-square bg-muted rounded-lg overflow-hidden"
            >
              <img
                src={imageUrl}
                alt={`Microscopic view ${index + 1}`}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
            </motion.div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

export const EnhancedComprehensiveHairReport: React.FC<EnhancedComprehensiveHairReportProps> = ({
  analysis,
  imageUrls = {}
}) => {
  const overallScore = analysis.overall_analysis?.overall_health_score || 0;
  
  const getScoreColor = (score: number) => {
    if (score >= 85) return 'text-scoring-excellent';
    if (score >= 70) return 'text-scoring-good';
    if (score >= 50) return 'text-scoring-average';
    if (score >= 30) return 'text-scoring-poor';
    return 'text-scoring-critical';
  };

  const getScoreBadge = (score: number) => {
    if (score >= 85) return 'bg-scoring-excellent text-scoring-excellent';
    if (score >= 70) return 'bg-scoring-good text-scoring-good';
    if (score >= 50) return 'bg-scoring-average text-scoring-average';
    if (score >= 30) return 'bg-scoring-poor text-scoring-poor';
    return 'bg-scoring-critical text-scoring-critical';
  };

  const regions = [
    { key: 'frontal', title: 'Frontal', analysis: analysis.frontal_analysis, imageUrl: imageUrls.frontal || analysis.frontal_image_url },
    { key: 'crown', title: 'Crown', analysis: analysis.crown_analysis, imageUrl: imageUrls.crown || analysis.crown_image_url },
    { key: 'left_side', title: 'Left Side', analysis: analysis.left_side_analysis, imageUrl: imageUrls.left_side || analysis.left_side_image_url },
    { key: 'right_side', title: 'Right Side', analysis: analysis.right_side_analysis, imageUrl: imageUrls.right_side || analysis.right_side_image_url },
    { key: 'back', title: 'Back', analysis: analysis.back_analysis, imageUrl: imageUrls.back || analysis.back_image_url },
    { key: 'macro', title: 'Macro View', analysis: analysis.macro_analysis, imageUrl: imageUrls.macro || analysis.macro_image_url },
  ].filter(region => region.analysis);

  return (
    <div className="space-y-6">
      {/* Overall Assessment */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <Card className="card-elevated">
          <CardHeader className="text-center py-8">
            <div className="mx-auto w-20 h-20 rounded-full bg-muted flex items-center justify-center mb-4">
              <span className={`text-3xl font-bold ${getScoreColor(overallScore)}`}>
                {overallScore}
              </span>
            </div>
            <CardTitle className="text-2xl mb-2">Overall Hair Health Assessment</CardTitle>
            <Badge className={getScoreBadge(overallScore)} variant="outline">
              {overallScore >= 85 ? 'Excellent' : 
               overallScore >= 70 ? 'Good' : 
               overallScore >= 50 ? 'Average' : 
               overallScore >= 30 ? 'Poor' : 'Critical'}
            </Badge>
          </CardHeader>
        </Card>
      </motion.div>

      {/* Clinical Diagnosis */}
      {analysis.overall_analysis?.clinical_diagnosis && (
        <ClinicalDiagnosisSection diagnosis={analysis.overall_analysis.clinical_diagnosis} />
      )}

      {/* Regional Analysis */}
      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="grid w-full grid-cols-7">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          {regions.map(region => (
            <TabsTrigger key={region.key} value={region.key} className="text-xs">
              {region.title}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {regions.map(region => (
              <RegionalAnalysisCard
                key={region.key}
                title={region.title}
                analysis={region.analysis}
                imageUrl={region.imageUrl}
              />
            ))}
          </div>
        </TabsContent>

        {regions.map(region => (
          <TabsContent key={region.key} value={region.key}>
            <RegionalAnalysisCard
              title={region.title}
              analysis={region.analysis}
              imageUrl={region.imageUrl}
            />
          </TabsContent>
        ))}
      </Tabs>

      {/* Treatment Timeline */}
      {analysis.overall_analysis?.treatment_timeline && analysis.overall_analysis.treatment_timeline.length > 0 && (
        <TreatmentTimelineSection timeline={analysis.overall_analysis.treatment_timeline} />
      )}

      {/* Lifestyle Recommendations */}
      {analysis.overall_analysis?.lifestyle_recommendations && analysis.overall_analysis.lifestyle_recommendations.length > 0 && (
        <LifestyleRecommendationsSection recommendations={analysis.overall_analysis.lifestyle_recommendations} />
      )}

      {/* Microscopic Images */}
      {analysis.microscopic_images && analysis.microscopic_images.length > 0 && (
        <MicroscopicImagesSection images={analysis.microscopic_images} />
      )}
    </div>
  );
};