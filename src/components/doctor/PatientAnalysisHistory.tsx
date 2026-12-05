import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { 
  TrendingUp, 
  TrendingDown, 
  Minus, 
  Eye, 
  Calendar, 
  Activity,
  AlertTriangle,
  CheckCircle,
  Clock,
  BarChart3
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface AnalysisHistoryProps {
  patientId: string;
  doctorId: string;
}

interface AnalysisRecord {
  id: string;
  analysis_type: string;
  analysis_context: string;
  overall_health_score: number;
  created_at: string;
  session_id?: string;
  image_urls: any;
  recommendations: string[];
  warnings: string[];
}

export const PatientAnalysisHistory: React.FC<AnalysisHistoryProps> = ({ 
  patientId, 
  doctorId 
}) => {
  const [analyses, setAnalyses] = useState<AnalysisRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedType, setSelectedType] = useState<string>('all');
  const navigate = useNavigate();

  useEffect(() => {
    fetchAnalysisHistory();
  }, [patientId, doctorId]);

  const fetchAnalysisHistory = async () => {
    try {
      // Fetch from unified analysis_results table
      const { data: analysisData, error: analysisError } = await supabase
        .from('analysis_results')
        .select('*')
        .eq('patient_id', patientId)
        .eq('doctor_id', doctorId)
        .order('created_at', { ascending: false });

      if (analysisError) throw analysisError;

      // Also fetch from comprehensive_hair_analysis for backward compatibility
      const { data: hairData, error: hairError } = await supabase
        .from('comprehensive_hair_analysis')
        .select('*')
        .eq('patient_id', patientId)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (hairError) {
        console.error('Error fetching legacy hair analyses:', hairError);
      }

      // Combine results - prioritize analysis_results, add hair data if not already there
      const combinedData: AnalysisRecord[] = [...(analysisData || [])];
      
      if (hairData && hairData.length > 0) {
        hairData.forEach((hair: any) => {
          // Only add if not already in analysis_results
          const exists = analysisData?.some(a => 
            a.analysis_type === 'hair' && 
            Math.abs(new Date(a.created_at).getTime() - new Date(hair.created_at).getTime()) < 1000
          );
          
          if (!exists) {
            combinedData.push({
              id: hair.id,
              analysis_type: 'hair',
              analysis_context: 'doctor_supervised',
              overall_health_score: hair.overall_health_score || 75,
              created_at: hair.created_at,
              session_id: hair.session_id,
              image_urls: {
                frontal: hair.frontal_image_url,
                crown: hair.crown_image_url,
                left_side: hair.left_side_image_url,
                right_side: hair.right_side_image_url,
                back: hair.back_image_url,
                macro: hair.macro_image_url
              },
              recommendations: [],
              warnings: []
            });
          }
        });
      }

      // Sort by created_at
      combinedData.sort((a, b) => 
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      setAnalyses(combinedData);
    } catch (error) {
      console.error('Error fetching analysis history:', error);
    } finally {
      setLoading(false);
    }
  };

  const getAnalysisTypeIcon = (type: string) => {
    switch (type) {
      case 'skin_facial':
      case 'skin':
        return '🔍';
      case 'hair':
        return '💇';
      case 'targeted_skin':
        return '🎯';
      default:
        return '📊';
    }
  };

  const getHealthScoreTrend = (currentScore: number, previousScore?: number) => {
    if (!previousScore) return <Minus className="h-4 w-4 text-gray-400" />;
    
    if (currentScore > previousScore) {
      return <TrendingUp className="h-4 w-4 text-green-500" />;
    } else if (currentScore < previousScore) {
      return <TrendingDown className="h-4 w-4 text-red-500" />;
    }
    return <Minus className="h-4 w-4 text-gray-400" />;
  };

  const getHealthScoreBadge = (score: number) => {
    if (score >= 85) return <Badge className="bg-green-100 text-green-800">Excellent</Badge>;
    if (score >= 70) return <Badge className="bg-blue-100 text-blue-800">Good</Badge>;
    if (score >= 50) return <Badge className="bg-yellow-100 text-yellow-800">Fair</Badge>;
    return <Badge className="bg-red-100 text-red-800">Poor</Badge>;
  };

  const handleViewAnalysis = (analysis: AnalysisRecord) => {
  if (analysis.analysis_type === 'hair') {
      navigate(`/doctor/report/hair/${analysis.id}?patientId=${patientId}`);
    } else if (analysis.analysis_type === 'skin_facial') {
      navigate(`/doctor/report/facial/${analysis.id}?patientId=${patientId}`);
    } else {
      navigate(`/doctor/report/skin/${analysis.id}?patientId=${patientId}`);
    }
  };

  const filteredAnalyses = selectedType === 'all' 
    ? analyses 
    : analyses.filter(a => a.analysis_type === selectedType);

  const analysisTypes = [...new Set(analyses.map(a => a.analysis_type))];

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5" />
          Analysis History
        </CardTitle>
        <CardDescription>
          Complete record of patient analyses and health score progression
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs value={selectedType} onValueChange={setSelectedType} className="w-full">
          <TabsList className="grid w-full grid-cols-auto">
            <TabsTrigger value="all">All Types</TabsTrigger>
            {analysisTypes.map(type => (
              <TabsTrigger key={type} value={type} className="capitalize">
                {type.replace('_', ' ')}
              </TabsTrigger>
            ))}
          </TabsList>
          
          <TabsContent value={selectedType} className="mt-6">
            {filteredAnalyses.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Activity className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No analysis history available for this patient.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredAnalyses.map((analysis, index) => {
                  const previousAnalysis = filteredAnalyses[index + 1];
                  const trendIcon = getHealthScoreTrend(
                    analysis.overall_health_score, 
                    previousAnalysis?.overall_health_score
                  );
                  
                  return (
                    <Card key={analysis.id} className="border-l-4 border-l-primary/20">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                              <span className="text-2xl">
                                {getAnalysisTypeIcon(analysis.analysis_type)}
                              </span>
                              <div>
                                <h4 className="font-semibold text-gray-900 capitalize">
                                  {analysis.analysis_type.replace('_', ' ')} Analysis
                                </h4>
                                <div className="flex items-center gap-2 text-sm text-gray-500">
                                  <Calendar className="h-4 w-4" />
                                  {format(new Date(analysis.created_at), 'MMM dd, yyyy • HH:mm')}
                                  <Badge variant="outline" className="text-xs">
                                    {analysis.analysis_context.replace('_', ' ')}
                                  </Badge>
                                </div>
                              </div>
                            </div>
                            
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-3">
                              <div className="flex items-center gap-2">
                                <span className="text-sm text-gray-600">Health Score:</span>
                                <div className="flex items-center gap-1">
                                  <span className="font-semibold">
                                    {analysis.overall_health_score}/100
                                  </span>
                                  {trendIcon}
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm text-gray-600">Status:</span>
                                {getHealthScoreBadge(analysis.overall_health_score)}
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm text-gray-600">Recommendations:</span>
                                <span className="text-sm font-medium">
                                  {analysis.recommendations?.length || 0}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm text-gray-600">Warnings:</span>
                                <div className="flex items-center gap-1">
                                  {analysis.warnings?.length > 0 && (
                                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                                  )}
                                  <span className="text-sm font-medium">
                                    {analysis.warnings?.length || 0}
                                  </span>
                                </div>
                              </div>
                            </div>
                            
                            {(analysis.recommendations?.length > 0 || analysis.warnings?.length > 0) && (
                              <div className="space-y-2">
                                {analysis.warnings?.length > 0 && (
                                  <div className="flex items-start gap-2">
                                    <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5" />
                                    <div className="text-sm">
                                      <span className="font-medium text-amber-700">Warnings: </span>
                                      <span className="text-gray-600">
                                        {analysis.warnings.slice(0, 2).join(', ')}
                                        {analysis.warnings.length > 2 && ' ...'}
                                      </span>
                                    </div>
                                  </div>
                                )}
                                {analysis.recommendations?.length > 0 && (
                                  <div className="flex items-start gap-2">
                                    <CheckCircle className="h-4 w-4 text-green-500 mt-0.5" />
                                    <div className="text-sm">
                                      <span className="font-medium text-green-700">Key Recommendations: </span>
                                      <span className="text-gray-600">
                                        {analysis.recommendations.slice(0, 2).join(', ')}
                                        {analysis.recommendations.length > 2 && ' ...'}
                                      </span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                          
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleViewAnalysis(analysis)}
                            className="ml-4"
                          >
                            <Eye className="h-4 w-4 mr-2" />
                            View Report
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};