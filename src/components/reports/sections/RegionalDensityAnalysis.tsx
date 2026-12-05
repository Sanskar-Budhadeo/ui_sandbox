import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { HairAnalysis } from "@/types/hair-analysis";
import { MapPin, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { ScoringBadge } from "@/components/ui/scoring-colors";

interface RegionalDensityAnalysisProps {
  analysis: HairAnalysis;
}

export const RegionalDensityAnalysis = ({ analysis }: RegionalDensityAnalysisProps) => {
  const regionalDensity = analysis.regional_density || {
    crown: 'Medium',
    sides: 'Medium', 
    back: 'Medium',
    vertex: 'Medium',
    hairline: 'Medium',
    left_temple: 'Medium',
    right_temple: 'Medium'
  };

  // Convert density descriptions to numerical values for visualization
  const densityToNumber = (density: string | number): number => {
    if (typeof density === 'number') return density;
    const densityMap: { [key: string]: number } = {
      'Low': 25,
      'Medium-Low': 40,
      'Medium': 60,
      'Medium-High': 80,
      'High': 95,
      'Very High': 100
    };
    return densityMap[density] || 60;
  };

  // Get trend icon based on density level - neutral colors
  const getTrendIcon = (density: string | number) => {
    const numValue = densityToNumber(density);
    if (numValue >= 80) return <TrendingUp className="h-4 w-4 text-gray-500" />;
    if (numValue <= 40) return <TrendingDown className="h-4 w-4 text-gray-500" />;
    return <Minus className="h-4 w-4 text-gray-500" />;
  };

  // Define regions with their display names
  const regions = [
    { key: 'crown', label: 'Crown' },
    { key: 'vertex', label: 'Vertex' },
    { key: 'hairline', label: 'Hairline' },
    { key: 'sides', label: 'Sides' },
    { key: 'back', label: 'Back' },
    { key: 'left_temple', label: 'Left Temple' },
    { key: 'right_temple', label: 'Right Temple' }
  ];

  // Filter regions that have data
  const availableRegions = regions.filter(region => 
    regionalDensity[region.key] !== undefined && regionalDensity[region.key] !== null
  );

  return (
    <Card className="shadow-sm border border-gray-200">
      <CardHeader className="border-b border-gray-200">
        <CardTitle className="text-lg text-gray-800 flex items-center gap-2">
          <MapPin className="h-5 w-5 text-gray-500" />
          Regional Density Analysis
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-6">
        {availableRegions.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <MapPin className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p>No regional density data available</p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Visual Hair Map */}
            <div className="mb-6">
              <h4 className="text-sm font-semibold text-gray-700 mb-3">Hair Density Map</h4>
              <div className="relative bg-gray-50 rounded-lg p-6 min-h-[200px] flex items-center justify-center border border-gray-200">
                {/* Simplified head outline with regions */}
                <div className="relative">
                  <div className="w-32 h-40 bg-gray-100 rounded-full border-2 border-gray-300 relative">
                    {/* Crown region */}
                    <div className="absolute top-2 left-1/2 transform -translate-x-1/2 w-8 h-8 bg-gray-200 rounded-full border border-gray-400 flex items-center justify-center">
                      <span className="text-xs font-bold text-gray-700">C</span>
                    </div>
                    {/* Vertex region */}
                    <div className="absolute top-8 left-1/2 transform -translate-x-1/2 w-6 h-6 bg-gray-200 rounded-full border border-gray-400 flex items-center justify-center">
                      <span className="text-xs font-bold text-gray-700">V</span>
                    </div>
                    {/* Temples */}
                    <div className="absolute top-12 left-2 w-4 h-4 bg-gray-200 rounded-full border border-gray-400 flex items-center justify-center">
                      <span className="text-xs text-gray-700">L</span>
                    </div>
                    <div className="absolute top-12 right-2 w-4 h-4 bg-gray-200 rounded-full border border-gray-400 flex items-center justify-center">
                      <span className="text-xs text-gray-700">R</span>
                    </div>
                  </div>
                  
                  {/* Legend */}
                  <div className="mt-4 text-xs text-gray-600 text-center">
                    <p>C: Crown | V: Vertex | L: Left Temple | R: Right Temple</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Detailed Regional Data */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {availableRegions.map((region) => {
                const densityValue = regionalDensity[region.key];
                const numericValue = densityToNumber(densityValue);
                
                return (
                  <div key={region.key} className="p-4 rounded-lg border bg-white shadow-sm border-gray-200">
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="font-semibold text-gray-800 flex items-center gap-2">
                          {region.label}
                          {getTrendIcon(densityValue)}
                        </h4>
                        <span className="text-sm text-gray-600">
                          {String(densityValue)} Density
                        </span>
                      </div>
                      <ScoringBadge score={numericValue} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
