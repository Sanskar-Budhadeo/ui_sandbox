
import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HairAnalysis } from "@/types/hair-analysis";
import { Ruler, Activity, Target, Microscope } from "lucide-react";
import { getScoringTextColor } from "@/components/ui/scoring-colors";

interface EnhancedHairParametersProps {
  analysis: HairAnalysis;
}

export const EnhancedHairParameters = ({ analysis }: EnhancedHairParametersProps) => {
  // Helper function to calculate parameter scores
  const getParameterScore = (label: string, value: string): number => {
    if (label.includes("Growth Phase")) {
      const percentage = parseInt(value) || 85;
      if (percentage >= 80) return 85;
      if (percentage >= 70) return 70;
      if (percentage >= 60) return 50;
      return 30;
    }
    
    if (label.includes("Follicle Density")) {
      const densityMatch = value.match(/(\d+)/);
      const density = densityMatch ? parseInt(densityMatch[1]) : 180;
      if (density >= 150) return 85;
      if (density >= 100) return 70;
      if (density >= 80) return 50;
      return 30;
    }
    
    if (label.includes("Hair Diameter")) {
      const diameterMatch = value.match(/(0\.\d+)/);
      const diameter = diameterMatch ? parseFloat(diameterMatch[1]) : 0.08;
      // Normal hair diameter is 0.06-0.09mm
      if (diameter >= 0.07 && diameter <= 0.09) return 85;
      if (diameter >= 0.06 && diameter <= 0.10) return 70;
      if (diameter >= 0.05 && diameter <= 0.11) return 50;
      return 30;
    }
    
    return 70; // Default score
  };

  const parameters = [
    {
      label: "Hair Diameter (Root)",
      value: analysis.hair_diameter_root || "0.08mm",
      icon: Ruler,
      score: getParameterScore("Hair Diameter", analysis.hair_diameter_root || "0.08mm")
    },
    {
      label: "Hair Diameter (Tip)",
      value: analysis.hair_diameter_tip || "0.06mm",
      icon: Ruler,
      score: getParameterScore("Hair Diameter", analysis.hair_diameter_tip || "0.06mm")
    },
    {
      label: "Follicle Density",
      value: analysis.follicle_density_value || "180 per cm²",
      icon: Target,
      score: getParameterScore("Follicle Density", String(analysis.follicle_density_value || "180 per cm²"))
    },
    {
      label: "Growth Phase Percentage",
      value: `${analysis.growth_phase_percentage || 85}%`,
      icon: Activity,
      score: getParameterScore("Growth Phase", `${analysis.growth_phase_percentage || 85}%`)
    }
  ];

  return (
    <Card className="border border-gray-200 shadow-sm w-full max-w-full">
      <CardHeader className="border-b border-gray-200">
        <CardTitle className="text-lg text-gray-800 flex items-center gap-2">
          <Microscope className="h-5 w-5 text-gray-500" />
          Enhanced Parameters
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 w-full max-w-full">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-full">
          {parameters.map((param, index) => {
            const Icon = param.icon;
            
            return (
              <div key={index} className="space-y-2 p-3 rounded-lg border border-gray-200 bg-white">
                <div className="flex items-center gap-3">
                  <Icon className="h-5 w-5 text-gray-500 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <h4 className="font-semibold text-gray-700 text-sm truncate">{param.label}</h4>
                    <p className={`text-lg font-bold truncate ${getScoringTextColor(param.score)}`}>{param.value}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        
        {analysis.damage_analysis && (
          <div className="mt-6 p-3 bg-gray-50 rounded-lg border border-gray-200">
            <h4 className="font-semibold text-gray-800 mb-2 text-sm">Damage Analysis</h4>
            <p className="text-sm text-gray-700 break-words">{analysis.damage_analysis}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
