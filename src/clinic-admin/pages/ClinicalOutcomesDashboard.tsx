import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Download, Activity, Brain, AlertCircle, TrendingUp, FileText, Star } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from 'recharts';
import { format, subDays, startOfMonth, endOfMonth } from 'date-fns';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

type DateRange = 'week' | 'month' | 'quarter';

const COLORS = ['hsl(var(--primary))', 'hsl(var(--scoring-excellent))', 'hsl(var(--scoring-good))', 'hsl(var(--scoring-average))', 'hsl(var(--category-medicine))'];

export default function ClinicalOutcomesDashboard() {
  const { clinic } = useClinic();
  const [dateRange, setDateRange] = useState<DateRange>('month');

  const getDateRange = () => {
    const now = new Date();
    switch (dateRange) {
      case 'week':
        return { start: subDays(now, 7), end: now };
      case 'month':
        return { start: startOfMonth(now), end: endOfMonth(now) };
      case 'quarter':
        return { start: subDays(now, 90), end: now };
      default:
        return { start: startOfMonth(now), end: endOfMonth(now) };
    }
  };

  const { data: outcomesData, isLoading } = useQuery({
    queryKey: ['clinical-outcomes', clinic?.id, dateRange],
    queryFn: async () => {
      if (!clinic?.id) return null;
      const { start, end } = getDateRange();

      // Get case sheets for diagnosis distribution
      const { data: caseSheets } = await supabase
        .from('derma_case_sheets')
        .select('id, primary_diagnosis, severity_assessment, status, icd_codes')
        .eq('clinic_id', clinic.id)
        .gte('created_at', start.toISOString())
        .lte('created_at', end.toISOString());

      // Get clinical reports for AI performance
      const { data: reports } = await supabase
        .from('clinical_reports')
        .select('id, ai_feedback_rating, ai_feedback_category, created_at')
        .gte('created_at', start.toISOString())
        .lte('created_at', end.toISOString());

      // Get session feedback for complications
      const { data: feedback } = await supabase
        .from('procedure_session_feedback')
        .select('id, satisfaction_score, pain_level, side_effects, requires_attention, created_at')
        .gte('created_at', start.toISOString())
        .lte('created_at', end.toISOString());

      // Diagnosis distribution
      const diagnosisMap = new Map<string, number>();
      caseSheets?.forEach(cs => {
        const diagnosis = cs.primary_diagnosis || 'Undiagnosed';
        diagnosisMap.set(diagnosis, (diagnosisMap.get(diagnosis) || 0) + 1);
      });
      const topDiagnoses = Array.from(diagnosisMap.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name, value], index) => ({ name, value, color: COLORS[index % COLORS.length] }));

      // Severity distribution
      const severityMap = new Map<string, number>();
      caseSheets?.forEach(cs => {
        const severity = cs.severity_assessment || 'Unknown';
        severityMap.set(severity, (severityMap.get(severity) || 0) + 1);
      });
      const severityDistribution = Array.from(severityMap.entries())
        .map(([name, value]) => ({ name, value }));

      // AI feedback analysis
      const ratingDistribution = [0, 0, 0, 0, 0]; // 1-5 stars
      reports?.forEach(r => {
        if (r.ai_feedback_rating && r.ai_feedback_rating >= 1 && r.ai_feedback_rating <= 5) {
          ratingDistribution[r.ai_feedback_rating - 1]++;
        }
      });
      const avgRating = reports?.length 
        ? reports.filter(r => r.ai_feedback_rating).reduce((sum, r) => sum + (r.ai_feedback_rating || 0), 0) / 
          reports.filter(r => r.ai_feedback_rating).length 
        : 0;

      // Complication tracking
      const sideEffectsCount = feedback?.filter(f => f.side_effects && f.side_effects.length > 0).length || 0;
      const requiresAttentionCount = feedback?.filter(f => f.requires_attention).length || 0;
      const avgPainLevel = feedback?.length 
        ? feedback.reduce((sum, f) => sum + (f.pain_level || 0), 0) / feedback.length 
        : 0;

      // Pain level distribution
      const painDistribution = [0, 0, 0, 0, 0]; // 1-5 levels
      feedback?.forEach(f => {
        if (f.pain_level && f.pain_level >= 1 && f.pain_level <= 5) {
          painDistribution[f.pain_level - 1]++;
        }
      });

      // Quality metrics for radar chart
      const qualityMetrics = [
        { metric: 'Completion Rate', value: caseSheets?.filter(cs => cs.status === 'signed').length || 0, fullMark: caseSheets?.length || 1 },
        { metric: 'Satisfaction', value: avgRating * 20, fullMark: 100 },
        { metric: 'Low Pain', value: 100 - (avgPainLevel * 20), fullMark: 100 },
        { metric: 'No Side Effects', value: feedback?.length ? ((feedback.length - sideEffectsCount) / feedback.length) * 100 : 0, fullMark: 100 },
        { metric: 'AI Accuracy', value: avgRating * 20, fullMark: 100 },
      ];

      return {
        totalCases: caseSheets?.length || 0,
        totalReports: reports?.length || 0,
        topDiagnoses,
        severityDistribution,
        avgRating,
        ratingDistribution: ratingDistribution.map((count, index) => ({ stars: index + 1, count })),
        sideEffectsCount,
        requiresAttentionCount,
        avgPainLevel,
        painDistribution: painDistribution.map((count, index) => ({ level: index + 1, count })),
        qualityMetrics,
        flaggedSessions: feedback?.filter(f => f.requires_attention) || []
      };
    },
    enabled: !!clinic?.id
  });

  const exportToCSV = () => {
    const headers = ['Metric', 'Value'];
    const rows = [
      ['Total Cases', outcomesData?.totalCases || 0],
      ['Total Reports', outcomesData?.totalReports || 0],
      ['Avg AI Rating', outcomesData?.avgRating?.toFixed(1) || 0],
      ['Side Effects', outcomesData?.sideEffectsCount || 0],
      ['Requires Attention', outcomesData?.requiresAttentionCount || 0],
      ['Avg Pain Level', outcomesData?.avgPainLevel?.toFixed(1) || 0]
    ];
    
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clinical-outcomes-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
  };

  return (
    <div className="space-y-6">

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Case Sheets', value: outcomesData?.totalCases || 0, sub: 'Total case records', icon: FileText, gradient: 'from-primary/15 to-primary/5', border: 'border-t-primary', iconBg: 'bg-primary/15', iconColor: 'text-primary' },
          { label: 'AI Rating', value: `${outcomesData?.avgRating?.toFixed(1) || 0}/5`, sub: 'Average doctor rating', icon: Star, gradient: 'from-scoring-excellent/15 to-scoring-excellent/5', border: 'border-t-scoring-excellent', iconBg: 'bg-scoring-excellent/15', iconColor: 'text-scoring-excellent' },
          { label: 'Side Effects', value: outcomesData?.sideEffectsCount || 0, sub: 'Reported complications', icon: AlertCircle, gradient: 'from-scoring-average/15 to-scoring-average/5', border: 'border-t-scoring-average', iconBg: 'bg-scoring-average/15', iconColor: 'text-scoring-average' },
          { label: 'Needs Attention', value: outcomesData?.requiresAttentionCount || 0, sub: 'Flagged for review', icon: Activity, gradient: 'from-scoring-poor/15 to-scoring-poor/5', border: 'border-t-scoring-poor', iconBg: 'bg-scoring-poor/15', iconColor: 'text-scoring-poor' },
        ].map((card, i) => (
          <motion.div key={card.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <Card className={cn('border-t-2 overflow-hidden', card.border)}>
              <div className={cn('bg-gradient-to-br p-3', card.gradient)}>
                <div className="flex items-center gap-2 mb-2">
                  <div className={cn('w-7 h-7 rounded-lg flex items-center justify-center', card.iconBg)}>
                    <card.icon className={cn('h-3.5 w-3.5', card.iconColor)} />
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">{card.label}</span>
                </div>
                <p className="text-xl font-bold text-foreground">{card.value}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{card.sub}</p>
              </div>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Main Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Top Diagnoses</CardTitle>
            <CardDescription>Most common primary diagnoses</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72 flex items-center justify-center">
              {outcomesData?.topDiagnoses?.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={outcomesData.topDiagnoses}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={90}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {outcomesData.topDiagnoses.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-muted-foreground">No diagnosis data available</p>
              )}
            </div>
            <div className="mt-4 space-y-2">
              {outcomesData?.topDiagnoses?.map((diag, index) => (
                <div key={index} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: diag.color }} />
                    <span className="text-sm truncate">{diag.name}</span>
                  </div>
                  <span className="text-sm font-medium">{diag.value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Clinical Quality Radar</CardTitle>
            <CardDescription>Overview of key quality metrics</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              {outcomesData?.qualityMetrics?.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={outcomesData.qualityMetrics}>
                    <PolarGrid />
                    <PolarAngleAxis dataKey="metric" tick={{ fontSize: 11 }} />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} />
                    <Radar
                      name="Score"
                      dataKey="value"
                      stroke="hsl(var(--primary))"
                      fill="hsl(var(--primary))"
                      fillOpacity={0.3}
                    />
                    <Tooltip />
                  </RadarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-muted-foreground">
                  No quality data available
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* AI Performance & Complications */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-category-medicine" />
              AI Analysis Feedback
            </CardTitle>
            <CardDescription>Doctor ratings of AI-generated reports</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={outcomesData?.ratingDistribution || []}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="stars" tickFormatter={(v) => `${v}★`} />
                  <YAxis />
                  <Tooltip labelFormatter={(v) => `${v} Stars`} />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={4} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 flex items-center justify-center gap-2">
              <span className="text-sm text-muted-foreground">Average Rating:</span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map(star => (
                  <Star 
                    key={star} 
                    className={`h-4 w-4 ${star <= Math.round(outcomesData?.avgRating || 0) ? 'text-yellow-500 fill-yellow-500' : 'text-muted'}`} 
                  />
                ))}
              </div>
              <span className="font-medium">{outcomesData?.avgRating?.toFixed(1) || 0}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-warning" />
              Pain Level Distribution
            </CardTitle>
            <CardDescription>Patient-reported pain levels during procedures</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={outcomesData?.painDistribution || []}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="level" tickFormatter={(v) => `Level ${v}`} />
                  <YAxis />
                  <Tooltip labelFormatter={(v) => `Pain Level ${v}`} />
                  <Bar dataKey="count" fill="hsl(var(--scoring-average))" radius={4} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 flex items-center justify-between">
              <div className="text-sm">
                <span className="text-muted-foreground">Avg Pain Level: </span>
                <span className="font-medium">{outcomesData?.avgPainLevel?.toFixed(1) || 0}/5</span>
              </div>
              <Badge variant={
                (outcomesData?.avgPainLevel || 0) <= 2 ? 'default' :
                (outcomesData?.avgPainLevel || 0) <= 3 ? 'secondary' : 'destructive'
              }>
                {(outcomesData?.avgPainLevel || 0) <= 2 ? 'Low' :
                 (outcomesData?.avgPainLevel || 0) <= 3 ? 'Moderate' : 'High'}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Flagged Sessions */}
      {outcomesData?.flaggedSessions && outcomesData.flaggedSessions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-destructive" />
              Sessions Requiring Attention
            </CardTitle>
            <CardDescription>Sessions flagged by AI for follow-up</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {outcomesData.flaggedSessions.slice(0, 5).map((session: any, index: number) => (
                <div key={index} className="flex items-center justify-between p-3 rounded-lg bg-destructive/5 border border-destructive/20">
                  <div>
                    <p className="font-medium">Session on {session.created_at ? new Date(session.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'unknown date'}</p>
                    <p className="text-sm text-muted-foreground">
                      Pain Level: {session.pain_level}/5 • 
                      Satisfaction: {session.satisfaction_score}/5
                    </p>
                  </div>
                  <Badge variant="destructive">Review Required</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
