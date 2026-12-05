import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { 
  TrendingUp, 
  TrendingDown, 
  Minus,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Info,
  ArrowRight,
  Images
} from 'lucide-react';
import { ComparisonData } from '@/hooks/useComparisonAnalysis';
import { ImageComparisonModal } from '../ImageComparisonModal';

interface TreatmentProgressComparisonProps {
  comparisonData: ComparisonData;
}

export const TreatmentProgressComparison: React.FC<TreatmentProgressComparisonProps> = ({ 
  comparisonData 
}) => {
  const [showImageModal, setShowImageModal] = useState(false);

  if (!comparisonData) {
    return (
      <div className="p-8 text-center">
        <p className="text-muted-foreground">No comparison data available</p>
      </div>
    );
  }

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'improved':
        return <TrendingUp className="w-4 h-4 text-scoring-excellent" />;
      case 'worsened':
        return <TrendingDown className="w-4 h-4 text-scoring-critical" />;
      default:
        return <Minus className="w-4 h-4 text-scoring-average" />;
    }
  };

  const getTrendBadgeVariant = (trend: string) => {
    switch (trend) {
      case 'improved':
        return 'default';
      case 'worsened':
        return 'destructive';
      default:
        return 'secondary';
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 85) return 'text-scoring-excellent';
    if (score >= 70) return 'text-scoring-good';
    if (score >= 50) return 'text-scoring-average';
    if (score >= 30) return 'text-scoring-poor';
    return 'text-scoring-critical';
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const calculateDaysElapsed = () => {
    if (!comparisonData.visual_changes?.baseline_date || !comparisonData.visual_changes?.followup_date) {
      return null;
    }
    const baseline = new Date(comparisonData.visual_changes.baseline_date);
    const followup = new Date(comparisonData.visual_changes.followup_date);
    const diffTime = Math.abs(followup.getTime() - baseline.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const daysElapsed = calculateDaysElapsed();

  return (
    <div className="space-y-6 print:space-y-4">
      {/* Header with Overall Score */}
      <Card className="border-primary/20">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <div className="flex items-center justify-between mb-2">
                <CardTitle className="text-2xl font-bold">
                  Progress Comparison Analysis
                </CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowImageModal(true)}
                  className="gap-2"
                >
                  <Images className="w-4 h-4" />
                  View Image Comparison
                </Button>
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="w-4 h-4" />
                {comparisonData.visual_changes?.baseline_date && comparisonData.visual_changes?.followup_date && (
                  <span>
                    {formatDate(comparisonData.visual_changes.baseline_date)} 
                    <ArrowRight className="w-3 h-3 inline mx-1" />
                    {formatDate(comparisonData.visual_changes.followup_date)}
                    {daysElapsed && ` (${daysElapsed} days)`}
                  </span>
                )}
              </div>
            </div>
            <div className="text-center">
              <div className={`text-4xl font-bold ${getScoreColor(comparisonData.improvement_score)}`}>
                {comparisonData.improvement_score}
              </div>
              <div className="text-sm text-muted-foreground mt-1">
                Improvement Score
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Progress value={comparisonData.improvement_score} className="h-3" />
          <div className="flex items-center justify-between mt-3">
            <Badge variant="outline">
              Confidence: {comparisonData.comparison_confidence}%
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* AI Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Info className="w-5 h-5 text-primary" />
            AI-Generated Summary
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-foreground leading-relaxed">
            {comparisonData.comparison_summary}
          </p>
          <div className="p-4 bg-primary/5 rounded-lg border border-primary/10">
            <h4 className="font-semibold text-sm mb-2">Treatment Effectiveness</h4>
            {typeof comparisonData.treatment_effectiveness === 'string' ? (
              <p className="text-sm text-muted-foreground">
                {comparisonData.treatment_effectiveness}
              </p>
            ) : comparisonData.treatment_effectiveness && typeof comparisonData.treatment_effectiveness === 'object' ? (
              <div className="space-y-3">
                {(comparisonData.treatment_effectiveness as any).patient_summary && (
                  <div>
                    <p className="text-xs font-semibold text-foreground mb-1">Patient Summary:</p>
                    <p className="text-sm text-muted-foreground">
                      {(comparisonData.treatment_effectiveness as any).patient_summary}
                    </p>
                  </div>
                )}
                {(comparisonData.treatment_effectiveness as any).doctor_notes && (
                  <div>
                    <p className="text-xs font-semibold text-foreground mb-1">Doctor Notes:</p>
                    <p className="text-sm text-muted-foreground">
                      {(comparisonData.treatment_effectiveness as any).doctor_notes}
                    </p>
                  </div>
                )}
                {(comparisonData.treatment_effectiveness as any).plan_steps && 
                 Array.isArray((comparisonData.treatment_effectiveness as any).plan_steps) && (
                  <div>
                    <p className="text-xs font-semibold text-foreground mb-1">Treatment Steps:</p>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      {(comparisonData.treatment_effectiveness as any).plan_steps.map((step: any, index: number) => (
                        <li key={index}>• {typeof step === 'string' ? step : step.step_name || JSON.stringify(step)}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No treatment effectiveness data available</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Regional Analysis */}
      {comparisonData.detailed_metrics && Object.keys(comparisonData.detailed_metrics).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Regional Analysis</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Object.entries(comparisonData.detailed_metrics).map(([region, data]: [string, any]) => {
                if (!data?.ai_insights) return null;
                const insights = data.ai_insights;
                
                return (
                  <Card key={region} className="border-muted">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base capitalize">
                          {region.replace('_', ' ')}
                        </CardTitle>
                        <Badge variant={getTrendBadgeVariant(insights.trend)}>
                          {getTrendIcon(insights.trend)}
                          <span className="ml-1 capitalize">{insights.trend}</span>
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <p className="text-muted-foreground mb-1">Texture</p>
                          <p className="font-medium">
                            {insights.baseline?.texture || 'N/A'} → {insights.followup?.texture || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground mb-1">Pigmentation</p>
                          <p className="font-medium">
                            {insights.baseline?.pigmentation || 'N/A'} → {insights.followup?.pigmentation || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground mb-1">Hydration</p>
                          <p className="font-medium">
                            {insights.baseline?.hydration || 'N/A'} → {insights.followup?.hydration || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground mb-1">Severity</p>
                          <p className="font-medium">
                            {insights.baseline?.severity || 'N/A'} → {insights.followup?.severity || 'N/A'}
                          </p>
                        </div>
                      </div>
                      
                      {insights.clinical_notes && (
                        <div className="pt-2 border-t">
                          <p className="text-xs text-muted-foreground">
                            {insights.clinical_notes}
                          </p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Key Changes */}
      {comparisonData.key_changes && comparisonData.key_changes.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-scoring-excellent" />
              Key Changes Detected
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {comparisonData.key_changes.map((change, index) => (
                <li key={index} className="flex items-start gap-2">
                  <span className="text-scoring-excellent mt-1">•</span>
                  <span className="text-sm text-foreground">{change}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Clinical Recommendations */}
      {comparisonData.recommendations && comparisonData.recommendations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-primary" />
              Clinical Recommendations
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {comparisonData.recommendations.map((recommendation, index) => (
                <li key={index} className="flex items-start gap-2">
                  <span className="text-primary mt-1">→</span>
                  <span className="text-sm text-foreground">{recommendation}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Next Steps */}
      {comparisonData.next_steps && comparisonData.next_steps.length > 0 && (
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ArrowRight className="w-5 h-5 text-primary" />
              Next Steps
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {comparisonData.next_steps.map((step, index) => (
                <li key={index} className="flex items-start gap-2">
                  <span className="text-primary font-bold mt-1">{index + 1}.</span>
                  <span className="text-sm text-foreground font-medium">{step}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Image Comparison Modal */}
      <ImageComparisonModal
        open={showImageModal}
        onOpenChange={setShowImageModal}
        visualChanges={comparisonData.visual_changes}
      />
    </div>
  );
};
