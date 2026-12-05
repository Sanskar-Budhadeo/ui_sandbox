
import { CosmeticAnalysis } from "./types";
import { RadarAnalysisChart } from "./charts/RadarAnalysisChart";
import { AnalyticsCard } from "./analytics/AnalyticsCard";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export const CosmeticAnalysisChart = ({ analysis }: { analysis: CosmeticAnalysis }) => {
  // Calculate skin compatibility score based on how many skin types are compatible
  const skinCompatibilityScore = analysis.skin_type_compatibility ? 
    Object.values(analysis.skin_type_compatibility).filter(Boolean).length * 25 : 0;

  // Convert comedogenic rating (0-5) to percentage for pore blocking risk (0-100)
  const poreBlockingRisk = ((analysis.comedogenic_rating || 0) / 5) * 100;
  
  // Invert skin safety index to get irritation risk (higher index = lower risk)
  const irritationRisk = 100 - (analysis.skin_safety_index || 0);
  
  // Convert shelf life stability (months) to percentage score, max at 24 months
  const stabilityScore = (analysis.shelf_life_stability || 0) > 24 ? 100 : 
    ((analysis.shelf_life_stability || 0) / 24) * 100;

  const chartData = [
    {
      metric: "Skin\nCompatibility",
      value: skinCompatibilityScore,
      fullMark: 100,
    },
    {
      metric: "Pore Clogging\nRisk",
      value: poreBlockingRisk,
      fullMark: 100,
    },
    {
      metric: "Irritation\nRisk",
      value: irritationRisk,
      fullMark: 100,
    },
    {
      metric: "Product\nStability",
      value: stabilityScore,
      fullMark: 100,
    },
  ];

  const getComedogenicDescription = (rating: number) => {
    if (rating <= 1) return 'Very unlikely to clog pores - Safe for all skin types';
    if (rating <= 2) return 'Low chance of clogging pores - Generally safe for most skin types';
    if (rating <= 3) return 'May clog pores - Use with caution if you have oily or acne-prone skin';
    if (rating <= 4) return 'High chance of clogging pores - Not recommended for oily or acne-prone skin';
    return 'Very high risk of clogging pores - May cause breakouts';
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Safety Analysis</CardTitle>
          <CardDescription>
            A comprehensive overview of this product's safety and compatibility with your skin
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RadarAnalysisChart chartData={chartData} />
        </CardContent>
      </Card>
      <AnalyticsCard 
        skinCompatibilityScore={skinCompatibilityScore}
        comedogenicRating={analysis.comedogenic_rating || 0}
        getComedogenicDescription={getComedogenicDescription}
        irritationRisk={irritationRisk}
        stabilityScore={stabilityScore}
      />
    </div>
  );
};
