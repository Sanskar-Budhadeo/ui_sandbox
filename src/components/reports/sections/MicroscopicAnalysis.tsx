
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HairAnalysis } from "@/types/hair-analysis";
import { Progress } from "@/components/ui/progress";

interface MicroscopicAnalysisProps {
  analysis: HairAnalysis;
}

export const MicroscopicAnalysis = ({ analysis }: MicroscopicAnalysisProps) => {
  // Calculate percentages for visualization (or use defaults)
  const surfaceQuality = typeof analysis.surface_quality === 'number' 
    ? analysis.surface_quality 
    : typeof analysis.surface_quality === 'string'
      ? parseInt(analysis.surface_quality, 10)
      : 75;
  
  // Parse breakage rate as number or use default
  const breakageRate = typeof analysis.breakage_rate === 'number'
    ? analysis.breakage_rate
    : typeof analysis.breakage_rate === 'string'
      ? parseInt(analysis.breakage_rate, 10)
      : 20;
  
  // Get surface analysis data with fallbacks
  const surfaceAnalysis = analysis.surface_analysis || {
    cuticle_health: 'Good',
    texture: 'Smooth',
    shine: 'Medium'
  };
  
  return (
    <Card>
      <CardHeader>
        <CardTitle>Microscopic Analysis</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-1">Surface Analysis</h3>
              <p className="text-sm mb-3">{analysis.microscopic_analysis || 'Analysis shows generally healthy hair with minimal cuticle damage. Hair shaft displays normal thickness variation with some minor irregularities that are within normal range.'}</p>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 mt-4">
                <div className="text-center">
                  <div className="text-sm font-medium text-gray-500 mb-1">Cuticle</div>
                  <div className="font-semibold">{surfaceAnalysis.cuticle_health}</div>
                </div>
                <div className="text-center">
                  <div className="text-sm font-medium text-gray-500 mb-1">Texture</div>
                  <div className="font-semibold">{surfaceAnalysis.texture}</div>
                </div>
                <div className="text-center">
                  <div className="text-sm font-medium text-gray-500 mb-1">Shine</div>
                  <div className="font-semibold">{surfaceAnalysis.shine}</div>
                </div>
              </div>
            </div>
          </div>
          
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-1">Surface Quality</h3>
              <div className="flex items-center gap-2 mt-1">
                <Progress value={surfaceQuality} className="w-full" />
                <span className="text-sm font-medium w-12 text-right">{surfaceQuality}%</span>
              </div>
            </div>
            
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-1">Breakage Rate</h3>
              <div className="flex items-center gap-2 mt-1">
                <Progress value={breakageRate} className="w-full" />
                <span className="text-sm font-medium w-12 text-right">{breakageRate}%</span>
              </div>
            </div>
            
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-1">Growth Rate</h3>
              <div className="font-semibold">
                {analysis.growth_rate || '1.2'} cm/month
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
