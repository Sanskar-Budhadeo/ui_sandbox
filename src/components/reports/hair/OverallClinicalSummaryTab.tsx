import React from "react";
import { SafeMarkdown } from '@/components/ui/SafeMarkdown';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  Stethoscope, 
  Brain, 
  AlertTriangle, 
  Target, 
  TrendingUp,
  Activity,
  Eye,
  FileText,
  CheckCircle,
  XCircle,
  Info
} from "lucide-react";
import { getScoringLabel, getScoringTextColor } from "@/components/ui/scoring-colors";

interface OverallClinicalSummaryTabProps {
  analysis: any;
}

export const OverallClinicalSummaryTab: React.FC<OverallClinicalSummaryTabProps> = ({ 
  analysis 
}) => {
  const overallAnalysis = analysis.overall_analysis || {};
  const overallHealthScore = analysis.overall_health_score || 75;
  const diagnosticConfidence = analysis.diagnostic_confidence || 85;
  
  // Extract comprehensive clinical data
  const primaryDiagnosis = overallAnalysis.primary_diagnosis || {};
  const differentialDiagnosesRaw = overallAnalysis.differential_diagnoses || [];
  const differentialDiagnoses = (differentialDiagnosesRaw as any[])
    .filter(Boolean)
    .filter((d) => !(typeof d === 'string' && /^Condition\s+\d+$/i.test(d)) && !(/^Condition\s+\d+$/i.test((d as any)?.name || (d as any)?.condition || '')));
  const clinicalRationale = analysis.clinical_rationale || "";
  
  // Common hair conditions assessment
  const getCommonConditionsAssessment = () => {
    const conditions = [];
    
    // Analyze all regions for patterns
    const regions = ['frontal_analysis', 'crown_analysis', 'left_side_analysis', 'right_side_analysis', 'back_analysis'];
    
    let dandruffCount = 0;
    let miniaturizationCount = 0;
    let inflammationCount = 0;
    let breakageCount = 0;
    let alopeciaPatterns = 0;
    
    regions.forEach(region => {
      const regionData = analysis[region];
      if (regionData?.scalp_health?.dandruff_flakes_present) dandruffCount++;
      if (regionData?.follicular_health?.miniaturized_hairs_count > 5) miniaturizationCount++;
      if (regionData?.infection_signs?.scalp_infection_signs) inflammationCount++;
      if (regionData?.hair_breakage?.hair_breakage_signs) breakageCount++;
      if (regionData?.hair_shedding?.early_signs_of_alopecia !== 'none') alopeciaPatterns++;
    });
    
    // Trichotillomania Assessment
    if (breakageCount >= 2) {
      conditions.push({
        condition: "Trichotillomania (Hair Pulling Disorder)",
        likelihood: breakageCount >= 4 ? "High" : "Moderate",
        severity: breakageCount >= 4 ? "Significant" : "Mild to Moderate",
        description: "Multiple regions showing hair breakage patterns consistent with repetitive pulling or manipulation. Characterized by irregular hair lengths, increased split ends, and mechanical damage patterns.",
        recommendations: [
          "Behavioral therapy consultation recommended",
          "Stress management techniques",
          "Protective styling to reduce accessibility",
          "Regular monitoring of affected areas"
        ],
        color: breakageCount >= 4 ? "text-scoring-critical" : "text-scoring-poor"
      });
    }
    
    // Dandruff/Seborrheic Dermatitis
    if (dandruffCount >= 1) {
      conditions.push({
        condition: "Seborrheic Dermatitis/Dandruff",
        likelihood: dandruffCount >= 3 ? "High" : "Moderate",
        severity: dandruffCount >= 3 ? "Widespread" : "Localized",
        description: "Flaking and scaling of the scalp with possible inflammation. Early intervention can prevent progression to more severe inflammatory conditions.",
        recommendations: [
          "Antifungal shampoo containing ketoconazole or selenium sulfide",
          "Gentle scalp massage to remove flakes",
          "Avoid harsh chemicals and excessive heat",
          "Consider dermatologist consultation if persistent"
        ],
        color: dandruffCount >= 3 ? "text-scoring-poor" : "text-scoring-average"
      });
    }
    
    // Androgenetic Alopecia
    if (miniaturizationCount >= 2 || alopeciaPatterns >= 2) {
      conditions.push({
        condition: "Androgenetic Alopecia (Pattern Hair Loss)",
        likelihood: (miniaturizationCount + alopeciaPatterns) >= 4 ? "High" : "Moderate",
        severity: (miniaturizationCount + alopeciaPatterns) >= 4 ? "Progressive" : "Early Stage",
        description: "Classic pattern baldness with follicular miniaturization. Early detection allows for more effective treatment options including topical and oral therapies.",
        recommendations: [
          "Minoxidil topical application",
          "Consider finasteride (consult physician)",
          "Regular monitoring of progression",
          "Nutritional assessment and supplementation",
          "Low-level laser therapy consideration"
        ],
        color: (miniaturizationCount + alopeciaPatterns) >= 4 ? "text-scoring-critical" : "text-scoring-poor"
      });
    }
    
    // Inflammatory Conditions
    if (inflammationCount >= 2) {
      conditions.push({
        condition: "Inflammatory Scalp Condition",
        likelihood: "Moderate to High",
        severity: inflammationCount >= 3 ? "Widespread" : "Localized",
        description: "Signs of scalp inflammation detected across multiple regions. May indicate underlying autoimmune or infectious processes requiring medical evaluation.",
        recommendations: [
          "Immediate dermatologist consultation",
          "Anti-inflammatory treatments",
          "Gentle cleansing routine",
          "Avoid irritating products",
          "Consider systemic evaluation"
        ],
        color: "text-scoring-critical"
      });
    }
    
    return conditions;
  };
  
  const commonConditions = getCommonConditionsAssessment();
  
  // Overall prognosis
  const getPrognosisAssessment = () => {
    if (overallHealthScore >= 85) {
      return {
        prognosis: "Excellent",
        description: "Healthy scalp and hair follicles with minimal concerns. Continue current maintenance routine.",
        color: "text-scoring-excellent"
      };
    } else if (overallHealthScore >= 70) {
      return {
        prognosis: "Good",
        description: "Generally healthy with minor concerns that can be addressed with proper care and monitoring.",
        color: "text-scoring-good"
      };
    } else if (overallHealthScore >= 50) {
      return {
        prognosis: "Fair",
        description: "Several areas of concern requiring targeted treatment and regular monitoring. Early intervention recommended.",
        color: "text-scoring-average"
      };
    } else if (overallHealthScore >= 30) {
      return {
        prognosis: "Guarded",
        description: "Multiple significant concerns requiring comprehensive treatment plan and professional medical evaluation.",
        color: "text-scoring-poor"
      };
    } else {
      return {
        prognosis: "Serious",
        description: "Significant hair and scalp health concerns requiring immediate medical attention and comprehensive treatment.",
        color: "text-scoring-critical"
      };
    }
  };
  
  const prognosisAssessment = getPrognosisAssessment();

  return (
    <div className="space-y-6">
      {/* Executive Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Stethoscope className="h-5 w-5 text-category-hair" />
              Clinical Summary & Diagnosis
            </div>
            <Badge className={`text-lg px-4 py-2 ${
              diagnosticConfidence >= 90 ? 'bg-scoring-excellent text-white' :
              diagnosticConfidence >= 80 ? 'bg-scoring-good text-white' :
              diagnosticConfidence >= 70 ? 'bg-scoring-average text-white' :
              'bg-scoring-poor text-white'
            }`}>
              {diagnosticConfidence}% Confidence
            </Badge>
          </CardTitle>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {/* Overall Health Score */}
          <div className="text-center py-6 bg-muted/30 rounded-lg">
            <div className={`text-4xl font-bold mb-2 ${getScoringTextColor(overallHealthScore)}`}>
              {overallHealthScore}
            </div>
            <p className="text-lg font-medium text-muted-foreground">Overall Hair Health Score</p>
            <Progress value={overallHealthScore} className="h-4 mt-4 max-w-md mx-auto" />
            <Badge className={`mt-3 text-base px-6 py-2 ${
              overallHealthScore >= 85 ? 'bg-scoring-excellent text-white' :
              overallHealthScore >= 70 ? 'bg-scoring-good text-white' :
              overallHealthScore >= 50 ? 'bg-scoring-average text-white' :
              overallHealthScore >= 30 ? 'bg-scoring-poor text-white' :
              'bg-scoring-critical text-white'
            }`}>
              {getScoringLabel(overallHealthScore)}
            </Badge>
          </div>

          {/* Prognosis */}
          <div className="space-y-3">
            <h4 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Clinical Prognosis
            </h4>
            <div className="bg-muted/50 p-4 rounded-lg border-l-4 border-category-hair">
              <div className="flex items-center gap-2 mb-2">
                <span className="font-semibold">Overall Prognosis:</span>
                <Badge className={`${prognosisAssessment.color} border-current`} variant="outline">
                  {prognosisAssessment.prognosis}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {prognosisAssessment.description}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Primary Diagnosis */}
      {primaryDiagnosis.condition && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5 text-category-hair" />
              Primary Clinical Diagnosis
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="bg-muted/50 p-6 rounded-lg space-y-4">
              <div>
                <h4 className="text-lg font-semibold text-foreground mb-2">
                  {primaryDiagnosis.condition}
                </h4>
                {primaryDiagnosis.severity && (
                  <Badge variant="outline" className="mb-3">
                    Severity: {primaryDiagnosis.severity}
                  </Badge>
                )}
                {primaryDiagnosis.stage && (
                  <Badge variant="outline" className="mb-3 ml-2">
                    Stage: {primaryDiagnosis.stage}
                  </Badge>
                )}
                {primaryDiagnosis.description && (
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {primaryDiagnosis.description}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Common Conditions Assessment */}
      {commonConditions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5 text-category-hair" />
              Common Hair Conditions Assessment
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {commonConditions.map((condition, index) => (
                <div key={index} className="border rounded-lg p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className={`text-lg font-semibold ${condition.color}`}>
                      {condition.condition}
                    </h4>
                    <div className="flex gap-2">
                      <Badge variant="outline" className={condition.color}>
                        {condition.likelihood} Likelihood
                      </Badge>
                      <Badge variant="outline">
                        {condition.severity}
                      </Badge>
                    </div>
                  </div>
                  
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {condition.description}
                  </p>
                  
                  <div className="space-y-2">
                    <h5 className="font-medium text-foreground">Clinical Recommendations:</h5>
                    <div className="space-y-2">
                      {condition.recommendations.map((rec, recIndex) => (
                        <div key={recIndex} className="flex items-start gap-2 text-sm">
                          <CheckCircle className="h-4 w-4 mt-0.5 text-scoring-good flex-shrink-0" />
                          <span>{rec}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Clinical Rationale */}
      {clinicalRationale && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-category-hair" />
              Clinical Rationale & Diagnostic Reasoning
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="bg-muted/50 p-6 rounded-lg">
              <SafeMarkdown 
                content={clinicalRationale}
                className="text-sm leading-relaxed prose prose-sm max-w-none"
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Differential Diagnoses */}
      {differentialDiagnoses.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-scoring-average" />
              Differential Diagnoses
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {differentialDiagnoses.map((dx: any, index: number) => {
                const name = typeof dx === 'string' ? dx : dx.name || dx.condition || 'Unknown diagnosis';
                const confidence = typeof dx === 'object' ? (dx.confidence_percent ?? dx.likelihood ?? null) : null;
                const rationale = typeof dx === 'object' ? (dx.rationale ?? dx.description ?? '') : '';
                return (
                  <div key={index} className="bg-muted/30 p-4 rounded-lg border-l-4 border-scoring-average">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-medium text-foreground">{name}</h4>
                      {confidence !== null && (
                        <Badge variant="outline">{confidence}%</Badge>
                      )}
                    </div>
                    {rationale && (
                      <p className="text-sm text-muted-foreground">{rationale}</p>
                    )}
                  </div>
                );
               })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Next Steps & Follow-up */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-category-hair" />
            Recommended Next Steps
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="grid gap-4">
              {overallHealthScore < 70 && (
                <div className="flex items-start gap-3 p-4 bg-scoring-critical/10 rounded-lg border-l-4 border-scoring-critical">
                  <AlertTriangle className="h-5 w-5 mt-0.5 text-scoring-critical flex-shrink-0" />
                  <div>
                    <h5 className="font-medium text-scoring-critical mb-1">Immediate Medical Consultation</h5>
                    <p className="text-sm text-muted-foreground">
                      Given the significant findings, consultation with a dermatologist or trichologist is recommended within 2-4 weeks.
                    </p>
                  </div>
                </div>
              )}
              
              <div className="flex items-start gap-3 p-4 bg-scoring-good/10 rounded-lg border-l-4 border-scoring-good">
                <CheckCircle className="h-5 w-5 mt-0.5 text-scoring-good flex-shrink-0" />
                <div>
                  <h5 className="font-medium text-scoring-good mb-1">Regular Monitoring</h5>
                  <p className="text-sm text-muted-foreground">
                    Follow-up analysis recommended in 3-6 months to track progress and treatment response.
                  </p>
                </div>
              </div>
              
              <div className="flex items-start gap-3 p-4 bg-category-hair/10 rounded-lg border-l-4 border-category-hair">
                <Info className="h-5 w-5 mt-0.5 text-category-hair flex-shrink-0" />
                <div>
                  <h5 className="font-medium text-category-hair mb-1">Patient Education</h5>
                  <p className="text-sm text-muted-foreground">
                    Comprehensive hair care education and lifestyle modifications to support optimal scalp health.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};