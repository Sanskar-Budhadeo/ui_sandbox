import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { 
  TrendingUp, 
  TrendingDown, 
  Minus,
  Calendar,
  ArrowRight,
  LineChart,
  Activity,
  Sparkles,
  Loader2
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface SessionData {
  sessionId: string;
  sessionDate: string;
  analysisId: string;
  overallScore?: number;
  keyMetrics?: any;
}

interface MultiSessionTimelineProps {
  patientId: string;
  currentSessionId: string;
  analysisType: 'facial' | 'skin' | 'hair';
}

export const MultiSessionTimeline: React.FC<MultiSessionTimelineProps> = ({ 
  patientId, 
  currentSessionId,
  analysisType 
}) => {
  const [sessions, setSessions] = useState<SessionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSessions, setSelectedSessions] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    loadSessionHistory();
  }, [patientId, analysisType]);

  const loadSessionHistory = async () => {
    try {
      setLoading(true);

      // Get all sessions for patient
      const { data: allSessions, error: sessionsError } = await supabase
        .from('patient_scan_sessions')
        .select('id, session_date, session_type')
        .eq('patient_id', patientId)
        .order('session_date', { ascending: true });

      if (sessionsError) throw sessionsError;

      if (!allSessions || allSessions.length === 0) {
        setSessions([]);
        setLoading(false);
        return;
      }

      const sessionIds = allSessions.map(s => s.id);
      
      // Fetch analyses based on type
      let analyses: any[] = [];
      
      if (analysisType === 'facial') {
        const { data, error } = await supabase
          .from('comprehensive_facial_analysis')
          .select('id, session_id, overall_analysis')
          .in('session_id', sessionIds);
        if (error) throw error;
        analyses = data || [];
      } else if (analysisType === 'skin') {
        const { data, error } = await supabase
          .from('targeted_skin_analysis')
          .select('id, session_id, analysis_data')
          .in('session_id', sessionIds);
        if (error) throw error;
        analyses = data || [];
      } else if (analysisType === 'hair') {
        const { data, error } = await supabase
          .from('comprehensive_hair_analysis')
          .select('id, session_id, overall_health_score, overall_analysis')
          .in('session_id', sessionIds);
        if (error) throw error;
        analyses = data || [];
      }

      // Map sessions with their analyses
      const sessionData: SessionData[] = allSessions
        .map(session => {
          const analysis = analyses?.find((a: any) => a.session_id === session.id);
          if (!analysis) return null;

          let overallScore;
          if (analysisType === 'facial' && analysis.overall_analysis) {
            overallScore = analysis.overall_analysis?.overall_score || 0;
          } else if (analysisType === 'hair') {
            overallScore = analysis.overall_health_score || 0;
          } else if (analysisType === 'skin' && analysis.analysis_data) {
            // Extract score from skin analysis data if available
            overallScore = analysis.analysis_data?.overall_score || 0;
          }

          return {
            sessionId: session.id,
            sessionDate: session.session_date,
            analysisId: analysis.id,
            overallScore,
            keyMetrics: analysis.overall_analysis || analysis.analysis_data || {}
          };
        })
        .filter(s => s !== null) as SessionData[];

      setSessions(sessionData);
      
      // Auto-select current session and up to 2 previous sessions
      const currentIndex = sessionData.findIndex(s => s.sessionId === currentSessionId);
      if (currentIndex !== -1) {
        const autoSelected = sessionData
          .slice(Math.max(0, currentIndex - 2), currentIndex + 1)
          .map(s => s.sessionId);
        setSelectedSessions(autoSelected);
      }

    } catch (error) {
      console.error('Error loading session history:', error);
      toast({
        title: "Error",
        description: "Failed to load session history",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const toggleSessionSelection = (sessionId: string) => {
    setSelectedSessions(prev => {
      if (prev.includes(sessionId)) {
        return prev.filter(id => id !== sessionId);
      } else if (prev.length < 6) { // Limit to 6 sessions
        return [...prev, sessionId];
      } else {
        toast({
          title: "Selection Limit",
          description: "You can compare up to 6 sessions at a time",
          variant: "destructive",
        });
        return prev;
      }
    });
  };

  const calculateTrend = (sessions: SessionData[], sessionIds: string[]) => {
    const selectedData = sessions
      .filter(s => sessionIds.includes(s.sessionId))
      .sort((a, b) => new Date(a.sessionDate).getTime() - new Date(b.sessionDate).getTime());

    if (selectedData.length < 2) return 'stable';

    const first = selectedData[0].overallScore || 0;
    const last = selectedData[selectedData.length - 1].overallScore || 0;
    const change = last - first;

    if (change > 5) return 'improved';
    if (change < -5) return 'declined';
    return 'stable';
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'improved':
        return <TrendingUp className="w-4 h-4 text-scoring-excellent" />;
      case 'declined':
        return <TrendingDown className="w-4 h-4 text-scoring-critical" />;
      default:
        return <Minus className="w-4 h-4 text-scoring-average" />;
    }
  };

  const selectedSessionsData = sessions.filter(s => selectedSessions.includes(s.sessionId));
  const overallTrend = calculateTrend(sessions, selectedSessions);

  const handleGenerateComparison = async () => {
    if (selectedSessions.length < 2) {
      toast({
        title: "Selection Required",
        description: "Please select at least 2 sessions to compare",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsGenerating(true);
      
      // Sort selected sessions by date
      const sortedSessions = selectedSessionsData.sort(
        (a, b) => new Date(a.sessionDate).getTime() - new Date(b.sessionDate).getTime()
      );
      
      const baselineSessionId = sortedSessions[0].sessionId;
      const followupSessionId = sortedSessions[sortedSessions.length - 1].sessionId;
      const baselineAnalysisId = sortedSessions[0].analysisId;
      const followupAnalysisId = sortedSessions[sortedSessions.length - 1].analysisId;

      // Call the generate-comparison edge function
      const response = await supabase.functions.invoke('generate-comparison', {
        body: {
          patientId,
          baselineSessionId,
          followupSessionId,
          baselineAnalysisId,
          followupAnalysisId,
          analysisType
        }
      });

      if (response.error) throw response.error;

      toast({
        title: "Success",
        description: "Comparison generated successfully! Refreshing...",
      });

      // Reload the page to show the new comparison
      setTimeout(() => {
        window.location.reload();
      }, 1000);

    } catch (error) {
      console.error('Error generating comparison:', error);
      toast({
        title: "Error",
        description: "Failed to generate comparison. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="text-sm text-muted-foreground mt-2">Loading session history...</p>
        </CardContent>
      </Card>
    );
  }

  if (sessions.length < 2) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <Activity className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">
            Need at least 2 sessions with analyses to compare
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Timeline Header */}
      <Card className="border-primary/20">
        <CardHeader>
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
            <div className="flex-1">
              <CardTitle className="text-2xl font-bold mb-2">
                Multi-Session Progress Timeline
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                {sessions.length} sessions available • {selectedSessions.length} selected
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-center">
                <div className="flex items-center gap-2 text-lg font-semibold">
                  {getTrendIcon(overallTrend)}
                  <span className="capitalize">{overallTrend}</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">Overall Trend</p>
              </div>
              <Button 
                onClick={handleGenerateComparison}
                disabled={selectedSessions.length < 2 || isGenerating}
                size="lg"
                className="gap-2"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Generate AI Comparison
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Session Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Select Sessions to Compare (2-6 sessions)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {sessions.map((session, index) => {
              const isSelected = selectedSessions.includes(session.sessionId);
              const isCurrent = session.sessionId === currentSessionId;
              
              return (
                <button
                  key={session.sessionId}
                  onClick={() => toggleSessionSelection(session.sessionId)}
                  className={`p-4 rounded-lg border-2 transition-all text-left ${
                    isSelected 
                      ? 'border-primary bg-primary/5' 
                      : 'border-border hover:border-primary/50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <Badge variant={isCurrent ? "default" : "secondary"}>
                      Session {index + 1}
                      {isCurrent && " (Current)"}
                    </Badge>
                    {session.overallScore !== undefined && (
                      <span className="text-sm font-semibold">
                        Score: {session.overallScore}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {formatDate(session.sessionDate)}
                  </p>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Comparison Chart */}
      {selectedSessionsData.length >= 2 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <LineChart className="w-5 h-5" />
              Progress Over Time
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {selectedSessionsData
                .sort((a, b) => new Date(a.sessionDate).getTime() - new Date(b.sessionDate).getTime())
                .map((session, index) => {
                  const prevSession = index > 0 ? selectedSessionsData[index - 1] : null;
                  const change = prevSession && session.overallScore && prevSession.overallScore
                    ? session.overallScore - prevSession.overallScore
                    : 0;

                  return (
                    <div key={session.sessionId} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">
                            {formatDate(session.sessionDate)}
                          </span>
                          {index > 0 && change !== 0 && (
                            <Badge 
                              variant={change > 0 ? "default" : "destructive"}
                              className="text-xs"
                            >
                              {change > 0 ? '+' : ''}{change.toFixed(1)}
                            </Badge>
                          )}
                        </div>
                        <span className="text-sm font-semibold">
                          {session.overallScore || 'N/A'}
                        </span>
                      </div>
                      {session.overallScore !== undefined && (
                        <Progress value={session.overallScore} className="h-2" />
                      )}
                    </div>
                  );
                })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Timeline Summary */}
      {selectedSessionsData.length >= 2 && (
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader>
            <CardTitle>Timeline Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Duration</p>
                <p className="text-lg font-semibold">
                  {Math.ceil(
                    (new Date(selectedSessionsData[selectedSessionsData.length - 1].sessionDate).getTime() - 
                     new Date(selectedSessionsData[0].sessionDate).getTime()) / 
                    (1000 * 60 * 60 * 24)
                  )} days
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground mb-1">Sessions Tracked</p>
                <p className="text-lg font-semibold">{selectedSessionsData.length}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground mb-1">Score Change</p>
                <p className="text-lg font-semibold">
                  {selectedSessionsData[0].overallScore && selectedSessionsData[selectedSessionsData.length - 1].overallScore
                    ? (selectedSessionsData[selectedSessionsData.length - 1].overallScore - selectedSessionsData[0].overallScore).toFixed(1)
                    : 'N/A'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
