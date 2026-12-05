import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  TrendingUp, 
  TrendingDown, 
  BarChart3, 
  Eye, 
  AlertCircle,
  CheckCircle,
  Activity,
  Target,
  Calendar,
  FileText,
  ChevronRight
} from 'lucide-react';
import { DermatologistComparisonView } from './DermatologistComparisonView';

interface ComparisonEngineProps {
  patientId: string;
  baselineSessionId: string;
  followUpSessionId: string;
  analysisType: 'hair' | 'skin' | 'facial';
  autoStart?: boolean;
  onComparisonComplete?: (reportId: string) => void;
}

export const AdvancedComparisonEngine: React.FC<ComparisonEngineProps> = ({
  patientId,
  baselineSessionId,
  followUpSessionId,
  analysisType,
  autoStart = false,
  onComparisonComplete
}) => {
  const { user } = useDoctorAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

  // Fetch existing comparison report
  const { data: comparisonReport, isLoading } = useQuery({
    queryKey: ['comparison-report', baselineSessionId, followUpSessionId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('analysis_progress_reports')
        .select(`
          *,
          baseline_session:patient_scan_sessions!baseline_session_id(*),
          follow_up_session:patient_scan_sessions!follow_up_session_id(*)
        `)
        .eq('baseline_session_id', baselineSessionId)
        .eq('follow_up_session_id', followUpSessionId)
        .eq('analysis_type', analysisType)
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      return data;
    }
  });

  // Fetch quality scores
  const { data: qualityScores } = useQuery({
    queryKey: ['quality-scores', comparisonReport?.id],
    queryFn: async () => {
      if (!comparisonReport?.id) return null;
      
      const { data, error } = await supabase
        .from('analysis_quality_scores')
        .select('*')
        .eq('analysis_id', comparisonReport.id)
        .eq('analysis_type', analysisType);

      if (error) throw error;
      return data;
    },
    enabled: !!comparisonReport?.id
  });

  // Generate comparison report
  const generateComparison = useMutation({
    mutationFn: async () => {
      if (!user?.id) throw new Error('User not authenticated');

      const { data, error } = await supabase.functions.invoke('generate-progress-comparison', {
        body: {
          patientId,
          doctorId: user.id,
          baselineSessionId,
          followUpSessionId,
          analysisType
        }
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      toast({
        title: "Comparison Generated",
        description: "Advanced analysis comparison has been completed successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ['comparison-report'] });
      onComparisonComplete?.(data.reportId);
    },
    onError: (error) => {
      toast({
        title: "Generation Failed",
        description: "Failed to generate comparison report. Please try again.",
        variant: "destructive",
      });
      console.error('Error generating comparison:', error);
    }
  });

  const handleGenerateComparison = async () => {
    setIsGenerating(true);
    try {
      await generateComparison.mutateAsync();
    } finally {
      setIsGenerating(false);
    }
  };

  // Auto-start comparison if enabled and no existing report
  useEffect(() => {
    if (autoStart && !comparisonReport && !isLoading && !isGenerating) {
      handleGenerateComparison();
    }
  }, [autoStart, comparisonReport, isLoading, isGenerating]);

  const getImprovementColor = (score: number) => {
    if (score >= 70) return 'text-scoring-excellent';
    if (score >= 50) return 'text-scoring-good';
    if (score >= 30) return 'text-scoring-average';
    return 'text-scoring-poor';
  };

  const getTrendIcon = (change: number) => {
    return change > 0 ? (
      <TrendingUp className="w-4 h-4 text-scoring-excellent" />
    ) : change < 0 ? (
      <TrendingDown className="w-4 h-4 text-scoring-poor" />
    ) : (
      <Activity className="w-4 h-4 text-scoring-neutral" />
    );
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="text-center mt-4 text-gray-600">Loading comparison data...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="w-6 h-6 text-primary" />
              Advanced Analysis Comparison
            </CardTitle>
            <div className="flex items-center gap-2">
              {!comparisonReport && (
                <Button
                  onClick={handleGenerateComparison}
                  disabled={isGenerating}
                  className="bg-primary hover:bg-primary/90"
                >
                  {isGenerating ? 'Generating...' : 'Generate Comparison'}
                </Button>
              )}
              {comparisonReport && (
                <Button
                  onClick={handleGenerateComparison}
                  disabled={isGenerating}
                  variant="outline"
                  className="flex items-center gap-2"
                >
                  {isGenerating ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary"></div>
                      Regenerating...
                    </>
                  ) : (
                    <>
                      <BarChart3 className="w-4 h-4" />
                      Regenerate Comparison
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
      </Card>

      {comparisonReport && (
        <>
          {/* Use the new dermatologist-focused comparison view for facial analysis */}
          {analysisType === 'facial' ? (
            <DermatologistComparisonView 
              comparisonData={comparisonReport}
              patientName="Patient"
            />
          ) : (
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="metrics">Detailed Metrics</TabsTrigger>
                <TabsTrigger value="quality">Quality Assessment</TabsTrigger>
                <TabsTrigger value="insights">AI Insights</TabsTrigger>
              </TabsList>

              <TabsContent value="overview">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Overall Progress */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">Overall Progress</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <span>Improvement Score</span>
                          <Badge variant="outline" className={getImprovementColor(comparisonReport.improvement_score || 0)}>
                            {comparisonReport.improvement_score || 0}%
                          </Badge>
                        </div>
                        <Progress value={comparisonReport.improvement_score || 0} className="h-2" />
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                          {getTrendIcon(comparisonReport.improvement_score || 0)}
                          <span>
                            {comparisonReport.improvement_score > 0 ? 'Positive' : 
                             comparisonReport.improvement_score < 0 ? 'Negative' : 'No'} change detected
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Quality Confidence */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">Analysis Confidence</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <span>Quality Score</span>
                          <Badge variant="outline">
                            {comparisonReport.quality_confidence_score || 0}%
                          </Badge>
                        </div>
                        <Progress value={comparisonReport.quality_confidence_score || 0} className="h-2" />
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                          {comparisonReport.quality_confidence_score >= 80 ? (
                            <CheckCircle className="w-4 h-4 text-scoring-excellent" />
                          ) : (
                            <AlertCircle className="w-4 h-4 text-scoring-average" />
                          )}
                          <span>
                            {comparisonReport.quality_confidence_score >= 80 ? 'High' : 
                             comparisonReport.quality_confidence_score >= 60 ? 'Medium' : 'Low'} confidence
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Key Changes */}
                  <Card className="md:col-span-2">
                    <CardHeader>
                      <CardTitle className="text-lg">Key Changes Detected</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {comparisonReport.key_changes?.map((change, index) => (
                          <div key={index} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                            <Target className="w-4 h-4 text-primary" />
                            <span className="text-sm">{change}</span>
                          </div>
                        ))}
                        {(!comparisonReport.key_changes || comparisonReport.key_changes.length === 0) && (
                          <p className="text-gray-500 text-sm">No significant changes detected.</p>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="metrics">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Detailed Progress Metrics</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-6">
                      {/* Progress Metrics */}
                      {comparisonReport.progress_metrics && typeof comparisonReport.progress_metrics === 'object' && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          {Object.entries(comparisonReport.progress_metrics as Record<string, any>).map(([key, value]) => (
                            <div key={key} className="p-4 bg-gray-50 rounded-lg">
                              <h4 className="font-medium capitalize mb-2">{key.replace(/_/g, ' ')}</h4>
                              <p className="text-2xl font-bold text-primary">{value}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Trend Analysis */}
                      {comparisonReport.trend_analysis && (
                        <div className="mt-6">
                          <h4 className="font-medium mb-3">Trend Analysis</h4>
                          <div className="p-4 bg-blue-50 rounded-lg">
                            <pre className="text-sm whitespace-pre-wrap">
                              {JSON.stringify(comparisonReport.trend_analysis, null, 2)}
                            </pre>
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="quality">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Quality Assessment</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-6">
                      {qualityScores?.map((score, index) => (
                        <div key={index} className="p-4 border rounded-lg">
                          <h4 className="font-medium mb-4">Quality Score #{index + 1}</h4>
                          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                            <div>
                              <span className="text-sm text-gray-600">Image Quality</span>
                              <div className="mt-1">
                                <Progress value={score.image_quality_score || 0} className="h-2" />
                                <span className="text-xs">{score.image_quality_score || 0}%</span>
                              </div>
                            </div>
                            <div>
                              <span className="text-sm text-gray-600">Lighting</span>
                              <div className="mt-1">
                                <Progress value={score.lighting_score || 0} className="h-2" />
                                <span className="text-xs">{score.lighting_score || 0}%</span>
                              </div>
                            </div>
                            <div>
                              <span className="text-sm text-gray-600">Focus</span>
                              <div className="mt-1">
                                <Progress value={score.focus_score || 0} className="h-2" />
                                <span className="text-xs">{score.focus_score || 0}%</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="insights">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">AI Insights & Recommendations</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-6">
                      {/* AI Insights */}
                      {comparisonReport.ai_insights && (
                        <div>
                          <h4 className="font-medium mb-3 flex items-center gap-2">
                            <Eye className="w-4 h-4" />
                            AI Analysis
                          </h4>
                          <div className="p-4 bg-blue-50 rounded-lg">
                            <pre className="text-sm whitespace-pre-wrap">
                              {JSON.stringify(comparisonReport.ai_insights, null, 2)}
                            </pre>
                          </div>
                        </div>
                      )}

                      {/* Recommendations */}
                      <div>
                        <h4 className="font-medium mb-3 flex items-center gap-2">
                          <FileText className="w-4 h-4" />
                          Recommendations
                        </h4>
                        <div className="space-y-3">
                          {comparisonReport.recommendations?.map((rec, index) => (
                            <div key={index} className="flex items-start gap-3 p-3 bg-green-50 rounded-lg">
                              <CheckCircle className="w-4 h-4 text-green-600 mt-0.5" />
                              <span className="text-sm">{rec}</span>
                            </div>
                          ))}
                          {(!comparisonReport.recommendations || comparisonReport.recommendations.length === 0) && (
                            <p className="text-gray-500 text-sm">No specific recommendations available.</p>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          )}
        </>
      )}
    </div>
  );
};