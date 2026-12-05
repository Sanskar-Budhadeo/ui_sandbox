import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HairAnalysis } from "@/types/hair-analysis";
import { Ruler, FlaskConical, Shield, Scissors, Gauge, AlertTriangle, Activity, Target, Microscope, ChevronDown } from "lucide-react";
import { extractHairMetrics } from "@/lib/hair-analysis-extractor";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

interface DetailedParametersProps {
  analysis: any; // Accepts both HairAnalysis and DatabaseComprehensiveHairAnalysis
}

export const DetailedParameters: React.FC<DetailedParametersProps> = ({ analysis }) => {
  const formatValue = (value: string | number | undefined | null, defaultValue: string = "Not measured"): string => {
    if (value === undefined || value === null) return defaultValue;
    return String(value);
  };

  const metrics = extractHairMetrics(analysis);

  const parameters = [
    // Only show if data exists - prioritize extracted metrics
    metrics.follicularDensity && {
      label: "Average Follicle Density",
      value: `${metrics.follicularDensity} follicular units/cm²`,
      subtitle: "Across all analyzed regions",
      icon: Target,
      severity: metrics.follicularDensity < 30 ? "high" : metrics.follicularDensity < 50 ? "medium" : "normal"
    },
    metrics.miniaturizationPercent !== null && {
      label: "Miniaturization (Worst Region)",
      value: `${metrics.miniaturizationPercent}%`,
      subtitle: "Percentage of miniaturized hairs",
      icon: AlertTriangle,
      severity: metrics.miniaturizationPercent > 40 ? "high" : metrics.miniaturizationPercent > 20 ? "medium" : "normal"
    },
    metrics.terminalVellusRatio && {
      label: "Terminal:Vellus Ratio",
      value: `${metrics.terminalVellusRatio}:1`,
      subtitle: "Lower values indicate more miniaturization",
      icon: Gauge
    },
    metrics.hairDiameterRoot && {
      label: "Hair Diameter Diversity",
      value: metrics.hairDiameterRoot,
      subtitle: "Variation across analyzed hairs",
      icon: Ruler
    },
    metrics.growthPhasePercent !== null && {
      label: "Growth Phase (Anagen)",
      value: `${metrics.growthPhasePercent}%`,
      subtitle: "Percentage of hairs in growth phase",
      icon: Activity
    },
    // Include direct fields if available
    analysis.hair_length && {
      label: "Hair Length",
      value: formatValue(analysis.hair_length),
      icon: Ruler
    },
    analysis.chemical_treatment && {
      label: "Chemical Treatment",
      value: formatValue(analysis.chemical_treatment),
      icon: FlaskConical
    },
    analysis.protection_level && {
      label: "Protection Level",
      value: formatValue(analysis.protection_level),
      icon: Shield
    },
    analysis.breakage_rate && {
      label: "Breakage Rate",
      value: formatValue(analysis.breakage_rate),
      icon: Scissors
    },
    analysis.strand_thickness && {
      label: "Strand Thickness",
      value: formatValue(analysis.strand_thickness),
      icon: Gauge
    },
    (analysis.damage_level || analysis.damage_analysis) && {
      label: "Damage Level",
      value: formatValue(analysis.damage_level || analysis.damage_analysis),
      icon: AlertTriangle
    }
  ].filter(Boolean);

  return (
    <Card className="border border-border shadow-sm">
      <CardHeader className="border-b border-border">
        <CardTitle className="text-2xl font-bold flex items-center space-x-2">
          <Microscope className="w-6 h-6 text-primary" />
          <span>Detailed Hair Parameters</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        {parameters.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {parameters.map((param: any, index) => {
              const IconComponent = param.icon;
              return (
                <div 
                  key={index} 
                  className={cn(
                    "bg-background/50 rounded-lg p-4 border",
                    param.severity === "high" ? "border-scoring-poor/50 bg-scoring-poor/5" : 
                    param.severity === "medium" ? "border-scoring-average/50 bg-scoring-average/5" : 
                    "border-border/50"
                  )}
                >
                  <div className="flex items-center space-x-3 mb-2">
                    <div className="p-2 rounded-lg bg-muted">
                      <IconComponent className={cn(
                        "w-4 h-4",
                        param.severity === "high" ? "text-scoring-poor" :
                        param.severity === "medium" ? "text-scoring-average" :
                        "text-muted-foreground"
                      )} />
                    </div>
                    <div className="flex-1">
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide block">
                        {param.label}
                      </span>
                      {param.subtitle && (
                        <span className="text-[10px] text-muted-foreground/70 block mt-0.5">
                          {param.subtitle}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-lg font-bold text-foreground">
                    {param.value}
                  </p>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground text-center py-8">
            No detailed parameters available for this analysis.
          </p>
        )}

        {/* Regional Breakdown - Collapsible */}
        {(analysis.frontal_analysis || analysis.crown_analysis) && (
          <Collapsible className="mt-6">
            <CollapsibleTrigger className="flex items-center justify-between w-full p-4 bg-muted/30 rounded-lg hover:bg-muted/50 transition-colors">
              <span className="font-semibold text-sm flex items-center gap-2">
                <Target className="w-4 h-4" />
                View Regional Breakdown
              </span>
              <ChevronDown className="w-4 h-4 transition-transform duration-200" />
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {['frontal_analysis', 'crown_analysis', 'left_side_analysis', 'right_side_analysis', 'back_analysis'].map(regionKey => {
                  const regionData = analysis[regionKey];
                  const trichoscopic = regionData?.trichoscopic_findings;
                  
                  if (!trichoscopic) return null;
                  
                  const regionName = regionKey.replace('_analysis', '').replace('_', ' ');
                  const hasData = trichoscopic.follicular_units_per_cm2 || 
                                 trichoscopic.miniaturization_percentage !== undefined ||
                                 trichoscopic.terminal_vellus_ratio;
                  
                  if (!hasData) return null;
                  
                  return (
                    <Card key={regionKey} className="p-4 border-border/50">
                      <h4 className="font-semibold text-sm mb-3 capitalize text-foreground">
                        {regionName} Region
                      </h4>
                      <div className="space-y-2 text-xs text-muted-foreground">
                        {trichoscopic.follicular_units_per_cm2 && (
                          <div className="flex justify-between">
                            <span>Density:</span>
                            <span className="font-medium text-foreground">{trichoscopic.follicular_units_per_cm2} FU/cm²</span>
                          </div>
                        )}
                        {trichoscopic.miniaturization_percentage !== undefined && trichoscopic.miniaturization_percentage !== null && (
                          <div className="flex justify-between">
                            <span>Miniaturization:</span>
                            <span className={cn(
                              "font-medium",
                              trichoscopic.miniaturization_percentage > 40 ? "text-scoring-poor" :
                              trichoscopic.miniaturization_percentage > 20 ? "text-scoring-average" :
                              "text-scoring-good"
                            )}>
                              {trichoscopic.miniaturization_percentage}%
                            </span>
                          </div>
                        )}
                        {trichoscopic.terminal_vellus_ratio && (
                          <div className="flex justify-between">
                            <span>T:V Ratio:</span>
                            <span className="font-medium text-foreground">{trichoscopic.terminal_vellus_ratio}:1</span>
                          </div>
                        )}
                        {trichoscopic.hair_diameter_diversity_percent && (
                          <div className="flex justify-between">
                            <span>Diameter Diversity:</span>
                            <span className="font-medium text-foreground">{trichoscopic.hair_diameter_diversity_percent}%</span>
                          </div>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* Damage Analysis Summary */}
        {analysis.damage_analysis && (
          <div className="mt-6 p-4 bg-background/50 rounded-lg border border-border/50">
            <h4 className="font-semibold text-sm flex items-center space-x-2 mb-2">
              <AlertTriangle className="w-4 h-4 text-muted-foreground" />
              <span className="text-foreground">Damage Analysis Summary</span>
            </h4>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {analysis.damage_analysis}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
