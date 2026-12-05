import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  RadialBarChart,
  RadialBar,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';
import { 
  TrendingUp, 
  TrendingDown, 
  Target, 
  BarChart3, 
  PieChart as PieChartIcon,
  Zap,
  Activity
} from 'lucide-react';

interface ProgressMetric {
  metric: string;
  baseline_value: number;
  current_value: number;
  improvement_percentage: number;
  target_value?: number;
  unit: string;
}

interface ProgressVisualizationProps {
  patientName: string;
  analysisType: string;
  progressMetrics: ProgressMetric[];
  timelineData: {
    date: string;
    improvement_score: number;
    treatment_effectiveness: number;
    quality_score: number;
  }[];
  treatmentEffectiveness: {
    treatment: string;
    effectiveness: number;
    area: string;
  }[];
  qualityMetrics: {
    image_quality: number;
    lighting_score: number;
    focus_score: number;
    angle_consistency: number;
  };
}

export const ProgressVisualization = ({
  patientName,
  analysisType,
  progressMetrics,
  timelineData,
  treatmentEffectiveness,
  qualityMetrics
}: ProgressVisualizationProps) => {
  
  const getImprovementColor = (percentage: number) => {
    if (percentage >= 20) return 'text-scoring-excellent';
    if (percentage >= 10) return 'text-scoring-good';
    if (percentage >= 0) return 'text-scoring-average';
    if (percentage >= -10) return 'text-scoring-poor';
    return 'text-scoring-critical';
  };

  const getImprovementBadgeColor = (percentage: number) => {
    if (percentage >= 20) return 'bg-scoring-excellent-light text-scoring-excellent';
    if (percentage >= 10) return 'bg-scoring-good-light text-scoring-good';
    if (percentage >= 0) return 'bg-scoring-average-light text-scoring-average';
    if (percentage >= -10) return 'bg-scoring-poor-light text-scoring-poor';
    return 'bg-scoring-critical-light text-scoring-critical';
  };

  const getTrendIcon = (percentage: number) => {
    return percentage >= 0 ? (
      <TrendingUp className="w-4 h-4" />
    ) : (
      <TrendingDown className="w-4 h-4" />
    );
  };

  const formatValue = (value: number, unit: string) => {
    if (unit === '%') return `${value.toFixed(1)}%`;
    if (unit === 'score') return value.toFixed(1);
    return `${value.toFixed(2)} ${unit}`;
  };

  // Prepare chart data
  const qualityChartData = [
    { name: 'Image Quality', value: qualityMetrics.image_quality, fill: '#10b981' },
    { name: 'Lighting', value: qualityMetrics.lighting_score, fill: '#3b82f6' },
    { name: 'Focus', value: qualityMetrics.focus_score, fill: '#8b5cf6' },
    { name: 'Consistency', value: qualityMetrics.angle_consistency, fill: '#f59e0b' }
  ];

  const treatmentChartData = treatmentEffectiveness.map(item => ({
    treatment: item.treatment,
    effectiveness: item.effectiveness,
    area: item.area
  }));

  const overallImprovement = progressMetrics.length > 0 
    ? progressMetrics.reduce((sum, metric) => sum + metric.improvement_percentage, 0) / progressMetrics.length
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5" />
                Progress Analytics
              </CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                {patientName} - {analysisType} Analysis
              </p>
            </div>
            <Badge className={getImprovementBadgeColor(overallImprovement)}>
              {overallImprovement >= 0 ? '+' : ''}{overallImprovement.toFixed(1)}% Overall
            </Badge>
          </div>
        </CardHeader>
      </Card>

      {/* Metrics Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {progressMetrics.map((metric, index) => (
          <Card key={index}>
            <CardContent className="p-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{metric.metric}</span>
                  <div className={`flex items-center gap-1 ${getImprovementColor(metric.improvement_percentage)}`}>
                    {getTrendIcon(metric.improvement_percentage)}
                    <span className="text-sm font-bold">
                      {metric.improvement_percentage >= 0 ? '+' : ''}{metric.improvement_percentage.toFixed(1)}%
                    </span>
                  </div>
                </div>
                
                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span>Baseline: {formatValue(metric.baseline_value, metric.unit)}</span>
                    <span>Current: {formatValue(metric.current_value, metric.unit)}</span>
                  </div>
                  
                  <Progress 
                    value={Math.abs(metric.improvement_percentage)} 
                    className="h-2"
                  />
                  
                  {metric.target_value && (
                    <div className="text-xs text-muted-foreground">
                      Target: {formatValue(metric.target_value, metric.unit)}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <Tabs defaultValue="timeline" className="space-y-4">
        <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="treatment">Treatment</TabsTrigger>
          <TabsTrigger value="quality">Quality</TabsTrigger>
          <TabsTrigger value="metrics">Metrics</TabsTrigger>
        </TabsList>

        {/* Timeline Chart */}
        <TabsContent value="timeline">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="w-5 h-5" />
                Progress Timeline
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={timelineData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis 
                      dataKey="date" 
                      tick={{ fill: '#64748b', fontSize: 12 }}
                      tickFormatter={(value) => new Date(value).toLocaleDateString()}
                    />
                    <YAxis tick={{ fill: '#64748b', fontSize: 12 }} domain={[0, 100]} />
                    <Tooltip 
                      labelFormatter={(value) => new Date(value).toLocaleDateString()}
                      formatter={(value: number, name: string) => [`${value.toFixed(1)}%`, name]}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="improvement_score" 
                      stroke="#10b981" 
                      strokeWidth={3}
                      name="Improvement Score"
                      dot={{ fill: '#10b981', strokeWidth: 2, r: 4 }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="treatment_effectiveness" 
                      stroke="#3b82f6" 
                      strokeWidth={2}
                      name="Treatment Effectiveness"
                      dot={{ fill: '#3b82f6', strokeWidth: 2, r: 3 }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="quality_score" 
                      stroke="#8b5cf6" 
                      strokeWidth={2}
                      name="Quality Score"
                      dot={{ fill: '#8b5cf6', strokeWidth: 2, r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Treatment Effectiveness Chart */}
        <TabsContent value="treatment">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="w-5 h-5" />
                Treatment Effectiveness
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={treatmentChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis 
                      dataKey="treatment" 
                      tick={{ fill: '#64748b', fontSize: 12 }}
                      angle={-45}
                      textAnchor="end"
                      height={80}
                    />
                    <YAxis tick={{ fill: '#64748b', fontSize: 12 }} domain={[0, 100]} />
                    <Tooltip 
                      formatter={(value: number) => [`${value.toFixed(1)}%`, 'Effectiveness']}
                    />
                    <Bar 
                      dataKey="effectiveness" 
                      fill="#10b981"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Quality Metrics Chart */}
        <TabsContent value="quality">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="w-5 h-5" />
                Quality Assessment
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={qualityChartData}
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      dataKey="value"
                      label={({ name, value }) => `${name}: ${value.toFixed(1)}%`}
                    >
                      {qualityChartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number) => `${value.toFixed(1)}%`} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Detailed Metrics */}
        <TabsContent value="metrics">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <PieChartIcon className="w-5 h-5" />
                Detailed Metrics
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {progressMetrics.map((metric, index) => (
                  <div key={index} className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium">{metric.metric}</h4>
                      <Badge className={getImprovementBadgeColor(metric.improvement_percentage)}>
                        {metric.improvement_percentage >= 0 ? '+' : ''}{metric.improvement_percentage.toFixed(1)}%
                      </Badge>
                    </div>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                      <div>
                        <span className="text-muted-foreground">Baseline</span>
                        <div className="font-medium">{formatValue(metric.baseline_value, metric.unit)}</div>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Current</span>
                        <div className="font-medium">{formatValue(metric.current_value, metric.unit)}</div>
                      </div>
                      {metric.target_value && (
                        <div>
                          <span className="text-muted-foreground">Target</span>
                          <div className="font-medium">{formatValue(metric.target_value, metric.unit)}</div>
                        </div>
                      )}
                    </div>
                    
                    <Progress 
                      value={Math.min(Math.abs(metric.improvement_percentage), 100)} 
                      className="h-2"
                    />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};