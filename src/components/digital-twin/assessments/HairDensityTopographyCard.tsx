import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

interface HairZone {
  zone_id: string;
  zone_label: string;
  density_score: number;
  density_per_cm2?: number;
  terminal_ratio: number;
  vellus_ratio: number;
  miniaturization_percent: number;
  hair_thickness_um?: number;
  severity: string;
  observation: string;
}

interface HairDensityData {
  overall_density_score: number;
  norwood_hamilton_stage: string;
  zones: HairZone[];
  donor_area_assessment: string;
  clinical_summary: string;
  recommendations: string[];
}

export const HairDensityTopographyCard: React.FC<{ data: Partial<HairDensityData> }> = ({ data }) => {
  const zones = data?.zones || [];
  const recommendations = data?.recommendations || [];
  const overallScore = data?.overall_density_score ?? 0;
  const norwood = data?.norwood_hamilton_stage || 'N/A';
  const donorAssessment = data?.donor_area_assessment || '';
  const clinicalSummary = data?.clinical_summary || '';

  const getDensityColor = (score: number) => {
    if (score >= 80) return 'bg-scoring-excellent';
    if (score >= 60) return 'bg-scoring-good';
    if (score >= 40) return 'bg-scoring-average';
    if (score >= 20) return 'bg-scoring-poor';
    return 'bg-scoring-critical';
  };

  const getSeverityColor = (s: string) => {
    switch (s) {
      case 'normal': return 'bg-scoring-excellent/10 text-scoring-excellent';
      case 'mild_thinning': return 'bg-scoring-good/10 text-scoring-good';
      case 'moderate_thinning': return 'bg-scoring-average/10 text-scoring-average';
      case 'severe_thinning': return 'bg-scoring-poor/10 text-scoring-poor';
      case 'bald': return 'bg-scoring-critical/10 text-scoring-critical';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  return (
    <Card variant="minimal">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-sm">Hair Density Topography</CardTitle>
            <Badge variant="outline" className="mt-1 text-xs">{norwood}</Badge>
          </div>
          <div className="text-right">
            <span className="text-2xl font-bold text-foreground">{overallScore}</span>
            <p className="text-[10px] text-muted-foreground">Density Score</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {zones.length > 0 && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
              {zones.map((zone) => (
                <div key={zone.zone_id} className="text-center p-2 rounded border border-border/50">
                  <div className={`w-6 h-6 rounded-full mx-auto mb-1 ${getDensityColor(zone.density_score)}`} />
                  <p className="text-[10px] font-medium truncate">{zone.zone_label}</p>
                  <p className="text-xs font-bold">{zone.density_score}%</p>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Detailed Analysis</p>
              {zones.map((zone) => (
                <div key={zone.zone_id} className="p-2 rounded border border-border/50 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium">{zone.zone_label}</span>
                    <Badge className={`${getSeverityColor(zone.severity)} border-0 text-xs`}>
                      {zone.severity.replace('_', ' ')}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Terminal</span>
                      <span className="font-medium text-scoring-excellent">{zone.terminal_ratio}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Vellus</span>
                      <span className="font-medium text-scoring-average">{zone.vellus_ratio}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Miniaturized</span>
                      <span className="font-medium text-scoring-poor">{zone.miniaturization_percent}%</span>
                    </div>
                    {zone.density_per_cm2 != null && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">FU/cm²</span>
                        <span className="font-medium">{zone.density_per_cm2}</span>
                      </div>
                    )}
                  </div>
                  <Progress value={zone.terminal_ratio} className="h-1" />
                  <p className="text-[10px] text-muted-foreground">{zone.observation}</p>
                </div>
              ))}
            </div>
          </>
        )}

        {donorAssessment && (
          <div className="p-2 rounded-lg bg-category-hair-light/50 border border-category-hair/20">
            <p className="text-xs font-medium text-category-hair mb-1">Donor Area Assessment</p>
            <p className="text-xs text-foreground">{donorAssessment}</p>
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
                  <span className="text-category-hair">•</span> {rec}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
