import { Card, CardContent } from "@/components/ui/card";
import { Droplet, TrendingUp, Shield, Scissors, Thermometer, Leaf } from "lucide-react";
import { HairAnalysis } from "@/types/hair-analysis";
import { ScoringText } from "@/components/ui/scoring-colors";

interface HairMetricsGridProps {
  analysis: HairAnalysis;
}

export const HairMetricsGrid = ({ analysis }: HairMetricsGridProps) => {
  // Parse values to ensure they're numbers
  const parsePercentage = (value: any, defaultValue: number = 0): number => {
    if (typeof value === 'number') return value;
    if (typeof value === 'string') return parseInt(value, 10) || defaultValue;
    return defaultValue;
  };

  // Get values from analysis or use defaults
  const hydrationScore = parsePercentage(analysis.hydration_score, 75);
  const growthRate = parsePercentage(analysis.growth_rate, 85);
  const shaftIntegrity = parsePercentage(analysis.shaft_integrity, 80);
  const medullaScore = parsePercentage(analysis.medulla_score, 70);
  const surfaceQuality = parsePercentage(analysis.surface_quality, 78);
  const protectionLevel = parsePercentage(analysis.protection_level, 95);

  // Metrics to display in the grid
  const metrics = [
    { 
      name: "Hydration", 
      value: hydrationScore, 
      icon: <Droplet className="h-5 w-5 text-gray-500" />,
      description: "Moisture retention capacity"
    },
    { 
      name: "Growth Rate", 
      value: growthRate, 
      icon: <TrendingUp className="h-5 w-5 text-gray-500" />,
      description: "Active follicle performance"
    },
    { 
      name: "Shaft Integrity", 
      value: shaftIntegrity, 
      icon: <Scissors className="h-5 w-5 text-gray-500" />,
      description: "Structural hair strength"
    },
    { 
      name: "Medulla Score", 
      value: medullaScore, 
      icon: <Thermometer className="h-5 w-5 text-gray-500" />,
      description: "Core fiber density"
    },
    { 
      name: "Surface Quality", 
      value: surfaceQuality, 
      icon: <Leaf className="h-5 w-5 text-gray-500" />,
      description: "Cuticle layer condition"
    },
    { 
      name: "Protection Level", 
      value: protectionLevel, 
      icon: <Shield className="h-5 w-5 text-gray-500" />,
      description: "Natural defense capacity"
    }
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 w-full max-w-full overflow-hidden">
      {metrics.map((metric) => (
        <Card key={metric.name} className="border border-gray-200 hover:shadow-md transition-shadow group w-full max-w-full">
          <CardContent className="p-4 w-full max-w-full">
            <div className="rounded-lg p-3 bg-white w-full max-w-full">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  {metric.icon}
                  <div className="min-w-0 flex-1">
                    <h4 className="font-semibold text-sm text-gray-700 truncate">{metric.name}</h4>
                    <p className="text-xs text-gray-600 truncate">{metric.description}</p>
                  </div>
                </div>
                <div className="text-xl font-bold flex-shrink-0">
                  <ScoringText score={metric.value}>{metric.value}%</ScoringText>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};
