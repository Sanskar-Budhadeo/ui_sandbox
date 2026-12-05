import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

interface MultispectralZone {
  zone_id: string;
  zone_label: string;
  melanin_score: number;
  melanin_uniformity: number;
  vascular_score: number;
  erythema_level: string;
  pigmentation_type?: string;
  uv_damage_score?: number;
  observation: string;
}

interface MultispectralData {
  overall_melanin_score: number;
  overall_vascular_score: number;
  fitzpatrick_estimate: string;
  zones: MultispectralZone[];
  pih_risk_assessment: string;
  clinical_summary: string;
  recommendations: string[];
}

export const MultispectralCard: React.FC<{ data: Partial<MultispectralData> }> = ({ data }) => {
  const zones = data?.zones || [];
  const recommendations = data?.recommendations || [];
  const melaninScore = data?.overall_melanin_score ?? 0;
  const vascularScore = data?.overall_vascular_score ?? 0;
  const fitzpatrick = data?.fitzpatrick_estimate || 'N/A';
  const pihRisk = data?.pih_risk_assessment || '';
  const clinicalSummary = data?.clinical_summary || '';

  const getErythemaColor = (level: string) => {
    switch (level) {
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
          <div>
            <CardTitle className="text-sm">Multispectral Analysis</CardTitle>
            <Badge variant="outline" className="mt-1 text-xs">Fitzpatrick {fitzpatrick}</Badge>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 mt-2">
          <div className="text-center p-2 rounded-lg bg-category-hair-light/50 border border-category-hair/20">
            <p className="text-[10px] text-muted-foreground">Melanin</p>
            <p className="text-lg font-bold text-category-hair">{melaninScore}</p>
          </div>
          <div className="text-center p-2 rounded-lg bg-scoring-poor/5 border border-scoring-poor/20">
            <p className="text-[10px] text-muted-foreground">Vascular</p>
            <p className="text-lg font-bold text-scoring-poor">{vascularScore}</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {zones.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Zone Analysis</p>
            {zones.map((zone) => (
              <div key={zone.zone_id} className="p-2 rounded border border-border/50 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">{zone.zone_label}</span>
                  <Badge className={`${getErythemaColor(zone.erythema_level)} border-0 text-xs capitalize`}>
                    {zone.erythema_level}
                  </Badge>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-muted-foreground w-16">Melanin</span>
                    <Progress value={zone.melanin_score} className="h-1.5 flex-1" />
                    <span className="text-[10px] font-medium w-6 text-right">{zone.melanin_score}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-muted-foreground w-16">Uniformity</span>
                    <Progress value={zone.melanin_uniformity} className="h-1.5 flex-1" />
                    <span className="text-[10px] font-medium w-6 text-right">{zone.melanin_uniformity}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-muted-foreground w-16">Vascular</span>
                    <Progress value={zone.vascular_score} className="h-1.5 flex-1" />
                    <span className="text-[10px] font-medium w-6 text-right">{zone.vascular_score}</span>
                  </div>
                </div>
                {zone.pigmentation_type && zone.pigmentation_type !== 'none' && (
                  <Badge variant="secondary" className="text-[10px]">{zone.pigmentation_type}</Badge>
                )}
                <p className="text-[10px] text-muted-foreground">{zone.observation}</p>
              </div>
            ))}
          </div>
        )}

        {pihRisk && (
          <div className="p-2 rounded-lg bg-category-skin-light/50 border border-category-skin/20">
            <p className="text-xs font-medium text-category-skin mb-1">PIH Risk Assessment</p>
            <p className="text-xs text-foreground">{pihRisk}</p>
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
                  <span className="text-category-skin">•</span> {rec}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
