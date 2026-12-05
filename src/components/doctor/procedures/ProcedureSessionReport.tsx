import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Download, TrendingUp, TrendingDown, Minus, FileText, AlertCircle, Activity, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { UnifiedDoctorHairReport } from '@/components/reports/hair/UnifiedDoctorHairReport';
import { UnifiedDoctorFacialReport } from '@/components/reports/facial/UnifiedDoctorFacialReport';
import { TargetedSkinHtmlReport } from '@/components/reports/TargetedSkinHtmlReport';
import { SafeMarkdown } from '@/components/ui/SafeMarkdown';

interface ProcedureSessionReportProps {
  sessionId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ProcedureSessionReport: React.FC<ProcedureSessionReportProps> = ({
  sessionId,
  open,
  onOpenChange
}) => {
  const [loading, setLoading] = useState(true);
  const [reportData, setReportData] = useState<any>(null);
  const [sessionData, setSessionData] = useState<any>(null);
  const [comprehensiveAnalysis, setComprehensiveAnalysis] = useState<any>(null);
  const [analysisCategory, setAnalysisCategory] = useState<'hair' | 'facial' | 'targeted' | null>(null);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (open && sessionId) {
      fetchReportData();
    }
  }, [open, sessionId]);

  const fetchReportData = async () => {
    setLoading(true);
    try {
      // Fetch procedure session with report and procedure type
      const { data: session, error: sessionError } = await supabase
        .from('procedure_sessions')
        .select(`
          *,
          procedure_reports(*),
          procedure_bookings!inner(
            *,
            patient:profiles!procedure_bookings_patient_id_fkey(
              full_name,
              email
            ),
            procedure:clinic_procedures!inner(
              procedure_name,
              procedure_category,
              treatment_category_id,
              treatment_categories(
                analysis_category
              )
            )
          )
        `)
        .eq('id', sessionId)
        .single();

      if (sessionError) throw sessionError;

      setSessionData(session);
      
      // Get analysis category from procedure type (normalize skin_facial to facial)
      const category = session.procedure_bookings?.procedure?.treatment_categories?.analysis_category;
      const validCategory = (category === 'hair' || category === 'facial' || category === 'skin_facial' || category === 'targeted') 
        ? (category === 'skin_facial' ? 'facial' : category) 
        : null;
      setAnalysisCategory(validCategory);

      // Fetch comprehensive analysis if analysis_id exists
      if (session.analysis_id && validCategory) {
        if (validCategory === 'hair') {
          const { data: hairAnalysis, error: hairError } = await supabase
            .from('comprehensive_hair_analysis')
            .select('*')
            .eq('id', session.analysis_id)
            .single();
          
          if (!hairError && hairAnalysis) {
            setComprehensiveAnalysis(hairAnalysis);
          }
        } else if (validCategory === 'targeted') {
          const { data: targetedAnalysis, error: targetedError } = await supabase
            .from('targeted_skin_analysis')
            .select('*')
            .eq('id', session.analysis_id)
            .single();
          
          if (!targetedError && targetedAnalysis) {
            setComprehensiveAnalysis(targetedAnalysis);
          }
        } else if (validCategory === 'facial') {
          const { data: facialAnalysis, error: facialError } = await supabase
            .from('comprehensive_facial_analysis')
            .select('*')
            .eq('id', session.analysis_id)
            .single();
          
          if (!facialError && facialAnalysis) {
            setComprehensiveAnalysis(facialAnalysis);
          }
        }
      }
      
      if (session.procedure_reports && session.procedure_reports.length > 0) {
        setReportData(session.procedure_reports[0]);
      } else {
        setReportData(null);
      }
    } catch (error) {
      console.error('Error fetching report:', error);
      toast({
        title: 'Error',
        description: 'Failed to load procedure report',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const getTrendIcon = (trend: string) => {
    if (trend === 'Improving') return <TrendingUp className="h-4 w-4 text-green-600" />;
    if (trend === 'Declining') return <TrendingDown className="h-4 w-4 text-red-600" />;
    return <Minus className="h-4 w-4 text-gray-600" />;
  };

  const getTrendColor = (trend: string) => {
    if (trend === 'Improving') return 'text-green-600';
    if (trend === 'Declining') return 'text-red-600';
    return 'text-gray-600';
  };

  const handleGenerateReport = async () => {
    if (!sessionData?.analysis_id || !analysisCategory) {
      toast({
        title: 'Error',
        description: 'Missing analysis data. Please ensure the session has a valid analysis.',
        variant: 'destructive',
      });
      return;
    }

    setIsGeneratingReport(true);
    try {
      const { error } = await supabase.functions.invoke('manual-fix-procedure-session', {
        body: {
          sessionId: sessionId,
          analysisId: sessionData.analysis_id,
          analysisType: analysisCategory
        }
      });

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'Report generated successfully',
      });

      // Refresh the report data
      await fetchReportData();
    } catch (error) {
      console.error('Error generating report:', error);
      toast({
        title: 'Error',
        description: 'Failed to generate report. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const renderBaselineReport = () => {
    if (!reportData?.report_data) return null;
    const data = reportData.report_data;

    return (
      <div className="space-y-6">
        {/* Baseline Metrics */}
        {data.baseline_metrics && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Baseline Assessment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="text-sm text-muted-foreground">Overall Condition Score</span>
                  <p className="text-2xl font-bold">{data.baseline_metrics.overall_condition_score}/10</p>
                </div>
                <div>
                  <span className="text-sm text-muted-foreground">Severity Level</span>
                  <Badge variant="outline" className="mt-1">
                    {data.baseline_metrics.severity_level}
                  </Badge>
                </div>
              </div>

              {data.baseline_metrics.key_measurements && (
                <div>
                  <h4 className="font-semibold mb-2">Key Measurements</h4>
                  <div className="space-y-2">
                    {data.baseline_metrics.key_measurements.map((measurement: any, idx: number) => (
                      <div key={idx} className="flex justify-between items-center p-2 bg-muted rounded">
                        <span className="text-sm">{measurement.metric}</span>
                        <span className="font-semibold">
                          {measurement.value} {measurement.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Clinical Findings */}
        {data.clinical_findings && data.clinical_findings.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Clinical Findings</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {data.clinical_findings.map((finding: any, idx: number) => (
                  <div key={idx} className="flex items-start gap-2 p-3 border rounded">
                    <AlertCircle className="h-5 w-5 text-amber-500 mt-0.5" />
                    <div>
                      <Badge variant="outline" className="mb-1">{finding.severity}</Badge>
                      <p className="text-sm">{finding.location}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Expected Outcomes */}
        {data.expected_outcomes && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Expected Outcomes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <span className="text-sm text-muted-foreground">Realistic Improvement</span>
                <p className="text-lg font-semibold">{data.expected_outcomes.realistic_improvement}%</p>
              </div>
              <div>
                <span className="text-sm text-muted-foreground">Timeline</span>
                <p className="text-sm">{data.expected_outcomes.timeline}</p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Initial Recommendations */}
        {data.initial_recommendations && data.initial_recommendations.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Initial Recommendations</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {data.initial_recommendations.map((rec: string, idx: number) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-primary mt-1">•</span>
                    <span className="text-sm">{rec}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>
    );
  };

  const renderProgressReport = () => {
    if (!reportData?.report_data) return null;
    const data = reportData.report_data;

    return (
      <div className="space-y-6">
        {/* Progress Metrics */}
        {data.progress_metrics && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Progress Overview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <span className="text-sm text-muted-foreground">Overall Improvement</span>
                <p className="text-3xl font-bold text-green-600">
                  +{data.progress_metrics.overall_improvement}%
                </p>
              </div>

              {data.progress_metrics.metric_changes && (
                <div>
                  <h4 className="font-semibold mb-3">Metric Changes</h4>
                  <div className="space-y-3">
                    {data.progress_metrics.metric_changes.map((change: any, idx: number) => (
                      <div key={idx} className="p-3 border rounded space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{change.metric}</span>
                          <div className="flex items-center gap-2">
                            {getTrendIcon(change.trend)}
                            <span className={`font-semibold ${getTrendColor(change.trend)}`}>
                              {change.change > 0 ? '+' : ''}{change.change}
                            </span>
                          </div>
                        </div>
                        <div className="flex justify-between text-sm text-muted-foreground">
                          <span>Baseline: {change.baseline}</span>
                          <span>Current: {change.current}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Clinical Progress */}
        {data.clinical_progress && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Clinical Progress</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {data.clinical_progress.summary && (
                <div>
                  <h4 className="font-semibold mb-2">Summary</h4>
                  <p className="text-sm">{data.clinical_progress.summary}</p>
                </div>
              )}

              {data.clinical_progress.improvements && data.clinical_progress.improvements.length > 0 && (
                <div>
                  <h4 className="font-semibold mb-2 text-green-600">Improvements</h4>
                  <ul className="space-y-1">
                    {data.clinical_progress.improvements.map((improvement: string, idx: number) => (
                      <li key={idx} className="flex items-start gap-2 text-sm">
                        <TrendingUp className="h-4 w-4 text-green-600 mt-0.5" />
                        <span>{improvement}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {data.clinical_progress.concerns && data.clinical_progress.concerns.length > 0 && (
                <div>
                  <h4 className="font-semibold mb-2 text-amber-600">Areas of Concern</h4>
                  <ul className="space-y-1">
                    {data.clinical_progress.concerns.map((concern: string, idx: number) => (
                      <li key={idx} className="flex items-start gap-2 text-sm">
                        <AlertCircle className="h-4 w-4 text-amber-600 mt-0.5" />
                        <span>{concern}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Treatment Response */}
        {data.treatment_response && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Treatment Response</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <span className="text-sm text-muted-foreground">Effectiveness Score</span>
                <p className="text-2xl font-bold">{data.treatment_response.effectiveness_score}/10</p>
              </div>
              <p className="text-sm">{data.treatment_response.assessment}</p>
            </CardContent>
          </Card>
        )}

        {/* Next Session Recommendations */}
        {data.next_session_recommendations && data.next_session_recommendations.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Next Session Recommendations</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {data.next_session_recommendations.map((rec: string, idx: number) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-primary mt-1">•</span>
                    <span className="text-sm">{rec}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // Show message if no comprehensive analysis and no report
  if (!comprehensiveAnalysis && !reportData) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>No Data Available</DialogTitle>
          </DialogHeader>
          <div className="text-center py-8">
            <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">
              No analysis or report has been generated for this session yet.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  const isBaseline = reportData?.report_type === 'baseline';
  const patientName = sessionData?.procedure_bookings?.patient?.full_name || 'Patient';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-7xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {sessionData?.procedure_bookings?.procedure?.procedure_name} - Session {sessionData?.session_number}
          </DialogTitle>
          <div className="flex items-center gap-4 text-sm text-muted-foreground mt-2">
            <span>Patient: {patientName}</span>
            {reportData && (
              <>
                <Badge variant={isBaseline ? 'default' : 'secondary'}>
                  {isBaseline ? 'Baseline Report' : 'Progress Report'}
                </Badge>
                <span>{format(new Date(reportData.generated_at), 'MMM dd, yyyy')}</span>
              </>
            )}
          </div>
        </DialogHeader>

        <Tabs defaultValue="comprehensive" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="comprehensive" className="gap-2">
              <Activity className="h-4 w-4" />
              Comprehensive Analysis
            </TabsTrigger>
            <TabsTrigger value="procedure" className="gap-2">
              <FileText className="h-4 w-4" />
              Procedure Progress
            </TabsTrigger>
          </TabsList>

          <TabsContent value="comprehensive" className="mt-6">
            {comprehensiveAnalysis ? (
              <div className="space-y-6">
                {analysisCategory === 'hair' && (
                  <UnifiedDoctorHairReport
                    analysis={comprehensiveAnalysis}
                    patientName={patientName}
                    mode="embedded"
                    showClinicalActions={false}
                  />
                )}
                {analysisCategory === 'facial' && (
                  <UnifiedDoctorFacialReport
                    analysis={comprehensiveAnalysis}
                    patientName={patientName}
                    mode="embedded"
                    showClinicalActions={false}
                  />
                )}
                {analysisCategory === 'targeted' && (
                  <TargetedSkinHtmlReport
                    htmlReport={comprehensiveAnalysis?.html_report || ''}
                    analysisData={comprehensiveAnalysis}
                    patientName={patientName}
                  />
                )}
              </div>
            ) : (
              <div className="text-center py-12">
                <Activity className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">
                  No comprehensive analysis available for this session.
                </p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="procedure" className="mt-6">
            {reportData ? (
              reportData.report_data?.raw_markdown ? (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">
                      {isBaseline ? 'Baseline Assessment Report' : 'Progress Assessment Report'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <SafeMarkdown 
                      content={reportData.report_data.raw_markdown} 
                      className="prose prose-sm max-w-none
                        prose-headings:text-foreground prose-headings:font-semibold
                        prose-h1:text-2xl prose-h2:text-xl prose-h3:text-lg
                        prose-p:text-foreground prose-p:leading-relaxed
                        prose-strong:text-foreground prose-strong:font-semibold
                        prose-ul:text-foreground prose-ol:text-foreground
                        prose-li:text-foreground prose-li:marker:text-primary
                        prose-a:text-primary hover:prose-a:text-primary/80
                        prose-code:text-foreground prose-code:bg-muted prose-code:px-1 prose-code:rounded
                        prose-pre:bg-muted prose-pre:text-foreground
                        prose-blockquote:border-l-primary prose-blockquote:text-muted-foreground
                        prose-table:text-foreground prose-th:bg-muted prose-td:border-border
                      "
                    />
                  </CardContent>
                </Card>
              ) : (
                isBaseline ? renderBaselineReport() : renderProgressReport()
              )
            ) : (
              <div className="text-center py-12">
                <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground mb-4">
                  Report pending generation
                </p>
                <p className="text-sm text-muted-foreground mb-6">
                  The procedure progress report should generate automatically. If it hasn't, you can generate it manually.
                </p>
                <Button
                  onClick={handleGenerateReport}
                  disabled={isGeneratingReport || !sessionData?.analysis_id}
                  className="gap-2"
                >
                  {isGeneratingReport ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Generating Report...
                    </>
                  ) : (
                    <>
                      <FileText className="h-4 w-4" />
                      Generate Report Now
                    </>
                  )}
                </Button>
              </div>
            )}
          </TabsContent>
        </Tabs>

        <div className="flex justify-end gap-2 mt-6 pt-4 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button disabled={!reportData}>
            <Download className="h-4 w-4 mr-2" />
            Download PDF
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};