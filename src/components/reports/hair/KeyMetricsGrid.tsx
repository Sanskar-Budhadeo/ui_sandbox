import React, { useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { DatabaseComprehensiveHairAnalysis } from "@/types/database-hair-analysis";
import { getNormalizedRegionArray, getTerminalVellusRatio } from "@/utils/hair-analysis-normalizer";
import { 
  Layers, 
  TrendingDown, 
  Ruler, 
  Timer,
  Droplets,
  Activity
} from "lucide-react";

interface KeyMetricsGridProps {
  analysis: DatabaseComprehensiveHairAnalysis;
}

interface MetricCardProps {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  subLabel?: string;
  progress?: number;
  colorClass?: string;
}

const MetricCard: React.FC<MetricCardProps> = ({ 
  icon, 
  label, 
  value, 
  subLabel, 
  progress,
  colorClass = "text-primary"
}) => {
  const getProgressColor = (val: number) => {
    if (val >= 80) return 'bg-scoring-excellent';
    if (val >= 60) return 'bg-scoring-good';
    if (val >= 40) return 'bg-scoring-average';
    return 'bg-scoring-poor';
  };

  return (
    <Card className="border shadow-sm hover:shadow-md transition-shadow">
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className={`p-2 rounded-lg bg-muted ${colorClass}`}>
            {icon}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs text-muted-foreground uppercase tracking-wide">{label}</div>
            <div className="text-xl font-bold text-foreground mt-0.5">{value}</div>
            {subLabel && (
              <div className="text-xs text-muted-foreground mt-0.5">{subLabel}</div>
            )}
            {progress !== undefined && (
              <div className="mt-2">
                <Progress 
                  value={progress} 
                  className="h-1.5"
                  indicatorClassName={getProgressColor(progress)}
                />
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export const KeyMetricsGrid: React.FC<KeyMetricsGridProps> = ({ analysis }) => {
  const metrics = useMemo(() => {
    const regions = getNormalizedRegionArray(analysis);
    const count = regions.length || 1;

    // Follicular density
    const avgDensity = regions.reduce((sum, r) => sum + r.hair_density.follicles_per_cm2, 0) / count;
    
    // Miniaturization percentage
    const avgMiniaturization = regions.reduce((sum, r) => {
      const mini = r.follicular_health.miniaturized_hairs_count;
      const total = r.follicular_health.visible_follicles_per_cm2;
      return sum + ((mini / Math.max(total, 1)) * 100);
    }, 0) / count;
    
    // Terminal to Vellus ratio
    const terminalVellus = getTerminalVellusRatio(analysis);
    
    // Hair thickness
    const avgThickness = regions.reduce((sum, r) => sum + r.hair_thickness.average_thickness_microns, 0) / count;
    
    // Scalp hydration
    const hydVals = regions.map((r: any) => Number(r?.scalp_health?.hydration_score ?? r?.scalp_health?.hydration)).filter((v) => Number.isFinite(v));
    const avgHydration = hydVals.length ? hydVals.reduce((a, b) => a + b, 0) / hydVals.length : null;
    
    // Anagen percentage from macro analysis
    const macro = analysis.macro_analysis as any;
    const anagenRatio = macro?.growth_cycle?.anagen_to_telogen_ratio || 
                       (analysis.overall_analysis as any)?.growth_cycle_distribution?.anagen || 3.5;
    const anagenPct = typeof anagenRatio === 'number' && anagenRatio > 1 
      ? Math.round((anagenRatio / (anagenRatio + 1)) * 100)
      : 75;

    return {
      density: Math.round(avgDensity),
      miniaturization: Math.round(avgMiniaturization),
      terminalVellus,
      thickness: Math.round(avgThickness),
      hydration: avgHydration === null ? null : Math.round(avgHydration),
      anagenPct: Math.round(anagenPct),
    };
  }, [analysis]);

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
      <MetricCard
        icon={<Layers className="h-4 w-4" />}
        label="Density"
        value={`${metrics.density} FU/cm²`}
        subLabel="Follicular units"
        progress={Math.min(100, (metrics.density / 80) * 100)}
        colorClass="text-category-hair"
      />
      <MetricCard
        icon={<TrendingDown className="h-4 w-4" />}
        label="Miniaturization"
        value={`${metrics.miniaturization}%`}
        subLabel={metrics.miniaturization < 20 ? "Normal range" : "Elevated"}
        progress={100 - metrics.miniaturization}
        colorClass="text-scoring-average"
      />
      <MetricCard
        icon={<Ruler className="h-4 w-4" />}
        label="T:V Ratio"
        value={metrics.terminalVellus}
        subLabel="Terminal to Vellus"
        colorClass="text-category-medicine"
      />
      <MetricCard
        icon={<Activity className="h-4 w-4" />}
        label="Thickness"
        value={`${metrics.thickness}μm`}
        subLabel="Avg. diameter"
        progress={Math.min(100, (metrics.thickness / 100) * 100)}
        colorClass="text-primary"
      />
      <MetricCard
        icon={<Droplets className="h-4 w-4" />}
        label="Hydration"
        value={metrics.hydration === null ? 'Unavailable' : `${metrics.hydration}%`}
        subLabel="Scalp moisture"
        progress={metrics.hydration ?? 0}
        colorClass="text-category-skin"
      />
      <MetricCard
        icon={<Timer className="h-4 w-4" />}
        label="Anagen"
        value={`${metrics.anagenPct}%`}
        subLabel="Active growth"
        progress={metrics.anagenPct}
        colorClass="text-scoring-excellent"
      />
    </div>
  );
};
