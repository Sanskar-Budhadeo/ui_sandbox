import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface HealthScore {
  category: string;
  score: number;
  previousScore: number | null;
  trend: 'up' | 'down' | 'stable';
  lastUpdated: string;
}

export interface TimelineEvent {
  id: string;
  type: 'appointment' | 'scan' | 'prescription' | 'procedure' | 'analysis' | 'diet';
  title: string;
  description: string;
  date: string;
  status: string;
  scoreChange?: number;
  metadata?: Record<string, any>;
}

export interface ChartDataPoint {
  date: string;
  skin: number | null;
  hair: number | null;
  overall: number | null;
}

export interface Milestone {
  id: string;
  title: string;
  description: string;
  progress: number;
  target: number;
  completed: boolean;
  icon: string;
}

export interface VisitSummary {
  id: string;
  date: string;
  doctorName: string;
  clinicName: string;
  type: string;
  score?: number;
  notes?: string;
}

export const usePatientJourneyData = () => {
  const { user } = useAuth();

  const { data: healthScores, isLoading: scoresLoading } = useQuery({
    queryKey: ["patientHealthScores", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const [skinResult, hairResult] = await Promise.all([
        supabase
          .from('skin_analysis')
          .select('overall_health_score, created_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(2),
        supabase
          .from('hair_analysis')
          .select('overall_health_score, created_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(2)
      ]);

      const scores: HealthScore[] = [];

      // Skin score
      const skinData = skinResult.data || [];
      if (skinData.length > 0) {
        const current = skinData[0]?.overall_health_score || 0;
        const previous = skinData[1]?.overall_health_score || null;
        scores.push({
          category: 'Skin Health',
          score: current,
          previousScore: previous,
          trend: previous ? (current > previous ? 'up' : current < previous ? 'down' : 'stable') : 'stable',
          lastUpdated: skinData[0]?.created_at || new Date().toISOString()
        });
      }

      // Hair score
      const hairData = hairResult.data || [];
      if (hairData.length > 0) {
        const current = hairData[0]?.overall_health_score || 0;
        const previous = hairData[1]?.overall_health_score || null;
        scores.push({
          category: 'Hair Health',
          score: current,
          previousScore: previous,
          trend: previous ? (current > previous ? 'up' : current < previous ? 'down' : 'stable') : 'stable',
          lastUpdated: hairData[0]?.created_at || new Date().toISOString()
        });
      }

      // Calculate overall
      if (scores.length > 0) {
        const avgScore = Math.round(scores.reduce((acc, s) => acc + s.score, 0) / scores.length);
        const avgPrevious = scores.filter(s => s.previousScore !== null).length > 0
          ? Math.round(scores.filter(s => s.previousScore !== null).reduce((acc, s) => acc + (s.previousScore || 0), 0) / scores.filter(s => s.previousScore !== null).length)
          : null;
        scores.unshift({
          category: 'Overall Health',
          score: avgScore,
          previousScore: avgPrevious,
          trend: avgPrevious ? (avgScore > avgPrevious ? 'up' : avgScore < avgPrevious ? 'down' : 'stable') : 'stable',
          lastUpdated: new Date().toISOString()
        });
      }

      return scores;
    },
    enabled: !!user?.id
  });

  const { data: timelineEvents, isLoading: timelineLoading } = useQuery({
    queryKey: ["patientTimeline", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const [scansResult, skinResult, hairResult, dietMealsResult, dietLabelsResult] = await Promise.all([
        supabase
          .from('scans')
          .select('id, product_name, product_category, created_at, image_url')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(20),
        supabase
          .from('skin_analysis')
          .select('id, overall_health_score, skin_type, created_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(10),
        supabase
          .from('hair_analysis')
          .select('id, overall_health_score, hair_type, created_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(10),
        supabase
          .from('diet_meals')
          .select('id, name, total_kcal, optimal_verdict, created_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(20),
        supabase
          .from('diet_label_scans')
          .select('id, product, brand, health_score, created_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(20),
      ]);

      const events: TimelineEvent[] = [];

      // Add scans
      (scansResult.data || []).forEach(scan => {
        events.push({
          id: scan.id,
          type: 'scan',
          title: `Product Scan: ${scan.product_name || 'Unknown Product'}`,
          description: `Scanned a ${scan.product_category || 'product'}`,
          date: scan.created_at,
          status: 'completed',
          metadata: { category: scan.product_category }
        });
      });

      // Add skin analyses
      (skinResult.data || []).forEach(analysis => {
        events.push({
          id: analysis.id,
          type: 'analysis',
          title: 'Skin Analysis',
          description: `Skin type: ${analysis.skin_type || 'Unknown'}`,
          date: analysis.created_at,
          status: 'completed',
          scoreChange: analysis.overall_health_score,
          metadata: { analysisType: 'skin', score: analysis.overall_health_score }
        });
      });

      // Add hair analyses
      (hairResult.data || []).forEach(analysis => {
        events.push({
          id: analysis.id,
          type: 'analysis',
          title: 'Hair Analysis',
          description: `Hair type: ${analysis.hair_type || 'Unknown'}`,
          date: analysis.created_at,
          status: 'completed',
          scoreChange: analysis.overall_health_score,
          metadata: { analysisType: 'hair', score: analysis.overall_health_score }
        });
      });

      // Add diet meals
      (dietMealsResult.data || []).forEach((meal: any) => {
        events.push({
          id: `diet-meal-${meal.id}`,
          type: 'diet',
          title: `Meal Logged: ${meal.name || 'Meal'}`,
          description: `${Math.round(meal.total_kcal || 0)} kcal${meal.optimal_verdict ? ` · ${meal.optimal_verdict}` : ''}`,
          date: meal.created_at,
          status: 'completed',
          metadata: { source: 'meal' }
        });
      });

      // Add diet label scans
      (dietLabelsResult.data || []).forEach((label: any) => {
        events.push({
          id: `diet-label-${label.id}`,
          type: 'diet',
          title: `Label Scan: ${label.product || 'Product'}`,
          description: label.brand
            ? `${label.brand}${label.health_score != null ? ` · Health score ${label.health_score}` : ''}`
            : (label.health_score != null ? `Health score ${label.health_score}` : 'Nutrition label scanned'),
          date: label.created_at,
          status: 'completed',
          scoreChange: label.health_score ?? undefined,
          metadata: { source: 'label' }
        });
      });

      // Sort by date
      return events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    },
    enabled: !!user?.id
  });

  const { data: chartData, isLoading: chartLoading } = useQuery({
    queryKey: ["patientChartData", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const sixMonthsAgo = new Date();
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

      const [skinResult, hairResult] = await Promise.all([
        supabase
          .from('skin_analysis')
          .select('overall_health_score, created_at')
          .eq('user_id', user.id)
          .gte('created_at', sixMonthsAgo.toISOString())
          .order('created_at', { ascending: true }),
        supabase
          .from('hair_analysis')
          .select('overall_health_score, created_at')
          .eq('user_id', user.id)
          .gte('created_at', sixMonthsAgo.toISOString())
          .order('created_at', { ascending: true })
      ]);

      // Group by month
      const monthlyData: Record<string, ChartDataPoint> = {};

      (skinResult.data || []).forEach(item => {
        const month = new Date(item.created_at).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
        if (!monthlyData[month]) {
          monthlyData[month] = { date: month, skin: null, hair: null, overall: null };
        }
        monthlyData[month].skin = item.overall_health_score;
      });

      (hairResult.data || []).forEach(item => {
        const month = new Date(item.created_at).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
        if (!monthlyData[month]) {
          monthlyData[month] = { date: month, skin: null, hair: null, overall: null };
        }
        monthlyData[month].hair = item.overall_health_score;
      });

      // Calculate overall for each month
      Object.values(monthlyData).forEach(point => {
        const scores = [point.skin, point.hair].filter(s => s !== null) as number[];
        if (scores.length > 0) {
          point.overall = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
        }
      });

      return Object.values(monthlyData);
    },
    enabled: !!user?.id
  });

  const { data: milestones, isLoading: milestonesLoading } = useQuery({
    queryKey: ["patientMilestones", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const [scansCount, skinCount, hairCount, latestSkin, latestHair] = await Promise.all([
        supabase.from('scans').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('skin_analysis').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('hair_analysis').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('skin_analysis').select('overall_health_score').eq('user_id', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
        supabase.from('hair_analysis').select('overall_health_score').eq('user_id', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle()
      ]);

      const milestones: Milestone[] = [
        {
          id: '1',
          title: 'First Scan',
          description: 'Complete your first product scan',
          progress: Math.min(scansCount.count || 0, 1),
          target: 1,
          completed: (scansCount.count || 0) >= 1,
          icon: 'scan'
        },
        {
          id: '2',
          title: 'Product Explorer',
          description: 'Scan 10 products',
          progress: Math.min(scansCount.count || 0, 10),
          target: 10,
          completed: (scansCount.count || 0) >= 10,
          icon: 'package'
        },
        {
          id: '3',
          title: 'Skin Check',
          description: 'Complete a skin analysis',
          progress: Math.min(skinCount.count || 0, 1),
          target: 1,
          completed: (skinCount.count || 0) >= 1,
          icon: 'sparkles'
        },
        {
          id: '4',
          title: 'Hair Check',
          description: 'Complete a hair analysis',
          progress: Math.min(hairCount.count || 0, 1),
          target: 1,
          completed: (hairCount.count || 0) >= 1,
          icon: 'wind'
        },
        {
          id: '5',
          title: 'Healthy Skin',
          description: 'Achieve 80% skin health score',
          progress: latestSkin.data?.overall_health_score || 0,
          target: 80,
          completed: (latestSkin.data?.overall_health_score || 0) >= 80,
          icon: 'heart'
        },
        {
          id: '6',
          title: 'Healthy Hair',
          description: 'Achieve 80% hair health score',
          progress: latestHair.data?.overall_health_score || 0,
          target: 80,
          completed: (latestHair.data?.overall_health_score || 0) >= 80,
          icon: 'trophy'
        }
      ];

      return milestones;
    },
    enabled: !!user?.id
  });

  const { data: visitHistory, isLoading: visitsLoading } = useQuery({
    queryKey: ["patientVisits", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      // Get skin and hair analyses as "visits"
      const [skinResult, hairResult] = await Promise.all([
        supabase
          .from('skin_analysis')
          .select('id, overall_health_score, skin_type, created_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(5),
        supabase
          .from('hair_analysis')
          .select('id, overall_health_score, hair_type, created_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(5)
      ]);

      const visits: VisitSummary[] = [];

      (skinResult.data || []).forEach(analysis => {
        visits.push({
          id: analysis.id,
          date: analysis.created_at,
          doctorName: 'Self Analysis',
          clinicName: 'Medikno App',
          type: 'Skin Analysis',
          score: analysis.overall_health_score,
          notes: `Skin type: ${analysis.skin_type || 'Unknown'}`
        });
      });

      (hairResult.data || []).forEach(analysis => {
        visits.push({
          id: analysis.id,
          date: analysis.created_at,
          doctorName: 'Self Analysis',
          clinicName: 'Medikno App',
          type: 'Hair Analysis',
          score: analysis.overall_health_score,
          notes: `Hair type: ${analysis.hair_type || 'Unknown'}`
        });
      });

      return visits.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 5);
    },
    enabled: !!user?.id
  });

  return {
    healthScores: healthScores || [],
    timelineEvents: timelineEvents || [],
    chartData: chartData || [],
    milestones: milestones || [],
    visitHistory: visitHistory || [],
    isLoading: scoresLoading || timelineLoading || chartLoading || milestonesLoading || visitsLoading
  };
};
