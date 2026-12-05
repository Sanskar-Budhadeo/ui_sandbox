import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface InjectableZone {
  zone_id: string;
  zone_label: string;
  filler_cc: number;
  filler_type?: string;
  product_suggestion?: string;
  injection_depth?: string;
  priority?: string;
  rationale?: string;
}

interface InjectableVolumeData {
  total_filler_cc: number;
  estimated_cost_range?: string;
  zones: InjectableZone[];
  session_plan?: string;
  contraindications?: string[];
  clinical_summary?: string;
  recommendations?: string[];
}

const priorityColor = (p: string) => {
  switch (p) {
    case 'essential': return 'bg-scoring-poor/10 text-scoring-poor';
    case 'recommended': return 'bg-scoring-average/10 text-scoring-average';
    case 'optional': return 'bg-scoring-good/10 text-scoring-good';
    default: return 'bg-muted text-muted-foreground';
  }
};

export const InjectableVolumeCard: React.FC<{ data: Partial<InjectableVolumeData> }> = ({ data }) => {
  const zones = data?.zones || [];
  const contraindications = data?.contraindications || [];
  const recommendations = data?.recommendations || [];

  return (
    <Card variant="minimal">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm">Injectable Volume Plan</CardTitle>
          <div className="text-right space-y-0.5">
            <div>
              <span className="text-2xl font-bold text-foreground">{data?.total_filler_cc ?? 0}</span>
              <span className="text-xs text-muted-foreground ml-1">CCs total</span>
            </div>
            {data?.estimated_cost_range && (
              <p className="text-[10px] text-muted-foreground">{data.estimated_cost_range}</p>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Zones */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Zone Plan</p>
          {zones.map((zone, i) => (
            <div key={zone.zone_id || i} className="p-2 rounded border border-border/50 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">{zone.zone_label}</span>
                <div className="flex items-center gap-1.5">
                  {zone.priority && (
                    <Badge className={`${priorityColor(zone.priority)} border-0 text-[10px] capitalize`}>
                      {zone.priority}
                    </Badge>
                  )}
                  <span className="text-xs font-bold text-foreground">{zone.filler_cc}cc</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-center">
                {zone.filler_type && (
                  <div>
                    <p className="text-[10px] text-muted-foreground">Filler Type</p>
                    <p className="text-xs font-semibold">{zone.filler_type}</p>
                  </div>
                )}
                {zone.injection_depth && (
                  <div>
                    <p className="text-[10px] text-muted-foreground">Depth</p>
                    <p className="text-xs font-semibold">{zone.injection_depth}</p>
                  </div>
                )}
              </div>
              {zone.product_suggestion && (
                <p className="text-[10px] text-muted-foreground">Product: {zone.product_suggestion}</p>
              )}
              {zone.rationale && (
                <p className="text-[10px] text-muted-foreground italic">{zone.rationale}</p>
              )}
            </div>
          ))}
        </div>

        {data?.clinical_summary && (
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1">Summary</p>
            <p className="text-xs text-foreground">{data.clinical_summary}</p>
          </div>
        )}

        {data?.session_plan && (
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1">Session Plan</p>
            <p className="text-xs text-foreground">{data.session_plan}</p>
          </div>
        )}

        {contraindications.length > 0 && (
          <div>
            <p className="text-xs font-medium text-scoring-poor mb-1">Contraindications</p>
            <ul className="space-y-1">
              {contraindications.map((c, i) => (
                <li key={i} className="text-xs text-foreground flex gap-1.5">
                  <span className="text-scoring-poor">⚠</span> {c}
                </li>
              ))}
            </ul>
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
