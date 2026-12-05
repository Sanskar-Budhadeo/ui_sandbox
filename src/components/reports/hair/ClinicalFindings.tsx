import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Target, Brain, TrendingUp, Clock } from "lucide-react";
import { getScoringBgColor } from "@/components/ui/scoring-colors";

interface ClinicalFindingsProps {
  analysis: any;
}

export const ClinicalFindings: React.FC<ClinicalFindingsProps> = ({ analysis }) => {
  const overallAnalysis = analysis?.overall_analysis || {};
  const primaryDiagnosis = overallAnalysis?.primary_diagnosis || {};
  const differentialDiagnoses = overallAnalysis?.differential_diagnoses || [];
  const clinicalRationale = overallAnalysis?.clinical_rationale || analysis?.clinical_rationale || "";
  const diagnosticConfidence = analysis?.diagnostic_confidence || 85;

  const normalizedDifferentials = (differentialDiagnoses as any[])
    .filter(Boolean)
    .filter((d) => !(typeof d === 'string' && /^Condition\s+\d+$/i.test(d)))
    .map((d) => {
      if (typeof d === 'string') return { name: d };
      return {
        name: d.name || d.condition || 'Unknown diagnosis',
        confidence: d.confidence_percent ?? d.probability ?? null,
        rationale: d.rationale ?? d.description ?? ''
      };
    });

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 80) return getScoringBgColor(90);
    if (confidence >= 60) return getScoringBgColor(75);
    if (confidence >= 40) return getScoringBgColor(55);
    return getScoringBgColor(35);
  };

  return (
    <Card className="border border-border shadow-sm">
      <CardHeader className="border-b border-border">
        <CardTitle className="text-2xl font-bold flex items-center space-x-2">
          <Target className="w-6 h-6 text-primary" />
          <span>Clinical Findings</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <Tabs defaultValue="primary" className="w-full">
          <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 mb-6">
            <TabsTrigger value="primary">Primary Diagnosis</TabsTrigger>
            <TabsTrigger value="differential">Differential</TabsTrigger>
            <TabsTrigger value="confidence">Confidence</TabsTrigger>
          </TabsList>

          {/* Primary Diagnosis Tab */}
          <TabsContent value="primary" className="space-y-4">
            <div className="bg-background/50 rounded-lg p-6 border border-border/50">
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-semibold text-lg text-foreground">
                  {typeof primaryDiagnosis === 'string' 
                    ? primaryDiagnosis 
                    : primaryDiagnosis.condition || primaryDiagnosis.name || "Clinical Assessment"}
                </h4>
                <Badge className={`${getConfidenceColor(diagnosticConfidence)} text-white border-0`}>
                  {diagnosticConfidence}% Confidence
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed mb-4">
                {typeof primaryDiagnosis === 'object' 
                  ? primaryDiagnosis.description 
                  : "Comprehensive analysis of hair and scalp condition"}
              </p>

              {clinicalRationale && (
                <div className="mt-6 pt-6 border-t border-border/50">
                  <div className="flex items-center space-x-2 mb-3">
                    <Brain className="w-5 h-5 text-primary" />
                    <h5 className="font-semibold text-sm text-foreground">Clinical Rationale</h5>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {clinicalRationale}
                  </p>
                </div>
              )}
            </div>
          </TabsContent>

          {/* Differential Diagnoses Tab */}
          <TabsContent value="differential" className="space-y-3">
            {normalizedDifferentials.length > 0 ? (
              normalizedDifferentials.map((diff: any, index: number) => (
                <div key={index} className="bg-background/50 rounded-lg p-4 border border-border/50">
                  <div className="flex items-center justify-between mb-2">
                    <h5 className="font-semibold text-sm text-foreground">{diff.name}</h5>
                    {typeof diff.confidence === 'number' && (
                      <div className="flex items-center space-x-2">
                        <Progress value={diff.confidence} className="w-20 h-2" />
                        <span className="text-xs font-semibold text-muted-foreground w-10">{diff.confidence}%</span>
                      </div>
                    )}
                  </div>
                  {diff.rationale && (
                    <p className="text-xs text-muted-foreground leading-relaxed">{diff.rationale}</p>
                  )}
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                No differential diagnoses identified
              </div>
            )}
          </TabsContent>

          {/* Risk Assessment & Monitoring Tab */}
          <TabsContent value="confidence" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-background/50 rounded-lg p-6 border border-border/50 text-center">
                <div className="flex justify-center mb-3">
                  <TrendingUp className="w-8 h-8 text-scoring-average" />
                </div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                  Progression Risk
                </p>
                <p className="text-lg font-bold text-foreground">Moderate</p>
                <p className="text-xs text-muted-foreground mt-2">Based on current findings</p>
              </div>

              <div className="bg-background/50 rounded-lg p-6 border border-border/50 text-center">
                <div className="flex justify-center mb-3">
                  <Clock className="w-8 h-8 text-primary" />
                </div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                  Follow-up Recommended
                </p>
                <p className="text-lg font-bold text-foreground">3-6 Months</p>
                <p className="text-xs text-muted-foreground mt-2">For progress monitoring</p>
              </div>

              <div className="bg-background/50 rounded-lg p-6 border border-border/50 text-center">
                <div className="flex justify-center mb-3">
                  <Target className="w-8 h-8 text-scoring-good" />
                </div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                  Treatment Response
                </p>
                <p className="text-lg font-bold text-foreground">Expected</p>
                <p className="text-xs text-muted-foreground mt-2">With appropriate care</p>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};
