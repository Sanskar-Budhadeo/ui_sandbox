import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { getScoringTextColor, getScoringBgColor, getScoringLabel } from '@/components/ui/scoring-colors';
import { TrendingUp, CheckCircle2, Plus, X, Loader2, GitBranch } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface ComparisonEntry {
  id: string;
  created_at: string;
  improvement_score: number | null;
  comparison_summary: string | null;
  recommendations: string[] | null;
  key_changes: string[] | null;
  analysis_type: string;
}

interface RecommendationJourneyProps {
  patientId: string;
  doctorId: string;
  analysisType?: string;
  className?: string;
}

export const RecommendationJourney: React.FC<RecommendationJourneyProps> = ({
  patientId,
  doctorId,
  analysisType,
  className
}) => {
  const [comparisons, setComparisons] = useState<ComparisonEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadComparisons();
  }, [patientId, doctorId, analysisType]);

  const loadComparisons = async () => {
    try {
      setLoading(true);
      let query = supabase
        .from('ai_analysis_comparisons')
        .select('id, created_at, improvement_score, comparison_summary, recommendations, key_changes, analysis_type')
        .eq('patient_id', patientId)
        .eq('doctor_id', doctorId)
        .order('created_at', { ascending: true });

      if (analysisType) {
        query = query.eq('analysis_type', analysisType);
      }

      const { data, error } = await query;
      if (error) throw error;
      setComparisons(data || []);
    } catch (error) {
      console.error('Error loading comparisons:', error);
    } finally {
      setLoading(false);
    }
  };

  // Derive progressive recommendation changes
  const deriveChanges = (current: ComparisonEntry, previous?: ComparisonEntry) => {
    const currentRecs = current.recommendations || [];
    const previousRecs = previous?.recommendations || [];

    const continued = currentRecs.filter(r =>
      previousRecs.some(pr => pr.toLowerCase().includes(r.toLowerCase().slice(0, 20)) || r.toLowerCase().includes(pr.toLowerCase().slice(0, 20)))
    );
    const added = currentRecs.filter(r => !continued.includes(r));
    const dropped = previousRecs.filter(pr =>
      !currentRecs.some(cr => cr.toLowerCase().includes(pr.toLowerCase().slice(0, 20)) || pr.toLowerCase().includes(cr.toLowerCase().slice(0, 20)))
    );

    return { continued, added, dropped };
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (comparisons.length === 0) {
    return (
      <Card className={className}>
        <CardContent className="py-8 text-center">
          <GitBranch className="w-8 h-8 mx-auto mb-3 text-muted-foreground/40" />
          <p className="text-muted-foreground text-sm">
            No comparison history yet. Generate at least 2 comparisons to see the recommendation journey.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <GitBranch className="w-4 h-4 text-primary" />
          Recommendation Journey
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="relative">
          {/* Vertical timeline line */}
          <div className="absolute left-5 top-0 bottom-0 w-0.5 bg-border" />

          <div className="space-y-0">
            {comparisons.map((comparison, index) => {
              const prevComparison = index > 0 ? comparisons[index - 1] : undefined;
              const changes = deriveChanges(comparison, prevComparison);
              const score = comparison.improvement_score || 0;
              const scoreColor = getScoringTextColor(Math.min(100, Math.max(0, score)));
              const scoreBg = getScoringBgColor(Math.min(100, Math.max(0, score)));

              return (
                <motion.div
                  key={comparison.id}
                  className="relative pl-14 pb-8 last:pb-0"
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1, duration: 0.4 }}
                >
                  {/* Timeline dot */}
                  <div className={cn(
                    'absolute left-3 w-5 h-5 rounded-full border-2 border-background',
                    scoreBg
                  )} />

                  {/* Improvement delta connector */}
                  {index > 0 && (
                    <div className="absolute left-12 -top-4 flex items-center gap-1.5">
                      <TrendingUp className={cn('w-3 h-3', scoreColor)} />
                      <span className={cn('text-xs font-semibold', scoreColor)}>
                        {score > 0 ? '+' : ''}{score}% improvement
                      </span>
                    </div>
                  )}

                  {/* Session card */}
                  <div className="rounded-xl border border-border bg-card p-4">
                    {/* Header */}
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {index === 0 ? 'Baseline Comparison' : `Session ${index + 1}`}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(comparison.created_at), 'MMM d, yyyy')}
                        </span>
                      </div>
                      {index > 0 && (
                        <span className={cn(
                          'text-xs font-semibold px-2 py-0.5 rounded-full',
                          `${scoreBg}/15`, scoreColor
                        )}>
                          {getScoringLabel(Math.min(100, Math.max(0, score)))}
                        </span>
                      )}
                    </div>

                    {/* Summary */}
                    {comparison.comparison_summary && (
                      <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                        {comparison.comparison_summary}
                      </p>
                    )}

                    {/* Progressive Changes */}
                    {index > 0 && (
                      <div className="space-y-2">
                        {changes.continued.length > 0 && (
                          <div className="flex items-start gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 text-scoring-good flex-shrink-0" />
                            <div className="text-xs text-muted-foreground">
                              <span className="font-medium text-foreground">Continued: </span>
                              {changes.continued.slice(0, 3).join(', ')}
                              {changes.continued.length > 3 && ` +${changes.continued.length - 3} more`}
                            </div>
                          </div>
                        )}
                        {changes.added.length > 0 && (
                          <div className="flex items-start gap-2">
                            <Plus className="w-3.5 h-3.5 mt-0.5 text-scoring-excellent flex-shrink-0" />
                            <div className="text-xs text-muted-foreground">
                              <span className="font-medium text-foreground">Added: </span>
                              {changes.added.slice(0, 3).join(', ')}
                              {changes.added.length > 3 && ` +${changes.added.length - 3} more`}
                            </div>
                          </div>
                        )}
                        {changes.dropped.length > 0 && (
                          <div className="flex items-start gap-2">
                            <X className="w-3.5 h-3.5 mt-0.5 text-scoring-poor flex-shrink-0" />
                            <div className="text-xs text-muted-foreground">
                              <span className="font-medium text-foreground">Dropped: </span>
                              {changes.dropped.slice(0, 3).join(', ')}
                              {changes.dropped.length > 3 && ` +${changes.dropped.length - 3} more`}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Initial recommendations for first entry */}
                    {index === 0 && (comparison.recommendations?.length ?? 0) > 0 && (
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 text-primary flex-shrink-0" />
                        <div className="text-xs text-muted-foreground">
                          <span className="font-medium text-foreground">Initial: </span>
                          {comparison.recommendations!.slice(0, 3).join(', ')}
                          {comparison.recommendations!.length > 3 && ` +${comparison.recommendations!.length - 3} more`}
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
