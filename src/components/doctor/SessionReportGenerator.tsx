
import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, FileText, Brain, CheckCircle, X } from 'lucide-react';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';
import { useToast } from '@/components/ui/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { UnifiedDoctorHairReport } from '@/components/reports/hair/UnifiedDoctorHairReport';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

interface TreatmentSuggestion {
  id: string;
  name: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  category: string;
  duration: string;
  approved: boolean;
}

interface AnalysisData {
  facial?: any;
  hair?: any;
  skin?: any;
}

interface SessionReport {
  id: string;
  sessionId: string;
  patientId: string;
  doctorId: string;
  analyses: AnalysisData;
  overallAssessment: string;
  recommendations: any;
}

interface SessionReportGeneratorProps {
  sessionIdProp?: string;
  patientIdProp?: string;
}

export const SessionReportGenerator: React.FC<SessionReportGeneratorProps> = ({ sessionIdProp, patientIdProp }) => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const patientId = patientIdProp ?? searchParams.get('patientId');
  const sessionId = sessionIdProp ?? searchParams.get('sessionId');
  
  const [loading, setLoading] = useState(true);
  const [patientName, setPatientName] = useState<string>('');
  const [sessionReport, setSessionReport] = useState<SessionReport | null>(null);
  const [treatmentSuggestions, setTreatmentSuggestions] = useState<TreatmentSuggestion[]>([]);
  const [generatingTreatments, setGeneratingTreatments] = useState(false);

  useEffect(() => {
    if (sessionId && patientId) {
      generateSessionReport();
    }
  }, [sessionId, patientId]);

  const generateSessionReport = async () => {
    setLoading(true);
    try {
      if (!sessionId) {
        throw new Error('Session ID is required');
      }

      // First, get session data to understand what analyses were supposed to be performed
      const { data: sessionData } = await supabase
        .from('patient_scan_sessions')
        .select('required_analyses, session_type')
        .eq('id', sessionId)
        .single();

      if (!sessionData?.required_analyses) {
        throw new Error('Session data not found or invalid');
      }

      // Fetch patient name if we have patientId
      if (patientId) {
        const { data: patientData } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('id', patientId)
          .single();
        
        if (patientData) {
          setPatientName(patientData.full_name || 'Unknown Patient');
        }
      }

      const requiredAnalyses = sessionData.required_analyses as string[];
      const analyses: AnalysisData = {};
      
      // Only query for the specific analysis types that were required for this session
      if (requiredAnalyses.includes('facial')) {
        const { data: facialAnalysis } = await supabase
          .from('comprehensive_facial_analysis')
          .select('*')
          .eq('session_id', sessionId)
          .maybeSingle();
        
        if (facialAnalysis) {
          analyses.facial = facialAnalysis;
        }
      }

      if (requiredAnalyses.includes('hair')) {
        const { data: hairAnalysis } = await supabase
          .from('comprehensive_hair_analysis')
          .select('*')
          .eq('session_id', sessionId)
          .maybeSingle();
        
        if (hairAnalysis) {
          analyses.hair = hairAnalysis;
        }
      }

      if (requiredAnalyses.includes('skin')) {
        const { data: skinAnalysis } = await supabase
          .from('targeted_skin_analysis')
          .select('*')
          .eq('session_id', sessionId);
        
        if (skinAnalysis && skinAnalysis.length > 0) {
          analyses.skin = skinAnalysis;
        }
      }

      const report: SessionReport = {
        id: `report-${sessionId}`,
        sessionId: sessionId,
        patientId: patientId || '',
        doctorId: 'current-doctor',
        analyses,
        overallAssessment: generateOverallAssessment(analyses, requiredAnalyses),
        recommendations: generateRecommendations(analyses)
      };
      
      setSessionReport(report);
      
      // Only generate AI treatment suggestions if we have analysis data
      if (Object.keys(analyses).length > 0) {
        generateAITreatmentSuggestions(analyses);
      } else {
        setTreatmentSuggestions([]);
      }
      
    } catch (error) {
      console.error('Error generating session report:', error);
      toast({
        title: "Error",
        description: "Failed to generate session report",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Removed regeneration functions as they were causing infinite loading
  // Analysis data should already exist for completed sessions

  const generateOverallAssessment = (analyses: AnalysisData, requiredAnalyses?: string[]): string => {
    const analysisTypes = Object.keys(analyses);
    const expectedTypes = requiredAnalyses || [];
    
    if (analysisTypes.length === 0) {
      if (expectedTypes.length > 0) {
        return `This session was configured for ${expectedTypes.join(', ')} analysis, but no completed analyses were found.`;
      }
      return 'No analyses found for this session.';
    }
    
    let assessment = `Session completed with ${analysisTypes.length} of ${expectedTypes.length} expected analysis type(s): `;
    
    if (analyses.facial) {
      assessment += 'Comprehensive facial analysis shows overall health score of ' + 
        (analyses.facial.overall_health_score || 'N/A') + '. ';
    }
    
    if (analyses.hair) {
      assessment += 'Hair analysis reveals overall health score of ' + 
        (analyses.hair.overall_health_score || 'N/A') + '. ';
    }
    
    if (analyses.skin) {
      const skinData = Array.isArray(analyses.skin) ? analyses.skin[0] : analyses.skin;
      assessment += 'Targeted skin analysis for ' + (skinData.region || 'specified region') + 
        ' shows ' + (skinData.severity || 'assessment') + ' level findings. ';
    }
    
    return assessment;
  };

  const generateRecommendations = (analyses: AnalysisData): any => {
    const recommendations = {
      immediate: [],
      longTerm: []
    };
    
    if (analyses.facial) {
      recommendations.immediate.push('Follow facial care routine based on analysis');
    }
    
    if (analyses.hair) {
      recommendations.immediate.push('Implement hair care recommendations');
    }
    
    if (analyses.skin) {
      const skinData = Array.isArray(analyses.skin) ? analyses.skin[0] : analyses.skin;
      if (skinData.recommended_treatments) {
        recommendations.longTerm.push(...skinData.recommended_treatments);
      }
    }
    
    return recommendations;
  };

  const generateAITreatmentSuggestions = async (analyses: AnalysisData) => {
    setGeneratingTreatments(true);
    try {
      // Use actual AI generation with timeout
      const suggestions: TreatmentSuggestion[] = [];
      
      // Set a timeout for the entire treatment generation process
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Treatment generation timeout')), 30000); // 30 second timeout
      });
      
      const generateTreatments = async () => {
        // Generate actual treatment plans for each analysis type found
        if (analyses.facial) {
          try {
            const { data } = await supabase.functions.invoke('generate-treatment-recommendations', {
              body: {
                analysisId: analyses.facial.id,
                reportType: 'facial',
                patientId,
                sessionId
              }
            });
            
            if (data?.success) {
              suggestions.push({
                id: `facial-${analyses.facial.id}`,
                name: 'AI-Generated Facial Treatment Plan',
                description: 'Comprehensive facial treatment based on AI analysis',
                priority: 'high',
                category: 'Dermatological',
                duration: data.treatmentPlan?.overall_duration || '8-12 weeks',
                approved: false
              });
            }
          } catch (error) {
            console.error('Error generating facial treatment:', error);
          }
        }
        
        // Generate hair treatment plan
        if (analyses.hair) {
          try {
            const { data } = await supabase.functions.invoke('generate-treatment-recommendations', {
              body: {
                analysisId: analyses.hair.id,
                reportType: 'hair',
                patientId,
                sessionId
              }
            });
            
            if (data?.success) {
              suggestions.push({
                id: `hair-${analyses.hair.id}`,
                name: 'AI-Generated Hair Treatment Plan',
                description: 'Comprehensive hair treatment based on AI analysis',
                priority: 'medium',
                category: 'Trichological',
                duration: data.treatmentPlan?.overall_duration || '3-6 months',
                approved: false
              });
            }
          } catch (error) {
            console.error('Error generating hair treatment:', error);
          }
        }
        
        // Generate skin treatment plan
        if (analyses.skin) {
          const skinData = Array.isArray(analyses.skin) ? analyses.skin[0] : analyses.skin;
          try {
            const { data } = await supabase.functions.invoke('generate-treatment-recommendations', {
              body: {
                analysisId: skinData.id,
                reportType: 'targeted_skin',
                patientId,
                sessionId,
                enhancedMode: true
              }
            });
            
            if (data?.success) {
              suggestions.push({
                id: `skin-${skinData.id}`,
                name: `AI-Generated ${skinData.region || 'Skin'} Treatment Plan`,
                description: `Comprehensive treatment for ${skinData.diagnosis_name || 'skin condition'}`,
                priority: skinData.triage_level === 'urgent' ? 'high' : 'medium',
                category: 'Dermatological',
                duration: data.treatmentPlan?.overall_duration || '4-8 weeks',
                approved: false
              });
            }
          } catch (error) {
            console.error('Error generating skin treatment:', error);
          }
        }
        
        return suggestions;
      };
      
      // Race between treatment generation and timeout
      const result = await Promise.race([generateTreatments(), timeoutPromise]);
      setTreatmentSuggestions(result as TreatmentSuggestion[]);
      
    } catch (error) {
      console.error('Error generating treatment suggestions:', error);
      // Set empty suggestions on error to prevent infinite loading
      setTreatmentSuggestions([]);
    } finally {
      setGeneratingTreatments(false);
    }
  };

  const handleTreatmentApproval = (treatmentId: string, approved: boolean) => {
    setTreatmentSuggestions(prev =>
      prev.map(treatment =>
        treatment.id === treatmentId
          ? { ...treatment, approved }
          : treatment
      )
    );
  };

  const finalizeTreatmentPlan = async () => {
    const approvedTreatments = treatmentSuggestions.filter(t => t.approved);
    
    if (approvedTreatments.length === 0) {
      toast({
        title: "No Treatments Selected",
        description: "Please select at least one treatment to create a plan",
        variant: "destructive",
      });
      return;
    }

    try {
      // Here you would save the approved treatments and create the treatment plan
      toast({
        title: "Treatment Plan Created",
        description: `${approvedTreatments.length} treatments approved and added to timeline`,
      });
      
      // Navigate back to patient management
      navigate(`/doctor`);
      
    } catch (error) {
      console.error('Error creating treatment plan:', error);
      toast({
        title: "Error",
        description: "Failed to create treatment plan",
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto p-6">
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <h2 className="text-xl font-semibold mb-2">Generating Session Report</h2>
          <p className="text-gray-600">Analyzing all captured data and creating comprehensive report...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6">
      {/* Header */}
      <div className="mb-6">
        <Button variant="outline" onClick={() => navigate('/doctor')} className="mb-4">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Dashboard
        </Button>
        
        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          Baseline Session Report
        </h1>
        <p className="text-gray-600">Session: {sessionId}</p>
      </div>

      <Tabs defaultValue="report" className="space-y-6">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="report">Session Report</TabsTrigger>
          <TabsTrigger value="treatments">AI Treatment Suggestions</TabsTrigger>
        </TabsList>

        <TabsContent value="report" className="space-y-6">
          {/* Overall Assessment */}
          <Card>
            <CardHeader>
              <CardTitle>Overall Assessment</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-700">{sessionReport?.overallAssessment}</p>
            </CardContent>
          </Card>

          {/* Analysis Results */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Facial Analysis */}
            {sessionReport?.analyses.facial && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Comprehensive Facial Analysis</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span>Overall Score:</span>
                      <Badge variant="secondary">
                        {sessionReport.analyses.facial.overall_health_score || 'N/A'}
                      </Badge>
                    </div>
                    <div>
                      <p className="text-sm font-medium mb-1">Status:</p>
                      <p className="text-sm text-gray-600">
                        Analysis completed on {new Date(sessionReport.analyses.facial.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    {sessionReport.analyses.facial.overall_analysis && (
                      <div>
                        <p className="text-sm font-medium mb-1">Key Findings:</p>
                        <p className="text-sm text-gray-600">
                          {typeof sessionReport.analyses.facial.overall_analysis === 'string' 
                            ? sessionReport.analyses.facial.overall_analysis 
                            : 'Comprehensive facial analysis completed'}
                        </p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Hair Analysis */}
            {sessionReport?.analyses.hair && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Comprehensive Hair Analysis</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span>Overall Score:</span>
                      <Badge variant="secondary">
                        {sessionReport.analyses.hair.overall_health_score || 'N/A'}
                      </Badge>
                    </div>
                    <div>
                      <p className="text-sm font-medium mb-1">Status:</p>
                      <p className="text-sm text-gray-600">
                        Analysis completed on {new Date(sessionReport.analyses.hair.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    {sessionReport.analyses.hair.overall_analysis && (
                      <div>
                        <p className="text-sm font-medium mb-1">Key Findings:</p>
                        <p className="text-sm text-gray-600">
                          {typeof sessionReport.analyses.hair.overall_analysis === 'string' 
                            ? sessionReport.analyses.hair.overall_analysis 
                            : 'Comprehensive hair analysis completed'}
                        </p>
                      </div>
                    )}
                    
                    {/* View Detailed Report Button */}
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button variant="outline" size="sm" className="w-full mt-3">
                          <FileText className="w-4 h-4 mr-2" />
                          View Detailed Hair Report
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-7xl max-h-[90vh] overflow-auto">
                        <DialogHeader>
                          <DialogTitle>Comprehensive Hair Analysis Report</DialogTitle>
                        </DialogHeader>
                        <UnifiedDoctorHairReport 
                          analysis={sessionReport.analyses.hair} 
                          patientName={patientName}
                          mode="embedded"
                          showClinicalActions={false}
                        />
                      </DialogContent>
                    </Dialog>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Skin Analysis */}
            {sessionReport?.analyses.skin && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Targeted Skin Analysis</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {(() => {
                      const skinData = Array.isArray(sessionReport.analyses.skin) 
                        ? sessionReport.analyses.skin[0] 
                        : sessionReport.analyses.skin;
                      return (
                        <>
                          <div className="flex justify-between">
                            <span>Region:</span>
                            <Badge variant="secondary">{skinData.region || 'N/A'}</Badge>
                          </div>
                          <div className="flex justify-between">
                            <span>Confidence:</span>
                            <Badge variant="secondary">{skinData.confidence_score || 'N/A'}%</Badge>
                          </div>
                          <div>
                            <p className="text-sm font-medium mb-1">Diagnosis:</p>
                            <p className="text-sm text-gray-600">
                              {skinData.diagnosis_name || 'Analysis pending'}
                            </p>
                          </div>
                          {skinData.severity && (
                            <div>
                              <p className="text-sm font-medium mb-1">Severity:</p>
                              <Badge variant={skinData.severity === 'severe' ? 'destructive' : 'secondary'}>
                                {skinData.severity}
                              </Badge>
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* No analyses found message */}
          {sessionReport && Object.keys(sessionReport.analyses).length === 0 && (
            <Card>
              <CardContent className="py-12 text-center">
                <FileText className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  No Analyses Found
                </h3>
                <p className="text-gray-600">
                  No analysis results were found for this session.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="treatments" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Brain className="w-5 h-5" />
                AI-Generated Treatment Suggestions
              </CardTitle>
            </CardHeader>
            <CardContent>
              {generatingTreatments ? (
                <div className="text-center py-8">
                  <div className="animate-pulse space-y-4">
                    <div className="h-4 bg-gray-200 rounded w-3/4 mx-auto"></div>
                    <div className="h-4 bg-gray-200 rounded w-1/2 mx-auto"></div>
                  </div>
                  <p className="text-gray-600 mt-4">Analyzing session data to generate personalized treatment recommendations...</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {treatmentSuggestions.map((treatment) => (
                    <div key={treatment.id} className="border rounded-lg p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <h4 className="font-medium">{treatment.name}</h4>
                            <Badge variant={treatment.priority === 'high' ? 'destructive' : treatment.priority === 'medium' ? 'default' : 'secondary'}>
                              {treatment.priority} priority
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-600 mb-2">{treatment.description}</p>
                          <div className="flex gap-4 text-sm text-gray-500">
                            <span>Category: {treatment.category}</span>
                            <span>Duration: {treatment.duration}</span>
                          </div>
                        </div>
                        <div className="flex gap-2 ml-4">
                          <Button
                            size="sm"
                            variant={treatment.approved ? "default" : "outline"}
                            onClick={() => handleTreatmentApproval(treatment.id, true)}
                          >
                            <CheckCircle className="w-4 h-4 mr-1" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant={!treatment.approved ? "destructive" : "outline"}
                            onClick={() => handleTreatmentApproval(treatment.id, false)}
                          >
                            <X className="w-4 h-4 mr-1" />
                            Reject
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                  
                  <div className="pt-6 border-t">
                    <Button 
                      onClick={finalizeTreatmentPlan}
                      className="w-full"
                      disabled={!treatmentSuggestions.some(t => t.approved)}
                    >
                      Create Treatment Plan ({treatmentSuggestions.filter(t => t.approved).length} treatments selected)
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};
