import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Stethoscope, 
  FileText, 
  Brain, 
  TrendingUp,
  AlertTriangle,
  Activity,
  Target
} from "lucide-react";

interface ClinicalAssessmentTabProps {
  analysis: any; // Using any for now since comprehensive hair analysis type is complex
}

export const ClinicalAssessmentTab: React.FC<ClinicalAssessmentTabProps> = ({ 
  analysis 
}) => {
  const overallAnalysis = analysis.overall_analysis || {};
  const clinicalRationale = analysis.clinical_rationale || "No clinical rationale available";
  const diagnosticConfidence = analysis.diagnostic_confidence || 85;
  
  // Extract regional clinical descriptions
  const regionalDescriptions = {
    frontal: analysis.detailed_clinical_descriptions?.frontal || analysis.frontal_analysis?.clinical_description,
    crown: analysis.detailed_clinical_descriptions?.crown || analysis.crown_analysis?.clinical_description,
    left_side: analysis.detailed_clinical_descriptions?.left_side || analysis.left_side_analysis?.clinical_description,
    right_side: analysis.detailed_clinical_descriptions?.right_side || analysis.right_side_analysis?.clinical_description,
    back: analysis.detailed_clinical_descriptions?.back || analysis.back_analysis?.clinical_description,
    macro: analysis.detailed_clinical_descriptions?.macro || analysis.macro_analysis?.clinical_description,
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 90) return "text-scoring-excellent";
    if (confidence >= 80) return "text-scoring-good";
    if (confidence >= 70) return "text-scoring-average";
    if (confidence >= 60) return "text-scoring-poor";
    return "text-scoring-critical";
  };

  const getConfidenceBadge = (confidence: number) => {
    if (confidence >= 90) return "bg-scoring-excellent text-white";
    if (confidence >= 80) return "bg-scoring-good text-white";
    if (confidence >= 70) return "bg-scoring-average text-white";
    if (confidence >= 60) return "bg-scoring-poor text-white";
    return "bg-scoring-critical text-white";
  };

  return (
    <div className="space-y-6">
      {/* Overall Clinical Assessment */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Stethoscope className="h-5 w-5 text-category-medicine" />
            Overall Clinical Assessment
            <Badge className={`ml-auto ${getConfidenceBadge(diagnosticConfidence)}`}>
              {diagnosticConfidence}% Confidence
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Primary Diagnosis */}
          {overallAnalysis.primary_diagnosis && (
            <div className="space-y-2">
              <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Target className="h-4 w-4" />
                Primary Diagnosis
              </h4>
              <div className="bg-muted/50 p-4 rounded-lg">
                <p className="text-sm leading-relaxed">
                  <span className="font-medium">Condition:</span> {overallAnalysis.primary_diagnosis.condition || "Not specified"}
                </p>
                {overallAnalysis.primary_diagnosis.severity && (
                  <p className="text-sm leading-relaxed mt-2">
                    <span className="font-medium">Severity:</span> {overallAnalysis.primary_diagnosis.severity}
                  </p>
                )}
                {overallAnalysis.primary_diagnosis.stage && (
                  <p className="text-sm leading-relaxed mt-2">
                    <span className="font-medium">Stage:</span> {overallAnalysis.primary_diagnosis.stage}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Clinical Rationale */}
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Brain className="h-4 w-4" />
              Clinical Rationale
            </h4>
            <div className="bg-muted/50 p-4 rounded-lg">
              <p className="text-sm leading-relaxed">{clinicalRationale}</p>
            </div>
          </div>

          {/* Differential Diagnoses */}
          {(() => {
            const diffs = (overallAnalysis.differential_diagnoses || [])
              .filter(Boolean)
              .filter((d: any) => !(typeof d === 'string' && /^Condition\s+\d+$/i.test(d)) && !(/^Condition\s+\d+$/i.test(d?.name || d?.condition || '')));
            return diffs.length > 0 ? (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" />
                  Differential Diagnoses
                </h4>
                <div className="space-y-2">
                  {diffs.map((dx: any, index: number) => {
                    const name = typeof dx === 'string' ? dx : dx.name || dx.condition || 'Unknown diagnosis';
                    const confidence = typeof dx === 'object' ? (dx.confidence_percent ?? dx.likelihood ?? null) : null;
                    const rationale = typeof dx === 'object' ? (dx.rationale ?? dx.description ?? '') : '';
                    return (
                      <div key={index} className="bg-muted/30 p-3 rounded-lg border-l-4 border-amber-400">
                        <p className="text-sm font-medium flex items-center justify-between">
                          <span>{name}</span>
                          {confidence !== null && <span className="text-xs text-muted-foreground">{confidence}%</span>}
                        </p>
                        {rationale && <p className="text-xs text-muted-foreground mt-1">{rationale}</p>}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null;
          })()}

        </CardContent>
      </Card>

      {/* Regional Clinical Descriptions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-category-medicine" />
            Regional Clinical Analysis
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="frontal" className="w-full">
            <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
              <TabsTrigger value="frontal">Frontal</TabsTrigger>
              <TabsTrigger value="crown">Crown</TabsTrigger>
              <TabsTrigger value="left_side">Left Side</TabsTrigger>
              <TabsTrigger value="right_side">Right Side</TabsTrigger>
              <TabsTrigger value="back">Back</TabsTrigger>
              <TabsTrigger value="macro">Macro</TabsTrigger>
            </TabsList>
            
            {Object.entries(regionalDescriptions).map(([region, description]) => (
              <TabsContent key={region} value={region} className="mt-4">
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-category-medicine" />
                    <h4 className="font-semibold capitalize">{region.replace('_', ' ')} Region Analysis</h4>
                  </div>
                  
                  {description ? (
                    <div className="bg-muted/50 p-4 rounded-lg">
                      <p className="text-sm leading-relaxed whitespace-pre-line">
                        {description}
                      </p>
                    </div>
                  ) : (
                    <div className="bg-muted/30 p-4 rounded-lg text-center">
                      <p className="text-sm text-muted-foreground">
                        No detailed clinical description available for this region.
                      </p>
                    </div>
                  )}
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>

      {/* Analysis Quality Metrics */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-category-medicine" />
            Analysis Quality Metrics
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="text-center p-4 bg-muted/30 rounded-lg">
              <div className={`text-2xl font-bold ${getConfidenceColor(diagnosticConfidence)}`}>
                {diagnosticConfidence}%
              </div>
              <p className="text-sm text-muted-foreground">Diagnostic Confidence</p>
            </div>
            
            <div className="text-center p-4 bg-muted/30 rounded-lg">
              <div className="text-2xl font-bold text-category-medicine">
                {Object.values(regionalDescriptions).filter(desc => desc && desc.length > 100).length}
              </div>
              <p className="text-sm text-muted-foreground">Detailed Regions</p>
            </div>
            
            <div className="text-center p-4 bg-muted/30 rounded-lg">
              <div className="text-2xl font-bold text-category-medicine">
                {analysis.overall_health_score || 'N/A'}
              </div>
              <p className="text-sm text-muted-foreground">Overall Health Score</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};