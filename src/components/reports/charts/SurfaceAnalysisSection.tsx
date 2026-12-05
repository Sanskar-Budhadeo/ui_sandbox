import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Sparkles, Layers, Grid3X3 } from "lucide-react";
import { getScoringTextColor } from "@/components/ui/scoring-colors";

interface SurfaceAnalysisData {
  cuticle_health?: string | number;
  texture?: string | number;
  shine?: string | number;
}

interface SurfaceAnalysisSectionProps {
  data?: SurfaceAnalysisData;
}

export const SurfaceAnalysisSection = ({ data = {} }: SurfaceAnalysisSectionProps) => {
  // Convert string values to numeric scores
  const convertToScore = (value: string | number | undefined): number => {
    if (typeof value === 'number') return value;
    if (!value) return 50;
    
    const stringValue = value.toLowerCase();
    if (stringValue.includes('excellent') || stringValue.includes('very good')) return 90;
    if (stringValue.includes('good')) return 75;
    if (stringValue.includes('fair') || stringValue.includes('normal')) return 60;
    if (stringValue.includes('poor')) return 40;
    if (stringValue.includes('damaged')) return 25;
    
    return 50; // Default
  };

  const cuticleScore = convertToScore(data.cuticle_health);
  const textureScore = convertToScore(data.texture);
  const shineScore = convertToScore(data.shine);

  const surfaceMetrics = [
    {
      name: 'Cuticle Health',
      score: cuticleScore,
      icon: Layers,
      description: 'Protective outer layer condition',
      detail: typeof data.cuticle_health === 'string' ? data.cuticle_health : 'Normal'
    },
    {
      name: 'Surface Texture',
      score: textureScore,
      icon: Grid3X3,
      description: 'Smoothness and consistency',
      detail: typeof data.texture === 'string' ? data.texture : 'Smooth'
    },
    {
      name: 'Natural Shine',
      score: shineScore,
      icon: Sparkles,
      description: 'Light reflection and luster',
      detail: typeof data.shine === 'string' ? data.shine : 'Moderate'
    }
  ];

  const overallSurfaceScore = Math.round((cuticleScore + textureScore + shineScore) / 3);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-category-cosmetic" />
          Surface Analysis Breakdown
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {/* Overall Score */}
          <div className="p-4 bg-muted rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-medium">Overall Surface Quality</h3>
              <span className={`text-lg font-bold ${getScoringTextColor(overallSurfaceScore)}`}>
                {overallSurfaceScore}%
              </span>
            </div>
            <Progress value={overallSurfaceScore} className="h-3" />
          </div>

          {/* Individual Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {surfaceMetrics.map((metric, index) => {
              const Icon = metric.icon;
              return (
                <div key={index} className="p-4 border rounded-lg space-y-3">
                  <div className="flex items-center gap-2">
                    <Icon className="w-4 h-4 text-muted-foreground" />
                    <h4 className="font-medium text-sm">{metric.name}</h4>
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Score</span>
                      <span className={`font-medium ${getScoringTextColor(metric.score)}`}>
                        {metric.score}%
                      </span>
                    </div>
                    <Progress value={metric.score} className="h-2" />
                  </div>
                  
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">{metric.description}</p>
                    <p className="text-sm font-medium">{metric.detail}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Recommendations */}
          <div className="p-4 bg-category-cosmetic-light rounded-lg">
            <h4 className="font-medium mb-2 text-category-cosmetic">Surface Care Recommendations</h4>
            <ul className="text-sm text-category-cosmetic space-y-1">
              {cuticleScore < 60 && <li>• Use protein treatments to strengthen cuticle layer</li>}
              {textureScore < 60 && <li>• Apply smoothing serums to improve texture</li>}
              {shineScore < 60 && <li>• Use shine-enhancing products with natural oils</li>}
              {overallSurfaceScore >= 75 && <li>• Maintain current routine - excellent surface health!</li>}
            </ul>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};