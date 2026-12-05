import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

interface VolumetricZone {
  zone_id: string;
  zone_label: string;
  volume_loss_percent: number;
  wrinkle_depth_mm: number;
  filler_cc_estimate: number;
  filler_type_suggestion?: string;
  severity: string;
  observation: string;
}

interface VolumetricData {
  overall_volume_loss_score: number;
  total_filler_cc_estimate: number;
  zones: VolumetricZone[];
  clinical_summary: string;
  recommendations: string[];
}

export const VolumetricAssessmentCard: React.FC<{ data: Partial<VolumetricData> }> = ({ data }) => {
  const zones = data?.zones || [];
  const recommendations = data?.recommendations || [];
  const getSeverityColor = (s: string) => {
    switch (s) {
      case 'none': return 'bg-scoring-excellent/10 text-scoring-excellent';
      case 'mild': return 'bg-scoring-good/10 text-scoring-good';
      case 'moderate': return 'bg-scoring-average/10 text-scoring-average';
      case 'severe': return 'bg-scoring-poor/10 text-scoring-poor';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  return (
    <Card variant="minimal">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm">Volumetric Assessment</CardTitle>
          <div className="text-right">
            <span className="text-2xl font-bold text-foreground">{data?.total_filler_cc_estimate ?? 0}</span>
            <span className="text-xs text-muted-foreground ml-1">CCs total</span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Zones */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Zone Analysis</p>
          {zones.map((zone) => (
            <div key={zone.zone_id} className="p-2 rounded border border-border/50 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">{zone.zone_label}</span>
                <Badge className={`${getSeverityColor(zone.severity)} border-0 text-xs capitalize`}>{zone.severity}</Badge>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-center">
                <div>
                  <p className="text-[10px] text-muted-foreground">Volume Loss</p>
                  <p className="text-xs font-semibold">{zone.volume_loss_percent}%</p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground">Depth</p>
                  <p className="text-xs font-semibold">{zone.wrinkle_depth_mm}mm</p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground">Filler</p>
                  <p className="text-xs font-semibold">{zone.filler_cc_estimate}cc</p>
                </div>
              </div>
              {zone.filler_type_suggestion && (
                <p className="text-[10px] text-muted-foreground">Suggested: {zone.filler_type_suggestion}</p>
              )}
              <Progress value={100 - zone.volume_loss_percent} className="h-1" />
            </div>
          ))}
        </div>

        <div>
          <p className="text-xs font-medium text-muted-foreground mb-1">Summary</p>
          <p className="text-xs text-foreground">{data?.clinical_summary || 'No summary available'}</p>
        </div>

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
