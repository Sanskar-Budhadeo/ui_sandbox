import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar
} from 'recharts';
import { 
  TrendingUp, 
  TrendingDown, 
  Activity, 
  Calendar,
  Target,
  BarChart3,
  PieChart,
  Zap
} from 'lucide-react';

interface ProgressTrendProps {
  patientId: string;
  analysisType: 'hair' | 'skin' | 'facial';
}

export const ProgressTrendAnalysis: React.FC<ProgressTrendProps> = ({
  patientId,
  analysisType
}) => {
  // Fetch all progress reports for this patient and analysis type
  const { data: progressReports, isLoading } = useQuery({
    queryKey: ['progress-trends', patientId, analysisType],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('analysis_progress_reports')
        .select(`
          *,
          baseline_session:patient_scan_sessions!baseline_session_id(session_date),
          follow_up_session:patient_scan_sessions!follow_up_session_id(session_date)
        `)
        .eq('patient_id', patientId)
        .eq('analysis_type', analysisType)
        .order('created_at', { ascending: true });

      if (error) throw error;
      return data;
    }
  });

  // Process data for charts
  const processedData = React.useMemo(() => {
    if (!progressReports) return [];

    return progressReports.map((report, index) => ({
      session: `Session ${index + 1}`,
      date: new Date(report.follow_up_session.session_date).toLocaleDateString(),
      improvementScore: report.improvement_score || 0,
      confidenceScore: report.quality_confidence_score || 0,
      timestamp: new Date(report.created_at).getTime()
    }));
  }, [progressReports]);

  // Calculate trend metrics
  const trendMetrics = React.useMemo(() => {
    if (!processedData || processedData.length < 2) return null;

    const first = processedData[0];
    const last = processedData[processedData.length - 1];
    
    const improvementTrend = last.improvementScore - first.improvementScore;
    const confidenceTrend = last.confidenceScore - first.confidenceScore;
    
    return {
      improvementTrend,
      confidenceTrend,
      totalSessions: processedData.length,
      avgImprovement: processedData.reduce((sum, d) => sum + d.improvementScore, 0) / processedData.length,
      avgConfidence: processedData.reduce((sum, d) => sum + d.confidenceScore, 0) / processedData.length
    };
  }, [processedData]);

  // Process radar chart data
  const radarData = React.useMemo(() => {
    if (!progressReports || progressReports.length === 0) return [];

    const latestReport = progressReports[progressReports.length - 1];
    if (!latestReport.progress_metrics) return [];

    const metrics = latestReport.progress_metrics as Record<string, number>;
    return Object.entries(metrics).map(([key, value]) => ({
      metric: key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
      value: typeof value === 'number' ? value : 0,
      fullMark: 100
    }));
  }, [progressReports]);

  const getTrendIcon = (trend: number) => {
    if (trend > 5) return <TrendingUp className="w-4 h-4 text-scoring-excellent" />;
    if (trend < -5) return <TrendingDown className="w-4 h-4 text-scoring-poor" />;
    return <Activity className="w-4 h-4 text-scoring-neutral" />;
  };

  const getTrendColor = (trend: number) => {
    if (trend > 5) return 'text-scoring-excellent';
    if (trend < -5) return 'text-scoring-poor';
    return 'text-scoring-neutral';
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="text-center mt-4 text-gray-600">Loading trend analysis...</p>
        </CardContent>
      </Card>
    );
  }

  if (!progressReports || progressReports.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <BarChart3 className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No Progress Data</h3>
          <p className="text-gray-600">Complete multiple sessions to see trend analysis.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Sessions</p>
                <p className="text-2xl font-bold text-primary">{trendMetrics?.totalSessions || 0}</p>
              </div>
              <Calendar className="w-8 h-8 text-gray-400" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Avg Improvement</p>
                <p className="text-2xl font-bold text-primary">
                  {trendMetrics?.avgImprovement.toFixed(1) || 0}%
                </p>
              </div>
              <Target className="w-8 h-8 text-gray-400" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Trend</p>
                <div className="flex items-center gap-2">
                  {getTrendIcon(trendMetrics?.improvementTrend || 0)}
                  <span className={`text-sm font-medium ${getTrendColor(trendMetrics?.improvementTrend || 0)}`}>
                    {trendMetrics?.improvementTrend > 0 ? '+' : ''}{trendMetrics?.improvementTrend?.toFixed(1) || 0}%
                  </span>
                </div>
              </div>
              <TrendingUp className="w-8 h-8 text-gray-400" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Confidence</p>
                <p className="text-2xl font-bold text-primary">
                  {trendMetrics?.avgConfidence.toFixed(1) || 0}%
                </p>
              </div>
              <Zap className="w-8 h-8 text-gray-400" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <Tabs defaultValue="timeline" className="w-full">
        <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-3">
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="comparison">Comparison</TabsTrigger>
          <TabsTrigger value="metrics">Metrics</TabsTrigger>
        </TabsList>

        <TabsContent value="timeline">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Progress Timeline</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={processedData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="session" />
                    <YAxis />
                    <Tooltip />
                    <Line 
                      type="monotone" 
                      dataKey="improvementScore" 
                      stroke="#10b981" 
                      strokeWidth={2}
                      name="Improvement Score"
                    />
                    <Line 
                      type="monotone" 
                      dataKey="confidenceScore" 
                      stroke="#3b82f6" 
                      strokeWidth={2}
                      name="Confidence Score"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="comparison">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Session Comparison</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={processedData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="session" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="improvementScore" fill="#10b981" name="Improvement Score" />
                    <Bar dataKey="confidenceScore" fill="#3b82f6" name="Confidence Score" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="metrics">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Current Metrics Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData}>
                    <PolarGrid />
                    <PolarAngleAxis dataKey="metric" />
                    <PolarRadiusAxis domain={[0, 100]} />
                    <Radar
                      name="Current Metrics"
                      dataKey="value"
                      stroke="#10b981"
                      fill="#10b981"
                      fillOpacity={0.3}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Recent Progress */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recent Progress Reports</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {progressReports?.slice(-3).reverse().map((report, index) => (
              <div key={report.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <Badge variant="outline">
                      {new Date(report.follow_up_session.session_date).toLocaleDateString()}
                    </Badge>
                    <Badge 
                      variant="outline" 
                      className={report.improvement_score >= 70 ? 'text-scoring-excellent' : 
                                 report.improvement_score >= 50 ? 'text-scoring-good' : 
                                 'text-scoring-average'}
                    >
                      {report.improvement_score || 0}% Improvement
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-sm text-gray-600">Quality Confidence</span>
                      <Progress value={report.quality_confidence_score || 0} className="h-2 mt-1" />
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Overall Progress</span>
                      <Progress value={report.improvement_score || 0} className="h-2 mt-1" />
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <Badge variant="outline" className="text-xs">
                    {report.report_status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};