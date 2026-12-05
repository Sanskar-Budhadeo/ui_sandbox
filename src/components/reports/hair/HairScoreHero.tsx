import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GaugeScore } from "@/components/reports/GaugeScore";
import { Activity, Droplets, Layers, TrendingDown } from "lucide-react";
import { DatabaseComprehensiveHairAnalysis } from "@/types/database-hair-analysis";
import { getNormalizedRegionArray } from "@/utils/hair-analysis-normalizer";
import { averageReportScore } from '@/lib/reportScores';

interface HairScoreHeroProps {
  analysis: DatabaseComprehensiveHairAnalysis;
}

export const HairScoreHero: React.FC<HairScoreHeroProps> = ({ analysis }) => {
  const overallScore = analysis.overall_health_score || 75;
  const regions = getNormalizedRegionArray(analysis);

  // Extract differential diagnoses
  const differentialDiagnoses = (analysis.overall_analysis as any)?.differential_diagnoses || [];

  // Scalp health from normalized regions
  const scalpHealth = regions.length > 0
    ? averageReportScore(regions.map(r => r.scalp_health?.hydration_score))
    : 70;

  // Follicular density score from normalized regions
  const follicularDensity = regions.length > 0
    ? averageReportScore(regions.map(r => r.hair_density?.density_score))
    : 70;

  // Progression risk from overall analysis
  const getProgressionRisk = () => {
    const overall = analysis.overall_analysis as any;
    const riskLevel = overall?.risk_assessment?.progression_risk || 'moderate';
    
    // Also check norwood from regions
    const frontal = analysis.frontal_analysis as any;
    const nwStage = frontal?.norwood_hamilton_assessment?.stage;
    if (nwStage) {
      const stageNum = parseFloat(nwStage.replace(/[^0-9.]/g, ''));
      if (!isNaN(stageNum)) {
        if (stageNum <= 2) return 85;
        if (stageNum <= 3) return 60;
        if (stageNum <= 4) return 40;
        return 25;
      }
    }

    if (riskLevel === 'low') return 85;
    if (riskLevel === 'moderate') return 55;
    if (riskLevel === 'high') return 30;
    return 55;
  };

  const progressionRisk = getProgressionRisk();

  // Extract diagnosis
  const diagnosisObj = analysis.overall_analysis?.primary_diagnosis;
  const primaryDiagnosis = typeof diagnosisObj === 'string' 
    ? diagnosisObj 
    : diagnosisObj?.name || "Hair Analysis Complete";
  
  const severityLevel = typeof diagnosisObj === 'object' 
    ? diagnosisObj?.severity_level || 'moderate'
    : 'moderate';

  const getSeverityColor = (severity: string) => {
    switch (severity.toLowerCase()) {
      case 'mild': return 'bg-scoring-good text-white';
      case 'moderate': return 'bg-scoring-average text-white';
      case 'severe': return 'bg-scoring-poor text-white';
      default: return 'bg-muted text-foreground';
    }
  };

  return (
    <Card className="border-0 shadow-lg bg-gradient-to-br from-background to-muted/30">
      <CardContent className="p-6">
        {/* Score Gauges Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="flex flex-col items-center">
            <GaugeScore 
              score={overallScore} 
              label="Overall Health" 
              size="md"
              icon={<Activity className="h-4 w-4" />}
              category="hair"
            />
          </div>
          <div className="flex flex-col items-center">
            <GaugeScore 
              score={scalpHealth} 
              label="Scalp Health" 
              size="md"
              icon={<Droplets className="h-4 w-4" />}
              category="skin"
            />
          </div>
          <div className="flex flex-col items-center">
            <GaugeScore 
              score={follicularDensity} 
              label="Follicle Density" 
              size="md"
              icon={<Layers className="h-4 w-4" />}
              category="hair"
            />
          </div>
          <div className="flex flex-col items-center">
            <GaugeScore 
              score={progressionRisk} 
              label="Stability Score" 
              size="md"
              icon={<TrendingDown className="h-4 w-4" />}
              category="hair"
            />
          </div>
        </div>

        {/* Diagnosis Badge */}
        <div className="flex flex-col items-center gap-3 pt-4 border-t border-border">
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-muted-foreground">Primary Diagnosis:</span>
            <span className="font-semibold text-foreground">{primaryDiagnosis}</span>
            <Badge className={getSeverityColor(severityLevel)}>
              {severityLevel.charAt(0).toUpperCase() + severityLevel.slice(1)}
            </Badge>
          </div>
          
          {/* Differential Diagnoses Chips */}
          {differentialDiagnoses.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="text-xs text-muted-foreground">Differentials:</span>
              {differentialDiagnoses.slice(0, 3).map((diff: any, index: number) => (
                <Badge 
                  key={index} 
                  variant="outline" 
                  className="text-xs bg-muted/50"
                >
                  {diff.name} ({diff.confidence_percent}%)
                </Badge>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
