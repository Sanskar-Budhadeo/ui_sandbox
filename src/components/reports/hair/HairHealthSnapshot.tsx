import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, Target, AlertTriangle, Activity } from "lucide-react";
import { getScoringTextColor, getScoringBgColor } from "@/components/ui/scoring-colors";

interface HairHealthSnapshotProps {
  analysis: any;
}

export const HairHealthSnapshot: React.FC<HairHealthSnapshotProps> = ({ analysis }) => {
  const overallAnalysis = analysis?.overall_analysis || {};
  const healthScore = analysis?.overall_health_score || 0;
  const primaryDiagnosisRaw = overallAnalysis?.primary_diagnosis;
  const primaryConcern =
    typeof primaryDiagnosisRaw === 'string'
      ? primaryDiagnosisRaw
      : (primaryDiagnosisRaw?.name || primaryDiagnosisRaw?.diagnosis || "Assessment in progress");

  // Find most affected region
  const regions = ['frontal', 'crown', 'left_side', 'right_side', 'back'];
  let mostAffectedRegion = { name: "None", score: 100 };
  
  regions.forEach(region => {
    const regionData = analysis[`${region}_analysis`];
    const score = regionData?.region_health_score || 
                  regionData?.health_score || 
                  regionData?.overall_health_score || 
                  100;
    if (score < mostAffectedRegion.score) {
      mostAffectedRegion = {
        name: region.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()),
        score
      };
    }
  });

  // Determine treatment priority
  const getTreatmentPriority = (score: number) => {
    if (score < 50) return { level: "High", color: "text-scoring-poor" };
    if (score < 70) return { level: "Moderate", color: "text-scoring-average" };
    return { level: "Low", color: "text-scoring-good" };
  };

  const treatmentPriority = getTreatmentPriority(healthScore);

  const snapshotCards = [
    {
      icon: Activity,
      label: "Overall Score",
      value: `${healthScore}/100`,
      color: getScoringTextColor(healthScore),
      bgColor: getScoringBgColor(healthScore)
    },
    {
      icon: Target,
      label: "Primary Concern",
      value: primaryConcern,
      color: "text-foreground",
      bgColor: "bg-muted"
    },
    {
      icon: AlertTriangle,
      label: "Most Affected",
      value: mostAffectedRegion.name,
      color: getScoringTextColor(mostAffectedRegion.score),
      bgColor: getScoringBgColor(mostAffectedRegion.score)
    },
    {
      icon: TrendingUp,
      label: "Treatment Priority",
      value: treatmentPriority.level,
      color: treatmentPriority.color,
      bgColor: treatmentPriority.level === "High" ? "bg-scoring-poor" : treatmentPriority.level === "Moderate" ? "bg-scoring-average" : "bg-scoring-good"
    }
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {snapshotCards.map((card, index) => (
        <Card key={index} className="border border-border">
          <CardContent className="p-3">
            <div className="flex items-center gap-2 mb-2">
              <div className={`p-1.5 rounded ${card.bgColor}/10`}>
                <card.icon className={`w-4 h-4 ${card.color}`} />
              </div>
              <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                {card.label}
              </p>
            </div>
            <p className={`text-base font-bold ${card.color} line-clamp-1`}>
              {card.value}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};
