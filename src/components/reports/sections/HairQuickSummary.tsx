
import { Card, CardContent } from "@/components/ui/card";
import { ScoreRangeIndicator } from "@/components/ui/ScoreRangeIndicator";
import { Badge } from "@/components/ui/badge";
import { HairAnalysis } from "@/types/hair-analysis";

interface HairQuickSummaryProps {
  analysis: HairAnalysis;
}

export const HairQuickSummary = ({ analysis }: HairQuickSummaryProps) => {
  // Parse health score to ensure it's a number
  const healthScore = typeof analysis.overall_health_score === 'number' 
    ? analysis.overall_health_score 
    : typeof analysis.overall_health_score === 'string'
      ? parseInt(analysis.overall_health_score, 10)
      : 0;

  return (
    <div className="bg-hair-primary rounded-lg p-4 text-white mb-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="space-y-2">
          <h3 className="text-lg font-semibold">Overall Health Score</h3>
          <div className="flex items-center gap-3">
            <span className="text-3xl font-bold">{healthScore}%</span>
          </div>
          <div className="bg-white/20 p-2 rounded-lg">
            <ScoreRangeIndicator
              score={healthScore}
              category="hair"
              metricType="health"
              variant="compact"
              showProgress={true}
              className="text-white [&>*]:text-white [&>*]:border-white/50"
            />
          </div>
          <div>
            <Badge variant="outline" className="border-white/50 text-white">
              {analysis.health_status || 'Good'}
            </Badge>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold mb-2">Hair Type</h3>
          <div className="text-2xl font-medium">{analysis.hair_type || 'Type 2B'}</div>
          <div className="text-sm opacity-80">
            {analysis.curl_pattern || 'Wavy'} • {analysis.density || 'Medium'} Density
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold mb-2">Characteristics</h3>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div>Porosity: <span className="font-medium">{analysis.porosity || 'Medium'}</span></div>
            <div>Elasticity: <span className="font-medium">{analysis.elasticity || 'Good'}</span></div>
            <div>Thickness: <span className="font-medium">{analysis.strand_thickness || 'Medium'}</span></div>
            <div>Scalp: <span className="font-medium">{analysis.scalp_condition || 'Balanced'}</span></div>
          </div>
        </div>
      </div>
    </div>
  );
};
