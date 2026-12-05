import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Calendar, Target, AlertCircle, CheckCircle2 } from 'lucide-react';

interface TreatmentTimelineEvent {
  week: number;
  action: string;
  expected_outcome: string;
  focus: 'hydration' | 'strength' | 'growth' | 'scalp_health';
}

interface LifestyleRecommendation {
  category: 'Diet' | 'Stress Management' | 'Styling Habits' | 'Environmental Protection';
  recommendation: string;
  reason: string;
}

interface TreatmentProtocolCardProps {
  treatmentTimeline?: TreatmentTimelineEvent[];
  lifestyleRecommendations?: LifestyleRecommendation[];
  regionRecommendations?: {
    [key: string]: string[];
  };
}

export const TreatmentProtocolCard: React.FC<TreatmentProtocolCardProps> = ({
  treatmentTimeline,
  lifestyleRecommendations,
  regionRecommendations
}) => {
  const getFocusColor = (focus: string) => {
    switch (focus) {
      case 'hydration': return 'bg-category-cosmetic-light text-category-cosmetic border-category-cosmetic/20';
      case 'strength': return 'bg-scoring-good text-scoring-good border-scoring-good/20';
      case 'growth': return 'bg-category-medicine-light text-category-medicine border-category-medicine/20';
      case 'scalp_health': return 'bg-category-hair-light text-category-hair border-category-hair/20';
      default: return 'bg-muted text-muted-foreground border-border';
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'Diet': return '🥗';
      case 'Stress Management': return '🧘';
      case 'Styling Habits': return '💇';
      case 'Environmental Protection': return '🛡️';
      default: return '📋';
    }
  };

  return (
    <Card className="card-minimal">
      <CardHeader className="bg-category-hair-light border-b border-category-hair/20">
        <CardTitle className="text-xl text-category-hair flex items-center gap-2">
          <Target className="h-5 w-5" />
          Treatment Protocol & Recommendations
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6 space-y-6">
        {/* Treatment Timeline */}
        {treatmentTimeline && treatmentTimeline.length > 0 && (
          <div>
            <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Treatment Timeline
            </h3>
            <div className="space-y-4">
              {treatmentTimeline.map((event, index) => (
                <div key={index} className="relative pl-8 border-l border-border last:border-l-0">
                  <div className="absolute -left-2 top-0 w-4 h-4 bg-background border-2 border-category-hair rounded-full"></div>
                  <div className="bg-muted/50 p-4 rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium text-foreground">Week {event.week}</span>
                      <Badge className={getFocusColor(event.focus)} variant="outline">
                        {event.focus.replace('_', ' ')}
                      </Badge>
                    </div>
                    <h4 className="font-medium text-foreground mb-1">{event.action}</h4>
                    <p className="text-sm text-muted-foreground">{event.expected_outcome}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Regional Recommendations */}
        {regionRecommendations && Object.keys(regionRecommendations).length > 0 && (
          <div>
            <h3 className="font-semibold text-foreground mb-4">Region-Specific Recommendations</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Object.entries(regionRecommendations).map(([region, recommendations]) => (
                <div key={region} className="p-4 bg-category-cosmetic-light rounded-lg border border-category-cosmetic/20">
                  <h4 className="font-medium text-category-cosmetic mb-2 capitalize">
                    {region.replace('_', ' ')} Region
                  </h4>
                  <ul className="space-y-1">
                    {recommendations.slice(0, 3).map((recommendation, index) => (
                      <li key={index} className="text-sm text-category-cosmetic flex items-start gap-2">
                        <CheckCircle2 className="h-3 w-3 mt-0.5 text-category-cosmetic flex-shrink-0" />
                        {recommendation}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Lifestyle Recommendations */}
        {lifestyleRecommendations && lifestyleRecommendations.length > 0 && (
          <div>
            <h3 className="font-semibold text-foreground mb-4">Lifestyle Recommendations</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {lifestyleRecommendations.map((recommendation, index) => (
                <div key={index} className="p-4 bg-category-skin-light rounded-lg border border-category-skin/20">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-lg">{getCategoryIcon(recommendation.category)}</span>
                    <h4 className="font-medium text-category-skin">{recommendation.category}</h4>
                  </div>
                  <p className="text-sm text-foreground mb-2">{recommendation.recommendation}</p>
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-3 w-3 mt-0.5 text-muted-foreground flex-shrink-0" />
                    <p className="text-xs text-muted-foreground">{recommendation.reason}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};