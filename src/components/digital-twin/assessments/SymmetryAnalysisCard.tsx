import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { AlertTriangle, CheckCircle } from 'lucide-react';

interface SymmetryZone {
  zone_id: string;
  zone_label: string;
  left_score: number;
  right_score: number;
  asymmetry_percent: number;
  observation: string;
}

interface SymmetryData {
  overall_symmetry_score: number;
  ptosis_detected: boolean;
  ptosis_details: string;
  zones: SymmetryZone[];
  clinical_summary: string;
  recommendations: string[];
}

export const SymmetryAnalysisCard: React.FC<{ data: Partial<SymmetryData> }> = ({ data }) => {
  const zones = data?.zones || [];
  const recommendations = data?.recommendations || [];
  const overallScore = data?.overall_symmetry_score ?? 0;
  const ptosisDetected = data?.ptosis_detected ?? false;
  const ptosisDetails = data?.ptosis_details || '';
  const clinicalSummary = data?.clinical_summary || '';

  const getScoreColor = (score: number) => {
    if (score >= 85) return 'text-scoring-excellent';
    if (score >= 70) return 'text-scoring-good';
    if (score >= 50) return 'text-scoring-average';
    return 'text-scoring-poor';
  };

  const getAsymmetryBadge = (percent: number) => {
    if (percent <= 5) return <Badge className="bg-scoring-excellent/10 text-scoring-excellent border-0 text-xs">Symmetric</Badge>;
    if (percent <= 15) return <Badge className="bg-scoring-average/10 text-scoring-average border-0 text-xs">Mild</Badge>;
    return <Badge className="bg-scoring-poor/10 text-scoring-poor border-0 text-xs">Significant</Badge>;
  };

  return (
    <Card variant="minimal">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm">Symmetry Analysis</CardTitle>
          <span className={`text-2xl font-bold ${getScoreColor(overallScore)}`}>
            {overallScore}%
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {ptosisDetected && (
          <div className="flex items-start gap-2 p-2 rounded-lg bg-scoring-average/10 border border-scoring-average/20">
            <AlertTriangle className="h-4 w-4 text-scoring-average mt-0.5 shrink-0" />
            <p className="text-xs text-foreground">{ptosisDetails}</p>
          </div>
        )}
        {!ptosisDetected && (
          <div className="flex items-center gap-2 p-2 rounded-lg bg-scoring-excellent/10 border border-scoring-excellent/20">
            <CheckCircle className="h-4 w-4 text-scoring-excellent shrink-0" />
            <p className="text-xs text-foreground">No ptosis detected</p>
          </div>
        )}

        {zones.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Zone Comparison</p>
            <div className="space-y-1.5">
              {zones.map((zone) => (
                <div key={zone.zone_id} className="p-2 rounded border border-border/50 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium">{zone.zone_label}</span>
                    {getAsymmetryBadge(zone.asymmetry_percent)}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-[10px] text-muted-foreground">Left</span>
                      <Progress value={zone.left_score} className="h-1.5 mt-0.5" />
                    </div>
                    <div>
                      <span className="text-[10px] text-muted-foreground">Right</span>
                      <Progress value={zone.right_score} className="h-1.5 mt-0.5" />
                    </div>
                  </div>
                  <p className="text-[10px] text-muted-foreground">{zone.observation}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {clinicalSummary && (
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1">Summary</p>
            <p className="text-xs text-foreground">{clinicalSummary}</p>
          </div>
        )}

        {recommendations.length > 0 && (
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1">Recommendations</p>
            <ul className="space-y-1">
              {recommendations.map((rec, i) => (
                <li key={i} className="text-xs text-foreground flex gap-1.5">
                  <span className="text-primary">•</span> {rec}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
