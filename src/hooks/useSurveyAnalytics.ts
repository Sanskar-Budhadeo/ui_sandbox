import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface SurveyAnalytics {
  totalSurveys: number;
  completedSurveys: number;
  pendingSurveys: number;
  averageRating: number;
  averageNps: number;
  completionRate: number;
  ratingDistribution: { rating: number; count: number }[];
  npsDistribution: { score: number; count: number }[];
  trendData: { date: string; completed: number; avgRating: number }[];
  topFeedback: { question: string; avgRating: number }[];
}

export const useSurveyAnalytics = (clinicId: string, dateRange?: { start: Date; end: Date }) => {
  const [analytics, setAnalytics] = useState<SurveyAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (clinicId) {
      fetchAnalytics();
    }
  }, [clinicId, dateRange?.start, dateRange?.end]);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('patient_surveys')
        .select('*')
        .eq('clinic_id', clinicId);

      if (dateRange?.start) {
        query = query.gte('created_at', dateRange.start.toISOString());
      }
      if (dateRange?.end) {
        query = query.lte('created_at', dateRange.end.toISOString());
      }

      const { data, error } = await query;

      if (error) throw error;

      const surveys = data || [];
      const completed = surveys.filter(s => s.status === 'completed');
      const pending = surveys.filter(s => s.status === 'pending');

      // Calculate averages
      const ratingsWithValues = completed.filter(s => s.overall_rating != null);
      const npsWithValues = completed.filter(s => s.nps_score != null);

      const avgRating = ratingsWithValues.length > 0
        ? ratingsWithValues.reduce((sum, s) => sum + (s.overall_rating || 0), 0) / ratingsWithValues.length
        : 0;

      const avgNps = npsWithValues.length > 0
        ? npsWithValues.reduce((sum, s) => sum + (s.nps_score || 0), 0) / npsWithValues.length
        : 0;

      // Rating distribution (1-5)
      const ratingDistribution = [1, 2, 3, 4, 5].map(rating => ({
        rating,
        count: completed.filter(s => Math.round(s.overall_rating || 0) === rating).length,
      }));

      // NPS distribution (0-10)
      const npsDistribution = Array.from({ length: 11 }, (_, i) => ({
        score: i,
        count: completed.filter(s => s.nps_score === i).length,
      }));

      // Trend data by date (last 30 days)
      const trendMap = new Map<string, { completed: number; totalRating: number; count: number }>();
      completed.forEach(s => {
        const date = new Date(s.submitted_at || s.created_at).toISOString().split('T')[0];
        const existing = trendMap.get(date) || { completed: 0, totalRating: 0, count: 0 };
        existing.completed += 1;
        if (s.overall_rating) {
          existing.totalRating += s.overall_rating;
          existing.count += 1;
        }
        trendMap.set(date, existing);
      });

      const trendData = Array.from(trendMap.entries())
        .map(([date, data]) => ({
          date,
          completed: data.completed,
          avgRating: data.count > 0 ? data.totalRating / data.count : 0,
        }))
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-30);

      setAnalytics({
        totalSurveys: surveys.length,
        completedSurveys: completed.length,
        pendingSurveys: pending.length,
        averageRating: Math.round(avgRating * 10) / 10,
        averageNps: Math.round(avgNps * 10) / 10,
        completionRate: surveys.length > 0 ? Math.round((completed.length / surveys.length) * 100) : 0,
        ratingDistribution,
        npsDistribution,
        trendData,
        topFeedback: [], // Would need question-level analysis
      });
    } catch (error) {
      console.error('Error fetching survey analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  return {
    analytics,
    loading,
    refetch: fetchAnalytics,
  };
};
