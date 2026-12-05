import React, { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HairGrowthCycleChart } from "@/components/reports/charts/HairGrowthCycleChart";
import { ScalpHealthRadarChart } from "@/components/reports/charts/ScalpHealthRadarChart";
import { DatabaseComprehensiveHairAnalysis } from "@/types/database-hair-analysis";
import { ScalpHealthMetric } from "@/types/hair-analysis";
import { getNormalizedRegionArray } from "@/utils/hair-analysis-normalizer";
import { PieChart, Activity } from "lucide-react";

interface HairChartsSectionProps {
  analysis: DatabaseComprehensiveHairAnalysis;
}

export const HairChartsSection: React.FC<HairChartsSectionProps> = ({ analysis }) => {
  // Extract growth cycle data from analysis
  const growthCycleData = useMemo(() => {
    const macro = analysis.macro_analysis as any;
    if (macro?.growth_cycle) {
      return {
        anagen: macro.growth_cycle.anagen_percentage || 75,
        catagen: macro.growth_cycle.catagen_percentage || 5,
        telogen: macro.growth_cycle.telogen_percentage || 20,
      };
    }
    
    const overall = analysis.overall_analysis as any;
    if (overall?.growth_cycle_distribution) {
      return {
        anagen: overall.growth_cycle_distribution.anagen || 75,
        catagen: overall.growth_cycle_distribution.catagen || 5,
        telogen: overall.growth_cycle_distribution.telogen || 20,
      };
    }

    // Fallback based on health score
    const healthScore = analysis.overall_health_score || 70;
    const anagenBase = Math.min(90, Math.max(50, healthScore));
    const telogenMax = 100 - anagenBase;
    
    return {
      anagen: anagenBase,
      catagen: Math.min(10, telogenMax * 0.2),
      telogen: telogenMax * 0.8,
    };
  }, [analysis]);

  // Extract scalp health metrics for radar chart using normalized data
  const scalpHealthData = useMemo((): ScalpHealthMetric[] => {
    const regions = getNormalizedRegionArray(analysis);
    const count = regions.length || 1;

    const avgHealthScore = regions.reduce((sum, r) => sum + r.region_health_score, 0) / count;
    const avgDensity = regions.reduce((sum, r) => sum + (Number(r.hair_density?.density_score) || 0), 0) / count;
    const avgScalpHealth = regions.reduce((sum, r) => sum + (Number(r.scalp_health?.hydration_score) || 0), 0) / count;
    const avgFollicularHealth = regions.reduce((sum, r) => {
      const fu = r.follicular_health.visible_follicles_per_cm2;
      return sum + Math.min(100, Math.max(0, ((fu - 20) / 60) * 100));
    }, 0) / count;
    const avgThickness = regions.reduce((sum, r) => {
      return sum + Math.min(100, Math.max(0, r.hair_thickness.average_thickness_microns));
    }, 0) / count;

    return [
      { metric: 'Overall', value: Math.round(avgHealthScore), fullMark: 100 },
      { metric: 'Density', value: Math.round(avgDensity), fullMark: 100 },
      { metric: 'Scalp', value: Math.round(avgScalpHealth), fullMark: 100 },
      { metric: 'Follicle', value: Math.round(avgFollicularHealth), fullMark: 100 },
      { metric: 'Thickness', value: Math.round(avgThickness), fullMark: 100 },
    ];
  }, [analysis]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Hair Growth Cycle Pie Chart */}
      <Card className="border shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <PieChart className="h-5 w-5 text-primary" />
            Hair Growth Cycle
          </CardTitle>
        </CardHeader>
        <CardContent>
          <HairGrowthCycleChart 
            anagen={growthCycleData.anagen}
            catagen={growthCycleData.catagen}
            telogen={growthCycleData.telogen}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 mt-4">
            <div className="text-center p-2 bg-emerald-50 rounded-lg">
              <div className="text-lg font-bold text-emerald-600">{Math.round(growthCycleData.anagen)}%</div>
              <div className="text-xs text-muted-foreground">Anagen (Growth)</div>
            </div>
            <div className="text-center p-2 bg-amber-50 rounded-lg">
              <div className="text-lg font-bold text-amber-600">{Math.round(growthCycleData.catagen)}%</div>
              <div className="text-xs text-muted-foreground">Catagen (Transition)</div>
            </div>
            <div className="text-center p-2 bg-rose-50 rounded-lg">
              <div className="text-lg font-bold text-rose-600">{Math.round(growthCycleData.telogen)}%</div>
              <div className="text-xs text-muted-foreground">Telogen (Resting)</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Scalp Health Radar Chart */}
      <Card className="border shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            Health Metrics Radar
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ScalpHealthRadarChart data={scalpHealthData} />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-1 mt-4">
            {scalpHealthData.map((item) => (
              <div key={item.metric} className="text-center p-1">
                <div className={`text-sm font-bold ${
                  item.value >= 80 ? 'text-scoring-excellent' :
                  item.value >= 60 ? 'text-scoring-good' :
                  item.value >= 40 ? 'text-scoring-average' :
                  'text-scoring-poor'
                }`}>
                  {item.value}
                </div>
                <div className="text-[10px] text-muted-foreground">{item.metric}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
