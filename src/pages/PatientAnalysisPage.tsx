import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useComparisonAnalysis } from '@/hooks/useComparisonAnalysis';
import { supabase } from '@/integrations/supabase/client';
import { ComparisonDetailsModal } from '@/components/doctor/ComparisonDetailsModal';
import { RecommendationJourney } from '@/components/doctor/comparison/RecommendationJourney';
import { 
  ArrowLeft, 
  TrendingUp, 
  Calendar, 
  FileText, 
  Download,
  Eye,
  Loader2,
  GitBranch
} from 'lucide-react';

interface SessionData {
  id: string;
  session_type: string;
  created_at: string;
  baseline_session_id?: string;
  has_facial_analysis: boolean;
  has_hair_analysis: boolean;
  has_skin_analysis: boolean;
}

interface PatientData {
  id: string;
  name: string;
  email: string;
  baseline_sessions: SessionData[];
  followup_sessions: SessionData[];
}

export default function PatientAnalysisPage() {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useDoctorAuth();
  const { generateComparison, isLoading: generatingComparison } = useComparisonAnalysis();

  const [patient, setPatient] = useState<PatientData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedBaseline, setSelectedBaseline] = useState<string>('');
  const [selectedFollowup, setSelectedFollowup] = useState<string>('');
  const [selectedAnalysisType, setSelectedAnalysisType] = useState<string>('facial');
  const [comparisons, setComparisons] = useState<any[]>([]);
  const [selectedComparison, setSelectedComparison] = useState<any | null>(null);
  const [activeTab, setActiveTab] = useState('comparison');
  const [showComparisonModal, setShowComparisonModal] = useState(false);

  // Get filtered follow-up sessions based on selected baseline
  const getFilteredFollowupSessions = () => {
    if (!selectedBaseline || !patient) return patient?.followup_sessions?.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) || [];
    return patient.followup_sessions
      .filter(session => session.baseline_session_id === selectedBaseline)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  };

  // Get filtered baseline sessions based on selected analysis type
  const getFilteredBaselineSessions = () => {
    if (!patient) return [];
    return patient.baseline_sessions.filter(session => {
      switch (selectedAnalysisType) {
        case 'facial':
          return session.has_facial_analysis;
        case 'hair':
          return session.has_hair_analysis;
        case 'targeted_skin':
          return session.has_skin_analysis;
        default:
          return true;
      }
    });
  };

  // Get filtered follow-up sessions based on selected analysis type and baseline
  const getFilteredFollowupSessionsByType = () => {
    const baselineFilteredSessions = getFilteredFollowupSessions();
    return baselineFilteredSessions.filter(session => {
      switch (selectedAnalysisType) {
        case 'facial':
          return session.has_facial_analysis;
        case 'hair':
          return session.has_hair_analysis;
        case 'targeted_skin':
          return session.has_skin_analysis;
        default:
          return true;
      }
    });
  };

  useEffect(() => {
    if (patientId && user?.id) {
      loadPatientData();
      loadExistingComparisons();
    }
  }, [patientId, user?.id]);

  const loadPatientData = async () => {
    try {
      setLoading(true);

      // Get patient profile
      const { data: patientProfile, error: profileError } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .eq('id', patientId)
        .single();

      if (profileError) throw profileError;

      // Get patient sessions
      const { data: sessions, error: sessionsError } = await supabase
        .from('patient_scan_sessions')
        .select(`
          id,
          session_type,
          created_at,
          baseline_session_id
        `)
        .eq('patient_id', patientId)
        .eq('doctor_id', user?.id)
        .order('created_at', { ascending: false });

      if (sessionsError) throw sessionsError;

      // Process sessions and check for analysis data
      const processedSessions = await Promise.all(
        sessions.map(async (session) => {
          // Check for facial analysis
          const { data: facialAnalysis } = await supabase
            .from('comprehensive_facial_analysis')
            .select('id')
            .eq('session_id', session.id)
            .maybeSingle();

          // Check for hair analysis
          const { data: hairAnalysis } = await supabase
            .from('comprehensive_hair_analysis')
            .select('id')
            .eq('session_id', session.id)
            .maybeSingle();

          // Check for skin analysis
          const { data: skinAnalysis } = await supabase
            .from('targeted_skin_analysis')
            .select('id')
            .eq('session_id', session.id)
            .maybeSingle();

          return {
            id: session.id,
            session_type: session.session_type,
            created_at: session.created_at,
            baseline_session_id: session.baseline_session_id,
            has_facial_analysis: !!facialAnalysis,
            has_hair_analysis: !!hairAnalysis,
            has_skin_analysis: !!skinAnalysis,
          };
        })
      );

      const baselineSessions = processedSessions.filter(s => s.session_type === 'baseline');
      const followupSessions = processedSessions.filter(s => s.session_type === 'follow_up');

      // Filter baseline sessions to only include those that have follow-ups
      const baselinesWithFollowups = baselineSessions.filter(baseline => 
        followupSessions.some(followup => followup.baseline_session_id === baseline.id)
      );

      setPatient({
        id: patientProfile.id,
        name: patientProfile.full_name || 'Unknown Patient',
        email: patientProfile.email,
        baseline_sessions: baselinesWithFollowups,
        followup_sessions: followupSessions,
      });

      // Auto-select first available sessions
      if (baselinesWithFollowups.length > 0) {
        const firstBaseline = baselinesWithFollowups[0];
        setSelectedBaseline(firstBaseline.id);
        
        // Find the first follow-up session for this baseline, sorted by created_at descending
        const relatedFollowups = followupSessions
          .filter(f => f.baseline_session_id === firstBaseline.id)
          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        
        if (relatedFollowups.length > 0) {
          setSelectedFollowup(relatedFollowups[0].id);
        }
      }

    } catch (error) {
      console.error('Error loading patient data:', error);
      toast({
        title: "Error",
        description: "Failed to load patient data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const loadExistingComparisons = async () => {
    try {
      const { data: comparisonsData, error } = await supabase
        .from('ai_analysis_comparisons')
        .select('*')
        .eq('patient_id', patientId)
        .eq('doctor_id', user?.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setComparisons(comparisonsData || []);
    } catch (error) {
      console.error('Error loading comparisons:', error);
    }
  };

  const handleGenerateComparison = async () => {
    if (!selectedBaseline || !selectedFollowup || !user?.id || !patientId) {
      toast({
        title: "Missing Selection",
        description: "Please select both baseline and follow-up sessions",
        variant: "destructive",
      });
      return;
    }

    try {
      const result = await generateComparison(
        patientId,
        user.id,
        selectedBaseline,
        selectedFollowup,
        selectedAnalysisType,
        ['comprehensive_analysis']
      );

      if (result) {
        toast({
          title: "Success",
          description: "Analysis comparison generated successfully",
        });

        // Reload comparisons and switch to history tab
        await loadExistingComparisons();
        setActiveTab('history');
        setSelectedComparison(result);
        setShowComparisonModal(true);
      }
    } catch (error) {
      console.error('Error generating comparison:', error);
    }
  };

  const getAnalysisTypeColor = (type: string) => {
    switch (type) {
      case 'facial': return 'bg-category-skin-light text-category-skin';
      case 'hair': return 'bg-category-hair-light text-category-hair';
      case 'targeted_skin': return 'bg-category-skin-light text-category-skin';
      default: return 'bg-secondary text-secondary-foreground';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="container mx-auto p-6">
        <Card>
          <CardContent className="text-center py-12">
            <h3 className="text-lg font-medium mb-2">Patient Not Found</h3>
            <p className="text-muted-foreground mb-4">
              Could not find patient data or you don't have access to this patient.
            </p>
            <Button onClick={() => navigate('/doctor/analysis')}>
              Back to Analysis Center
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/doctor/analysis')}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Analysis Center
          </Button>
          <Separator orientation="vertical" className="h-6" />
          <div>
            <h1 className="text-2xl font-bold">{patient.name}</h1>
            <p className="text-muted-foreground">{patient.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => navigate(`/doctor/analysis/${patientId}/timeline`)}
          >
            <Calendar className="w-4 h-4 mr-2" />
            Timeline View
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="comparison">Generate Comparison</TabsTrigger>
          <TabsTrigger value="history">Comparison History</TabsTrigger>
          <TabsTrigger value="journey">
            <GitBranch className="w-3.5 h-3.5 mr-1.5" />
            Journey
          </TabsTrigger>
          <TabsTrigger value="sessions">Session Details</TabsTrigger>
        </TabsList>

        {/* Generate Comparison Tab */}
        <TabsContent value="comparison" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5" />
                Generate Progress Comparison
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Analysis Type Selection */}
              <div>
                <label className="text-sm font-medium mb-2 block">Analysis Type</label>
                <div className="flex gap-2">
                  {['facial', 'hair', 'targeted_skin'].map((type) => (
                    <Button
                      key={type}
                      variant={selectedAnalysisType === type ? "default" : "outline"}
                      size="sm"
                      onClick={() => {
                        setSelectedAnalysisType(type);
                        // Reset selections when analysis type changes
                        setSelectedBaseline('');
                        setSelectedFollowup('');
                      }}
                    >
                      {type === 'targeted_skin' ? 'Targeted Skin' : type.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Session Selection */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Baseline Session */}
                <div>
                  <label className="text-sm font-medium mb-2 block">Baseline Session</label>
                  <div className="space-y-2">
                     {getFilteredBaselineSessions().map((session) => (
                       <Card
                         key={session.id}
                         className={`cursor-pointer transition-colors ${
                           selectedBaseline === session.id 
                             ? 'ring-2 ring-primary' 
                             : 'hover:bg-muted/50'
                         }`}
                         onClick={() => {
                            setSelectedBaseline(session.id);
                            // Auto-select latest related follow-up session with compatible analysis type
                            const relatedFollowups = patient.followup_sessions
                              .filter(f => f.baseline_session_id === session.id)
                              .filter(f => {
                                switch (selectedAnalysisType) {
                                  case 'facial':
                                    return f.has_facial_analysis;
                                  case 'hair':
                                    return f.has_hair_analysis;
                                  case 'targeted_skin':
                                    return f.has_skin_analysis;
                                  default:
                                    return true;
                                }
                              })
                              .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
                            
                            if (relatedFollowups.length > 0) {
                              setSelectedFollowup(relatedFollowups[0].id);
                            } else {
                              setSelectedFollowup('');
                            }
                         }}
                       >
                         <CardContent className="p-3">
                           <div className="flex justify-between items-start">
                             <div>
                               <p className="font-medium">Baseline Session</p>
                               <p className="text-sm text-muted-foreground">
                                 {new Date(session.created_at).toLocaleDateString()}
                               </p>
                               <p className="text-xs text-muted-foreground mt-1">
                                 {patient.followup_sessions.filter(f => f.baseline_session_id === session.id).length} follow-up(s)
                               </p>
                             </div>
                             <div className="flex gap-1">
                               {session.has_facial_analysis && (
                                 <Badge variant="secondary" className="text-xs">Facial</Badge>
                               )}
                               {session.has_hair_analysis && (
                                 <Badge variant="secondary" className="text-xs">Hair</Badge>
                               )}
                               {session.has_skin_analysis && (
                                 <Badge variant="secondary" className="text-xs">Skin</Badge>
                               )}
                             </div>
                           </div>
                         </CardContent>
                      </Card>
                    ))}
                    {getFilteredBaselineSessions().length === 0 && (
                       <p className="text-sm text-muted-foreground text-center py-4">
                         No baseline sessions with {selectedAnalysisType === 'targeted_skin' ? 'targeted skin' : selectedAnalysisType.replace('_', ' ')} analysis available
                       </p>
                    )}
                  </div>
                </div>

                {/* Follow-up Session */}
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Follow-up Session 
                    {selectedBaseline && (
                      <span className="text-muted-foreground font-normal">
                        (linked to selected baseline)
                      </span>
                    )}
                  </label>
                  <div className="space-y-2">
                    {getFilteredFollowupSessionsByType().map((session) => (
                      <Card
                        key={session.id}
                        className={`cursor-pointer transition-colors ${
                          selectedFollowup === session.id 
                            ? 'ring-2 ring-primary' 
                            : 'hover:bg-muted/50'
                        }`}
                        onClick={() => setSelectedFollowup(session.id)}
                      >
                        <CardContent className="p-3">
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-medium">Follow-up Session</p>
                              <p className="text-sm text-muted-foreground">
                                {new Date(session.created_at).toLocaleDateString()}
                              </p>
                              {session.baseline_session_id === selectedBaseline && (
                                <p className="text-xs text-scoring-excellent mt-1">
                                  ✓ Linked to selected baseline
                                </p>
                              )}
                            </div>
                            <div className="flex gap-1">
                              {session.has_facial_analysis && (
                                <Badge variant="secondary" className="text-xs">Facial</Badge>
                              )}
                              {session.has_hair_analysis && (
                                <Badge variant="secondary" className="text-xs">Hair</Badge>
                              )}
                               {session.has_skin_analysis && (
                                 <Badge variant="secondary" className="text-xs">Targeted Skin</Badge>
                               )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                    {getFilteredFollowupSessionsByType().length === 0 && selectedBaseline && (
                      <p className="text-sm text-muted-foreground text-center py-4">
                        No follow-up sessions with {selectedAnalysisType.replace('_', ' ')} analysis linked to selected baseline
                      </p>
                    )}
                    {!selectedBaseline && getFilteredBaselineSessions().length === 0 && (
                      <p className="text-sm text-muted-foreground text-center py-4">
                        No baseline sessions with {selectedAnalysisType.replace('_', ' ')} analysis available
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Generate Button */}
              <div className="pt-4 border-t">
                <Button
                  onClick={handleGenerateComparison}
                  disabled={!selectedBaseline || !selectedFollowup || generatingComparison}
                  className="w-full"
                >
                  {generatingComparison ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Generating Comparison...
                    </>
                  ) : (
                    <>
                      <TrendingUp className="w-4 h-4 mr-2" />
                      Generate AI Comparison
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Comparison History Tab */}
        <TabsContent value="history" className="space-y-4">
          {comparisons.length > 0 ? (
            comparisons.map((comparison) => (
              <Card key={comparison.id}>
                <CardContent className="p-4">
                  <div className="flex justify-between items-start">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Badge className={getAnalysisTypeColor(comparison.analysis_type)}>
                          {comparison.analysis_type.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                        </Badge>
                        <span className="text-sm text-muted-foreground">
                          {new Date(comparison.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      {comparison.comparison_summary && (
                        <p className="text-sm">{comparison.comparison_summary}</p>
                      )}
                      {comparison.improvement_score && (
                        <p className="text-sm font-medium">
                          Improvement Score: {comparison.improvement_score}%
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => {
                        setSelectedComparison(comparison);
                        setShowComparisonModal(true);
                      }}>
                        <Eye className="w-4 h-4 mr-2" />
                        View Details
                      </Button>
                      <Button variant="outline" size="sm">
                        <Download className="w-4 h-4 mr-2" />
                        Export
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
            <Card>
              <CardContent className="text-center py-12">
                <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">No Comparisons Yet</h3>
                <p className="text-muted-foreground mb-4">
                  Generate your first AI comparison to track patient progress.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Sessions Tab */}
        <TabsContent value="sessions" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Baseline Sessions */}
            <div>
              <h3 className="text-lg font-semibold mb-3">Baseline Sessions</h3>
              <div className="space-y-2">
                {patient.baseline_sessions.map((session) => (
                  <Card key={session.id}>
                    <CardContent className="p-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-medium">
                            {new Date(session.created_at).toLocaleDateString()}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {new Date(session.created_at).toLocaleTimeString()}
                          </p>
                        </div>
                        <div className="flex gap-1">
                          {session.has_facial_analysis && (
                            <Badge variant="secondary" className="text-xs">Facial</Badge>
                          )}
                          {session.has_hair_analysis && (
                            <Badge variant="secondary" className="text-xs">Hair</Badge>
                          )}
                          {session.has_skin_analysis && (
                            <Badge variant="secondary" className="text-xs">Skin</Badge>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>

            {/* Follow-up Sessions */}
            <div>
              <h3 className="text-lg font-semibold mb-3">Follow-up Sessions</h3>
              <div className="space-y-2">
                {patient.followup_sessions.map((session) => (
                  <Card key={session.id}>
                    <CardContent className="p-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-medium">
                            {new Date(session.created_at).toLocaleDateString()}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {new Date(session.created_at).toLocaleTimeString()}
                          </p>
                        </div>
                        <div className="flex gap-1">
                          {session.has_facial_analysis && (
                            <Badge variant="secondary" className="text-xs">Facial</Badge>
                          )}
                          {session.has_hair_analysis && (
                            <Badge variant="secondary" className="text-xs">Hair</Badge>
                          )}
                          {session.has_skin_analysis && (
                            <Badge variant="secondary" className="text-xs">Skin</Badge>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </div>
        </TabsContent>

        {/* Recommendation Journey Tab */}
        <TabsContent value="journey" className="space-y-6">
          {patientId && user?.id && comparisons.length >= 1 ? (
            <RecommendationJourney
              patientId={patientId}
              doctorId={user.id}
              analysisType={selectedAnalysisType === 'targeted_skin' ? 'targeted_skin' : selectedAnalysisType}
            />
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <GitBranch className="w-8 h-8 mx-auto mb-3 text-muted-foreground/40" />
                <h3 className="text-lg font-medium mb-2">No Journey Data Yet</h3>
                <p className="text-muted-foreground text-sm">
                  Generate at least one comparison to see how recommendations evolve over time.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Comparison Details Modal */}
      <ComparisonDetailsModal
        isOpen={showComparisonModal}
        onClose={() => setShowComparisonModal(false)}
        comparison={selectedComparison}
        patientId={patientId || ''}
        doctorId={user?.id || ''}
      />
    </div>
  );
}