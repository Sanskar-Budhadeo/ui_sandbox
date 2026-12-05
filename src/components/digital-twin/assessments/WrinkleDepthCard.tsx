import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface WrinkleZone {
  zone_id: string;
  zone_label: string;
  wrinkle_depth_mm: number;
  wrinkle_count: number;
  pore_size_score: number;
  texture_roughness: string;
  scar_depth_mm?: number;
  severity: string;
  observation: string;
}

interface WrinkleData {
  overall_skin_texture_score: number;
  zones: WrinkleZone[];
  treatment_efficacy_notes: string;
  clinical_summary: string;
  recommendations: string[];
}

export const WrinkleDepthCard: React.FC<{ data: Partial<WrinkleData> }> = ({ data }) => {
  const zones = data?.zones || [];
  const recommendations = data?.recommendations || [];
  const overallScore = data?.overall_skin_texture_score ?? 0;
  const clinicalSummary = data?.clinical_summary || '';
  const treatmentNotes = data?.treatment_efficacy_notes || '';

  const getScoreColor = (score: number) => {
    if (score >= 85) return 'text-scoring-excellent';
    if (score >= 70) return 'text-scoring-good';
    if (score >= 50) return 'text-scoring-average';
    return 'text-scoring-poor';
  };

  const getSeverityColor = (s: string) => {
    switch (s) {
      case 'none': return 'bg-scoring-excellent/10 text-scoring-excellent';
      case 'mild': return 'bg-scoring-good/10 text-scoring-good';
      case 'moderate': return 'bg-scoring-average/10 text-scoring-average';
      case 'severe': return 'bg-scoring-poor/10 text-scoring-poor';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const getTextureLabel = (t: string) => {
    switch (t) {
      case 'smooth': return '✨ Smooth';
      case 'slightly_rough': return 'Slightly Rough';
      case 'rough': return 'Rough';
      case 'very_rough': return 'Very Rough';
      default: return t;
    }
  };

  return (
    <Card variant="minimal">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm">Wrinkle & Texture Analysis</CardTitle>
          <span className={`text-2xl font-bold ${getScoreColor(overallScore)}`}>
            {overallScore}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {zones.length > 0 && (
          <div className="space-y-2">
            {zones.map((zone) => (
              <div key={zone.zone_id} className="p-2 rounded border border-border/50 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">{zone.zone_label}</span>
                  <Badge className={`${getSeverityColor(zone.severity)} border-0 text-xs capitalize`}>{zone.severity}</Badge>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Depth</span>
                    <span className="font-medium">{zone.wrinkle_depth_mm}mm</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Count</span>
                    <span className="font-medium">{zone.wrinkle_count}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Pore Score</span>
                    <span className="font-medium">{zone.pore_size_score}/100</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Texture</span>
                    <span className="font-medium">{getTextureLabel(zone.texture_roughness)}</span>
                  </div>
                  {zone.scar_depth_mm != null && zone.scar_depth_mm > 0 && (
                    <div className="flex justify-between col-span-2">
                      <span className="text-muted-foreground">Scar Depth</span>
                      <span className="font-medium text-scoring-average">{zone.scar_depth_mm}mm</span>
                    </div>
                  )}
                </div>
                <p className="text-[10px] text-muted-foreground">{zone.observation}</p>
              </div>
            ))}
          </div>
        )}

        {treatmentNotes && (
          <div className="p-2 rounded-lg bg-primary/5 border border-primary/10">
            <p className="text-xs font-medium text-primary mb-1">Treatment Efficacy</p>
            <p className="text-xs text-foreground">{treatmentNotes}</p>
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
