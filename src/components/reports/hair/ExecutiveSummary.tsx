import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { FileText } from "lucide-react";
import { DatabaseComprehensiveHairAnalysis } from "@/types/database-hair-analysis";

interface ExecutiveSummaryProps {
  analysis: DatabaseComprehensiveHairAnalysis;
  patientName: string;
}

export const ExecutiveSummary: React.FC<ExecutiveSummaryProps> = ({ 
  analysis, 
  patientName 
}) => {
  // Find most affected region
  const findMostAffectedRegion = () => {
    const regions = [
      { name: 'Frontal', score: analysis.frontal_analysis?.region_health_score || 100 },
      { name: 'Crown', score: analysis.crown_analysis?.region_health_score || 100 },
      { name: 'Left Side', score: analysis.left_side_analysis?.region_health_score || 100 },
      { name: 'Right Side', score: analysis.right_side_analysis?.region_health_score || 100 },
      { name: 'Back', score: analysis.back_analysis?.region_health_score || 100 },
    ];
    
    const mostAffected = regions.reduce((min, region) => 
      region.score < min.score ? region : min
    );
    
    return { name: mostAffected.name, score: mostAffected.score };
  };

  const overallScore = analysis.overall_health_score || 75;
  const diagnosisObj = analysis.overall_analysis?.primary_diagnosis;
  const primaryDiagnosis = typeof diagnosisObj === 'string' 
    ? diagnosisObj 
    : diagnosisObj?.name || "hair health assessment";
  const mostAffected = findMostAffectedRegion();

  return (
    <Card className="bg-gradient-to-r from-primary/5 to-secondary/5 border-primary/20">
      <CardContent className="p-6">
        <div className="flex items-start gap-3">
          <FileText className="h-6 w-6 text-primary mt-0.5 flex-shrink-0" />
          <div>
            <h3 className="text-lg font-semibold mb-2 text-foreground">Executive Summary</h3>
            <p className="text-base leading-relaxed text-foreground">
              {patientName} presents with {primaryDiagnosis.toLowerCase()}, with an overall hair health score of <span className="font-semibold">{overallScore}/100</span>. 
              The {mostAffected.name.toLowerCase()} region shows the most significant changes (score: {mostAffected.score}/100). 
              {overallScore < 70 && " Immediate intervention recommended to address progressive hair health concerns."}
              {overallScore >= 70 && overallScore < 85 && " Preventive care measures advised to maintain current hair health status."}
              {overallScore >= 85 && " Excellent hair health maintained. Continue current care regimen."}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
