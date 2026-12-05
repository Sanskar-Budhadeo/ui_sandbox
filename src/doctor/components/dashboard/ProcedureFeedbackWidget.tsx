import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { Star, TrendingUp, TrendingDown, AlertCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface FeedbackSummary {
  avgSatisfaction: number;
  avgPainLevel: number;
  totalFeedback: number;
  needsAttention: number;
  trend: 'up' | 'down' | 'stable';
}

export const ProcedureFeedbackWidget = () => {
  const { user } = useDoctorAuth();

  const { data: feedbackSummary, isLoading } = useQuery({
    queryKey: ['procedure-feedback-summary', user?.id],
    queryFn: async () => {
      if (!user) return null;

      // Get feedback from last 30 days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const { data: feedback, error } = await supabase
        .from('procedure_session_feedback')
        .select('satisfaction_score, pain_level, requires_attention, submitted_at')
        .eq('doctor_id', user.id)
        .gte('submitted_at', thirtyDaysAgo.toISOString())
        .order('submitted_at', { ascending: false });

      if (error) throw error;

      if (!feedback || feedback.length === 0) {
        return null;
      }

      const totalFeedback = feedback.length;
      const avgSatisfaction = feedback.reduce((sum, f) => sum + (f.satisfaction_score || 0), 0) / totalFeedback;
      const avgPainLevel = feedback.reduce((sum, f) => sum + (f.pain_level || 0), 0) / totalFeedback;
      const needsAttention = feedback.filter(f => f.requires_attention).length;

      // Calculate trend (compare last 15 days vs previous 15 days)
      const fifteenDaysAgo = new Date();
      fifteenDaysAgo.setDate(fifteenDaysAgo.getDate() - 15);

      const recentFeedback = feedback.filter(f => new Date(f.submitted_at) >= fifteenDaysAgo);
      const olderFeedback = feedback.filter(f => new Date(f.submitted_at) < fifteenDaysAgo);

      let trend: 'up' | 'down' | 'stable' = 'stable';
      if (recentFeedback.length > 0 && olderFeedback.length > 0) {
        const recentAvg = recentFeedback.reduce((sum, f) => sum + (f.satisfaction_score || 0), 0) / recentFeedback.length;
        const olderAvg = olderFeedback.reduce((sum, f) => sum + (f.satisfaction_score || 0), 0) / olderFeedback.length;
        
        if (recentAvg > olderAvg + 0.3) trend = 'up';
        else if (recentAvg < olderAvg - 0.3) trend = 'down';
      }

      return {
        avgSatisfaction,
        avgPainLevel,
        totalFeedback,
        needsAttention,
        trend,
      } as FeedbackSummary;
    },
    enabled: !!user,
  });

  if (isLoading) {
    return (
      <Card className="bg-gradient-to-br from-card to-card/50 border-border/50 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Star className="h-5 w-5 text-primary" />
            Patient Feedback
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-40">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!feedbackSummary) {
    return (
      <Card className="bg-gradient-to-br from-card to-card/50 border-border/50 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Star className="h-5 w-5 text-primary" />
            Patient Feedback
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <Star className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-20" />
            <p className="text-sm font-medium text-muted-foreground">
              No feedback collected yet
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Feedback will appear here as patients respond
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-gradient-to-br from-card to-card/50 border-border/50 shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <Star className="h-5 w-5 text-primary" />
          Patient Feedback
        </CardTitle>
        {feedbackSummary.trend === 'up' && (
          <TrendingUp className="h-4 w-4 text-green-600" />
        )}
        {feedbackSummary.trend === 'down' && (
          <TrendingDown className="h-4 w-4 text-red-600" />
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Satisfaction Score - Enhanced */}
        <div className="flex items-center justify-between p-3 rounded-lg bg-primary/5 border border-primary/10">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-primary/10 rounded-lg">
              <Star className="h-4 w-4 text-primary fill-primary" />
            </div>
            <span className="text-sm font-semibold">Satisfaction</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-2xl font-bold text-primary">
              {feedbackSummary.avgSatisfaction.toFixed(1)}
            </span>
            <span className="text-sm text-muted-foreground font-medium">/5</span>
          </div>
        </div>

        {/* Pain Level - Enhanced */}
        <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50">
          <span className="text-sm font-semibold">Avg. Pain Level</span>
          <Badge 
            className="text-sm px-3 py-1"
            variant={feedbackSummary.avgPainLevel < 3 ? 'default' : feedbackSummary.avgPainLevel < 6 ? 'secondary' : 'destructive'}
          >
            {feedbackSummary.avgPainLevel.toFixed(1)}/10
          </Badge>
        </div>

        {/* Needs Attention - Enhanced */}
        {feedbackSummary.needsAttention > 0 && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800">
            <div className="p-1.5 bg-amber-100 dark:bg-amber-900/30 rounded-lg">
              <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>
            <span className="text-sm font-semibold text-amber-900 dark:text-amber-100">
              {feedbackSummary.needsAttention} need{feedbackSummary.needsAttention === 1 ? 's' : ''} attention
            </span>
          </div>
        )}

        {/* Total Feedback - Enhanced */}
        <div className="pt-3 border-t border-border/50">
          <p className="text-xs text-muted-foreground text-center font-medium">
            Based on {feedbackSummary.totalFeedback} response{feedbackSummary.totalFeedback !== 1 ? 's' : ''} • Last 30 days
          </p>
        </div>
      </CardContent>
    </Card>
  );
};
