import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { TrendingUp, TrendingDown, AlertCircle, CheckCircle, RefreshCw, GitBranch } from 'lucide-react';
import { SafeMarkdown } from '@/components/ui/SafeMarkdown';
import { cn } from '@/lib/utils';
import { getScoringTextColor, getScoringBgColor } from '@/components/ui/scoring-colors';
import { RecommendationJourney } from './comparison/RecommendationJourney';

interface ComparisonResultsCardProps {
  comparisonData: any;
  onRefineTraintment?: () => void;
  isLoading?: boolean;
  patientId?: string;
  doctorId?: string;
}

export const ComparisonResultsCard: React.FC<ComparisonResultsCardProps> = ({
  comparisonData,
  onRefineTraintment,
  isLoading = false,
  patientId,
  doctorId
}) => {
  const [showJourney, setShowJourney] = useState(false);

  const formatFieldName = (text: string) => {
    return text
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (char) => char.toUpperCase())
      .replace(/overall/gi, 'Overall')
      .replace(/signs/gi, 'Signs');
  };
  const getImprovementIcon = (score: number) => {
    if (score > 0) return <TrendingUp className="h-4 w-4 text-scoring-excellent" />;
    if (score < 0) return <TrendingDown className="h-4 w-4 text-scoring-poor" />;
    return <AlertCircle className="h-4 w-4 text-scoring-neutral" />;
  };

  const getImprovementBadge = (score: number) => {
    const textColor = getScoringTextColor(Math.min(100, Math.max(0, score)));
    const bgColor = getScoringBgColor(Math.min(100, Math.max(0, score)));
    const label = score >= 70 ? 'Excellent Progress' : score >= 50 ? 'Good Progress' : score >= 30 ? 'Moderate Progress' : score >= 10 ? 'Minimal Progress' : 'Needs Attention';
    return <Badge className={cn(`${bgColor}/15`, textColor, 'border', `${bgColor}/30`)}>{label}</Badge>;
  };

  const improvementScore = comparisonData?.improvement_score || 0;

  return (
    <Card className="mb-6">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <CardTitle className="text-lg font-semibold">AI Comparison Results</CardTitle>
        <div className="flex items-center gap-3">
          {getImprovementBadge(improvementScore)}
          <CheckCircle className="h-5 w-5 text-scoring-excellent" />
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Improvement Score */}
        <div className={cn(
          'flex items-center justify-between p-4 rounded-lg border',
          `${getScoringBgColor(Math.min(100, Math.max(0, improvementScore)))}/10`,
          `border-${getScoringBgColor(Math.min(100, Math.max(0, improvementScore)))}/20`
        )}>
          <div className="flex items-center gap-3">
            {getImprovementIcon(improvementScore)}
            <div>
              <h3 className="font-medium text-foreground">Overall Improvement</h3>
              <p className="text-sm text-muted-foreground">Based on comprehensive analysis</p>
            </div>
          </div>
          <div className="text-right">
            <div className={cn('text-2xl font-bold', getScoringTextColor(Math.min(100, Math.max(0, improvementScore))))}>{improvementScore}%</div>
            <div className="text-xs text-muted-foreground">
              Confidence: {comparisonData?.comparison_confidence || 0}%
            </div>
          </div>
        </div>

        {/* Summary */}
        <div>
          <h4 className="font-medium mb-2">Analysis Summary</h4>
          <p className="text-gray-700 text-sm leading-relaxed">
            {comparisonData?.comparison_summary || 'No summary available'}
          </p>
        </div>

        {/* Key Changes */}
        {comparisonData?.key_changes && comparisonData.key_changes.length > 0 && (
          <div>
            <h4 className="font-medium mb-2 text-foreground">Key Changes Identified</h4>
            <ul className="space-y-1">
              {comparisonData.key_changes.map((change: string, index: number) => {
                const isImprovement = change.toLowerCase().includes('improv') || change.toLowerCase().includes('better') || change.toLowerCase().includes('reduc');
                const isDecline = change.toLowerCase().includes('worsen') || change.toLowerCase().includes('increas') || change.toLowerCase().includes('declin');
                return (
                  <li key={index} className="text-sm flex items-start gap-2">
                    <span className={cn(
                      'mt-1',
                      isImprovement ? 'text-scoring-excellent' : isDecline ? 'text-scoring-poor' : 'text-muted-foreground'
                    )}>
                      {isImprovement ? '↑' : isDecline ? '↓' : '•'}
                    </span>
                    <SafeMarkdown 
                      content={formatFieldName(change)}
                      className="prose prose-sm max-w-none"
                    />
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Treatment Effectiveness */}
        {comparisonData?.treatment_effectiveness && (
          <div>
            <h4 className="font-medium mb-2">Treatment Effectiveness</h4>
            <SafeMarkdown 
              content={
                typeof comparisonData.treatment_effectiveness === 'string' 
                  ? comparisonData.treatment_effectiveness 
                  : 'Treatment effectiveness analysis not available'
              }
              className="text-sm text-gray-700 prose prose-sm max-w-none"
            />
          </div>
        )}

        {/* Recommendations */}
        {comparisonData?.recommendations && comparisonData.recommendations.length > 0 && (
          <div>
            <h4 className="font-medium mb-2">AI Recommendations</h4>
            <ul className="space-y-1">
              {comparisonData.recommendations.map((rec: string, index: number) => (
                <li key={index} className="text-sm text-gray-700 flex items-start gap-2">
                  <span className="text-blue-500 mt-1">→</span>
                  {rec}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Next Steps */}
        {comparisonData?.next_steps && comparisonData.next_steps.length > 0 && (
          <div>
            <h4 className="font-medium mb-2">Recommended Next Steps</h4>
            <ul className="space-y-1">
              {comparisonData.next_steps.map((step: string, index: number) => (
                <li key={index} className="text-sm text-gray-700 flex items-start gap-2">
                  <span className="text-green-500 mt-1">✓</span>
                  {step}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Journey Button */}
        {patientId && doctorId && (
          <div className="pt-4 border-t border-border">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowJourney(!showJourney)}
              className="w-full mb-3"
            >
              <GitBranch className="h-4 w-4 mr-2" />
              {showJourney ? 'Hide' : 'View'} Recommendation Journey
            </Button>
            {showJourney && (
              <RecommendationJourney
                patientId={patientId}
                doctorId={doctorId}
                analysisType={comparisonData?.analysis_type}
              />
            )}
          </div>
        )}

        {/* Refine Treatment Button */}
        {onRefineTraintment && (
          <div className="pt-4 border-t border-border">
            <Button 
              onClick={onRefineTraintment}
              disabled={isLoading}
              className="w-full"
              variant="default"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Generating Refined Treatment...
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Refine Treatment Plan Based on Analysis
                </>
              )}
            </Button>
            <p className="text-xs text-muted-foreground mt-2 text-center">
              Generate an optimized treatment plan based on this comparison analysis
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};