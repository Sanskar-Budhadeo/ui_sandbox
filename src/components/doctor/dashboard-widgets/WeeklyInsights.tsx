import { useClinic } from '@/hooks/useClinic';
import React, { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, BarChart3, Sparkles, Calendar, Activity } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { format, startOfWeek, endOfWeek, subWeeks } from 'date-fns';

interface WeeklyInsightsData {
  totalSessions: number;
  lastWeekSessions: number;
  changePercentage: number;
  busiestDay: string;
  topProcedure: string;
  topProcedureCount: number;
}

interface WeeklyInsightsProps {
  doctorId: string;
  selectedBranchId?: string;
}

export const WeeklyInsights: React.FC<WeeklyInsightsProps> = ({
  doctorId,
  selectedBranchId = 'all'
}) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const currentClinic = useRef(clinicId);
  currentClinic.current = clinicId;
  const [insights, setInsights] = useState<WeeklyInsightsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadWeeklyInsights();
  }, [doctorId, selectedBranchId, clinicId]);

  const loadWeeklyInsights = async () => {
    if (!clinicId) { setInsights(null); setLoading(false); return; }
    try {
      const today = new Date();
      const thisWeekStart = startOfWeek(today, { weekStartsOn: 1 }).toISOString();
      const thisWeekEnd = endOfWeek(today, { weekStartsOn: 1 }).toISOString();
      const lastWeekStart = startOfWeek(subWeeks(today, 1), { weekStartsOn: 1 }).toISOString();
      const lastWeekEnd = endOfWeek(subWeeks(today, 1), { weekStartsOn: 1 }).toISOString();

      // Build base query
      const buildQuery = (baseQuery: any) => {
        if (selectedBranchId && selectedBranchId !== 'all') {
          return baseQuery.eq('branch_id', selectedBranchId);
        }
        return baseQuery;
      };

      // This week's sessions
      const { data: thisWeekData } = await buildQuery(
        supabase
          .from('patient_scan_sessions')
          .select('session_date, session_type')
          .eq('doctor_id', doctorId).eq('clinic_id', clinicId)
          .gte('session_date', thisWeekStart)
          .lte('session_date', thisWeekEnd)
      );

      // Last week's sessions
      const { count: lastWeekCount } = await buildQuery(
        supabase
          .from('patient_scan_sessions')
          .select('id', { count: 'exact', head: true })
          .eq('doctor_id', doctorId).eq('clinic_id', clinicId)
          .gte('session_date', lastWeekStart)
          .lte('session_date', lastWeekEnd)
      );

      const totalSessions = thisWeekData?.length || 0;
      const lastWeekSessions = lastWeekCount || 0;

      // Calculate change percentage
      let changePercentage = 0;
      if (lastWeekSessions > 0) {
        changePercentage = ((totalSessions - lastWeekSessions) / lastWeekSessions) * 100;
      } else if (totalSessions > 0) {
        changePercentage = 100;
      }

      // Find busiest day
      const dayCount: Record<string, number> = {};
      thisWeekData?.forEach(session => {
        const day = format(new Date(session.session_date), 'EEEE');
        dayCount[day] = (dayCount[day] || 0) + 1;
      });
      
      const busiestDay = Object.entries(dayCount).sort((a, b) => b[1] - a[1])[0]?.[0] || 'N/A';

      // Find top session type
      const typeCount: Record<string, number> = {};
      thisWeekData?.forEach(session => {
        const type = session.session_type || 'Unknown';
        typeCount[type] = (typeCount[type] || 0) + 1;
      });
      
      const [topProcedure, topProcedureCount] = Object.entries(typeCount).sort((a, b) => b[1] - a[1])[0] || ['N/A', 0];

      if (currentClinic.current !== clinicId) return;
      setInsights({
        totalSessions,
        lastWeekSessions,
        changePercentage,
        busiestDay,
        topProcedure: topProcedure.replace('_', ' '),
        topProcedureCount
      });
    } catch (error) {
      console.error('Error loading weekly insights:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-gradient-to-br from-card to-card/50 rounded-xl border border-border/50 p-5 shadow-sm">
        <div className="animate-pulse space-y-3">
          <div className="h-5 bg-muted rounded w-1/2" />
          <div className="grid grid-cols-2 gap-3">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-16 bg-muted rounded-lg" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!insights) return null;

  const isPositiveChange = insights.changePercentage >= 0;

  return (
    <div className="bg-gradient-to-br from-card to-card/50 rounded-xl border border-border/50 p-5 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-scoring-average" />
          Weekly Insights
        </h2>
        <span className="text-xs text-muted-foreground">This week</span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {/* Total Sessions */}
        <motion.div
          className="p-3 rounded-lg bg-primary/5 border border-primary/10"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
        >
          <div className="flex items-center gap-2 mb-1">
            <BarChart3 className="w-4 h-4 text-primary" />
            <span className="text-xs text-muted-foreground">Sessions</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-foreground">{insights.totalSessions}</span>
            <div className={`flex items-center gap-0.5 text-xs font-medium ${isPositiveChange ? 'text-scoring-good' : 'text-scoring-poor'}`}>
              {isPositiveChange ? (
                <TrendingUp className="w-3 h-3" />
              ) : (
                <TrendingDown className="w-3 h-3" />
              )}
              {Math.abs(insights.changePercentage).toFixed(0)}%
            </div>
          </div>
        </motion.div>

        {/* Busiest Day */}
        <motion.div
          className="p-3 rounded-lg bg-scoring-good/5 border border-scoring-good/10"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
        >
          <div className="flex items-center gap-2 mb-1">
            <Calendar className="w-4 h-4 text-scoring-good" />
            <span className="text-xs text-muted-foreground">Busiest Day</span>
          </div>
          <span className="text-lg font-bold text-foreground">{insights.busiestDay}</span>
        </motion.div>

        {/* Top Procedure */}
        <motion.div
          className="col-span-2 p-3 rounded-lg bg-category-medicine/5 border border-category-medicine/10"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-category-medicine" />
              <span className="text-xs text-muted-foreground">Top Session Type</span>
            </div>
            <span className="text-xs font-medium text-category-medicine bg-category-medicine/10 px-2 py-0.5 rounded-full">
              {insights.topProcedureCount} sessions
            </span>
          </div>
          <span className="text-base font-bold text-foreground capitalize mt-1 block">
            {insights.topProcedure}
          </span>
        </motion.div>
      </div>
    </div>
  );
};
