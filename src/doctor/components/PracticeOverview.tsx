import { useClinic } from '@/hooks/useClinic';

import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { TrendingUp, Users, FileText, Calendar, ArrowUp, ArrowDown, Minus } from 'lucide-react';
import { timedQuery, startPageLoad, endPageLoad } from '@/lib/perf/queryTimer';

interface PracticeStats {
  totalPatients: number;
  sessionsThisMonth: number;
  completedAnalyses: number;
  pendingFollowUps: number;
  monthlyTrends: {
    patients: { current: number; previous: number; change: number };
    sessions: { current: number; previous: number; change: number };
    analyses: { current: number; previous: number; change: number };
  };
}

export const PracticeOverview: React.FC<{ doctorId: string }> = ({ doctorId }) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const currentClinic = useRef(clinicId);
  currentClinic.current = clinicId;
  const [stats, setStats] = useState<PracticeStats>({
    totalPatients: 0,
    sessionsThisMonth: 0,
    completedAnalyses: 0,
    pendingFollowUps: 0,
    monthlyTrends: {
      patients: { current: 0, previous: 0, change: 0 },
      sessions: { current: 0, previous: 0, change: 0 },
      analyses: { current: 0, previous: 0, change: 0 }
    }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    startPageLoad('Doctor Practice Overview');
    loadPracticeStats();
  }, [doctorId, clinicId]);

  const loadPracticeStats = async () => {
    setStats({ totalPatients: 0, sessionsThisMonth: 0, completedAnalyses: 0, pendingFollowUps: 0, monthlyTrends: { patients: { current: 0, previous: 0, change: 0 }, sessions: { current: 0, previous: 0, change: 0 }, analyses: { current: 0, previous: 0, change: 0 } } });
    if (!clinicId) { setLoading(false); return; }
    try {
      const now = new Date();
      const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);

      // All nine counts issued in parallel — this page previously awaited them
      // one at a time, so its load time was the sum of every round trip.
      const [
        totalPatientsRes,
        sessionsThisMonthRes,
        sessionsLastMonthRes,
        completedAnalysesRes,
        analysesThisMonthRes,
        analysesLastMonthRes,
        pendingFollowUpsRes,
        patientsThisMonthRes,
        patientsLastMonthRes,
      ] = await timedQuery('practice-overview.counts', () => Promise.all([
        supabase
          .from('clinic_patient_relationships')
          .select('id', { count: 'exact', head: true })
          .eq('registered_by_doctor_id', doctorId).eq('clinic_id', clinicId)
          .eq('relationship_status', 'active'),
        supabase
          .from('patient_scan_sessions')
          .select('id', { count: 'exact', head: true })
          .eq('doctor_id', doctorId).eq('clinic_id', clinicId)
          .gte('created_at', currentMonthStart.toISOString()),
        supabase
          .from('patient_scan_sessions')
          .select('id', { count: 'exact', head: true })
          .eq('doctor_id', doctorId).eq('clinic_id', clinicId)
          .gte('created_at', lastMonthStart.toISOString())
          .lte('created_at', lastMonthEnd.toISOString()),
        supabase
          .from('comprehensive_facial_analysis')
          .select('id, patient_scan_sessions!inner(clinic_id, doctor_id)', { count: 'exact', head: true })
          .eq('patient_scan_sessions.doctor_id', doctorId).eq('patient_scan_sessions.clinic_id', clinicId),
        supabase
          .from('comprehensive_facial_analysis')
          .select('id, patient_scan_sessions!inner(clinic_id, doctor_id)', { count: 'exact', head: true })
          .eq('patient_scan_sessions.doctor_id', doctorId).eq('patient_scan_sessions.clinic_id', clinicId)
          .gte('created_at', currentMonthStart.toISOString()),
        supabase
          .from('comprehensive_facial_analysis')
          .select('id, patient_scan_sessions!inner(clinic_id, doctor_id)', { count: 'exact', head: true })
          .eq('patient_scan_sessions.doctor_id', doctorId).eq('patient_scan_sessions.clinic_id', clinicId)
          .gte('created_at', lastMonthStart.toISOString())
          .lte('created_at', lastMonthEnd.toISOString()),
        supabase
          .from('follow_up_schedules')
          .select('id, patient_scan_sessions!inner(clinic_id)', { count: 'exact', head: true })
          .eq('doctor_id', doctorId).eq('patient_scan_sessions.clinic_id', clinicId)
          .eq('status', 'scheduled'),
        supabase
          .from('clinic_patient_relationships')
          .select('id', { count: 'exact', head: true })
          .eq('registered_by_doctor_id', doctorId).eq('clinic_id', clinicId)
          .eq('relationship_status', 'active')
          .gte('created_at', currentMonthStart.toISOString()),
        supabase
          .from('clinic_patient_relationships')
          .select('id', { count: 'exact', head: true })
          .eq('registered_by_doctor_id', doctorId).eq('clinic_id', clinicId)
          .eq('relationship_status', 'active')
          .gte('created_at', lastMonthStart.toISOString())
          .lte('created_at', lastMonthEnd.toISOString()),
      ]), 'metrics');


      const totalPatients = totalPatientsRes.count || 0;
      const sessionsThisMonth = sessionsThisMonthRes.count || 0;
      const sessionsLastMonth = sessionsLastMonthRes.count || 0;
      const completedAnalyses = completedAnalysesRes.count || 0;
      const analysesThisMonth = analysesThisMonthRes.count || 0;
      const analysesLastMonth = analysesLastMonthRes.count || 0;
      const pendingFollowUps = pendingFollowUpsRes.count || 0;
      const patientsThisMonth = patientsThisMonthRes.count || 0;
      const patientsLastMonth = patientsLastMonthRes.count || 0;


      // Calculate percentage changes
      const calculateChange = (current: number, previous: number) => {
        if (previous === 0) return current > 0 ? 100 : 0;
        return Math.round(((current - previous) / previous) * 100);
      };

      if (currentClinic.current !== clinicId) return;
      setStats({
        totalPatients: totalPatients || 0,
        sessionsThisMonth: sessionsThisMonth || 0,
        completedAnalyses: completedAnalyses || 0,
        pendingFollowUps: pendingFollowUps || 0,
        monthlyTrends: {
          patients: {
            current: patientsThisMonth || 0,
            previous: patientsLastMonth || 0,
            change: calculateChange(patientsThisMonth || 0, patientsLastMonth || 0)
          },
          sessions: {
            current: sessionsThisMonth || 0,
            previous: sessionsLastMonth || 0,
            change: calculateChange(sessionsThisMonth || 0, sessionsLastMonth || 0)
          },
          analyses: {
            current: analysesThisMonth || 0,
            previous: analysesLastMonth || 0,
            change: calculateChange(analysesThisMonth || 0, analysesLastMonth || 0)
          }
        }
      });

    } catch (error) {
      console.error('Error loading practice stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const getTrendIcon = (change: number) => {
    if (change > 0) return <ArrowUp className="w-3 h-3 text-green-500" />;
    if (change < 0) return <ArrowDown className="w-3 h-3 text-red-500" />;
    return <Minus className="w-3 h-3 text-gray-400" />;
  };

  const getTrendColor = (change: number) => {
    if (change > 0) return 'text-green-600';
    if (change < 0) return 'text-red-600';
    return 'text-gray-500';
  };

  if (loading) {
    return (
      <Card className="border border-gray-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-gray-900">Practice Overview</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="animate-pulse">
                <div className="h-8 bg-gray-200 rounded w-1/2 mb-2"></div>
                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const metrics = [
    {
      label: 'Total Patients',
      value: stats.totalPatients,
      icon: <Users className="w-4 h-4" />,
      trend: stats.monthlyTrends.patients,
      suffix: ''
    },
    {
      label: 'Sessions This Month',
      value: stats.sessionsThisMonth,
      icon: <Calendar className="w-4 h-4" />,
      trend: stats.monthlyTrends.sessions,
      suffix: ''
    },
    {
      label: 'Analyses Generated',
      value: stats.completedAnalyses,
      icon: <FileText className="w-4 h-4" />,
      trend: stats.monthlyTrends.analyses,
      suffix: ''
    },
    {
      label: 'Pending Follow-ups',
      value: stats.pendingFollowUps,
      icon: <TrendingUp className="w-4 h-4" />,
      trend: null,
      suffix: ''
    }
  ];

  return (
    <Card className="border border-gray-200 shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg font-semibold text-gray-900 flex items-center">
          <TrendingUp className="w-5 h-5 mr-2 text-gray-700" />
          Practice Overview
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-4">
          {metrics.map((metric, index) => (
            <div key={index} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-gray-600">
                  {metric.icon}
                  <span className="text-xs font-medium">{metric.label}</span>
                </div>
                {metric.trend && (
                  <div className="flex items-center gap-1">
                    {getTrendIcon(metric.trend.change)}
                    <span className={`text-xs font-medium ${getTrendColor(metric.trend.change)}`}>
                      {Math.abs(metric.trend.change)}%
                    </span>
                  </div>
                )}
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold text-gray-900">
                  {metric.value}
                </span>
                {metric.suffix && (
                  <span className="text-sm text-gray-500">{metric.suffix}</span>
                )}
              </div>
              {metric.trend && (
                <div className="text-xs text-gray-500">
                  {metric.trend.current} this month vs {metric.trend.previous} last month
                </div>
              )}
            </div>
          ))}
        </div>

        {stats.totalPatients === 0 && (
          <div className="mt-4 p-3 bg-blue-50 rounded-lg">
            <p className="text-sm text-blue-700 font-medium">Welcome to MediKno!</p>
            <p className="text-xs text-blue-600 mt-1">
              Start by adding your first patient to begin tracking practice metrics.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
