import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { supabase } from '@/integrations/supabase/client';
import { 
  ArrowLeft, 
  Calendar, 
  TrendingUp,
  Clock,
  Loader2,
  FileImage,
  Activity
} from 'lucide-react';

interface TimelineEvent {
  id: string;
  type: 'session' | 'comparison' | 'treatment';
  date: string;
  title: string;
  description: string;
  session_type?: string;
  analysis_types: string[];
  improvement_score?: number;
  status?: string;
}

interface PatientData {
  id: string;
  name: string;
  email: string;
}

export default function PatientTimelinePage() {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { doctorProfile } = useDoctorAuth();

  const [patient, setPatient] = useState<PatientData | null>(null);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (patientId && doctorProfile?.id) {
      loadPatientData();
      loadTimelineData();
    }
  }, [patientId, doctorProfile?.id]);

  const loadPatientData = async () => {
    try {
      const { data: patientProfile, error } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .eq('id', patientId)
        .single();

      if (error) throw error;

      setPatient({
        id: patientProfile.id,
        name: patientProfile.full_name || 'Unknown Patient',
        email: patientProfile.email,
      });
    } catch (error) {
      console.error('Error loading patient data:', error);
      toast({
        title: "Error",
        description: "Failed to load patient data",
        variant: "destructive",
      });
    }
  };

  const loadTimelineData = async () => {
    try {
      setLoading(true);
      const events: TimelineEvent[] = [];

      // Load patient sessions
      const { data: sessions, error: sessionsError } = await supabase
        .from('patient_scan_sessions')
        .select('*')
        .eq('patient_id', patientId)
        .eq('doctor_id', doctorProfile?.id)
        .order('created_at', { ascending: false });

      if (sessionsError) throw sessionsError;

      // Process sessions and check for analysis data
      for (const session of sessions || []) {
        const analysisTypes: string[] = [];

        // Check for different types of analysis
        const { data: facialAnalysis } = await supabase
          .from('comprehensive_facial_analysis')
          .select('id')
          .eq('session_id', session.id)
          .single();

        const { data: hairAnalysis } = await supabase
          .from('comprehensive_hair_analysis')
          .select('id')
          .eq('session_id', session.id)
          .single();

        const { data: skinAnalysis } = await supabase
          .from('targeted_skin_analysis')
          .select('id')
          .eq('session_id', session.id)
          .single();

        if (facialAnalysis) analysisTypes.push('Facial');
        if (hairAnalysis) analysisTypes.push('Hair');
        if (skinAnalysis) analysisTypes.push('Skin');

        events.push({
          id: session.id,
          type: 'session',
          date: session.created_at,
          title: `${session.session_type.charAt(0).toUpperCase() + session.session_type.slice(1)} Session`,
          description: `Analysis completed for ${analysisTypes.join(', ')} assessment`,
          session_type: session.session_type,
          analysis_types: analysisTypes,
          status: session.session_status || 'completed'
        });
      }

      // Load AI comparisons
      const { data: comparisons, error: comparisonsError } = await supabase
        .from('ai_analysis_comparisons')
        .select('*')
        .eq('patient_id', patientId)
        .eq('doctor_id', doctorProfile?.id)
        .order('created_at', { ascending: false });

      if (comparisonsError) throw comparisonsError;

      for (const comparison of comparisons || []) {
        events.push({
          id: comparison.id,
          type: 'comparison',
          date: comparison.created_at,
          title: 'Progress Comparison Generated',
          description: comparison.comparison_summary || 'AI-generated progress analysis completed',
          analysis_types: [comparison.analysis_type],
          improvement_score: comparison.improvement_score,
          status: comparison.status || 'completed'
        });
      }

      // Sort all events by date (most recent first)
      events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

      setTimeline(events);
    } catch (error) {
      console.error('Error loading timeline data:', error);
      toast({
        title: "Error",
        description: "Failed to load timeline data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getEventIcon = (type: string) => {
    switch (type) {
      case 'session':
        return <FileImage className="w-4 h-4" />;
      case 'comparison':
        return <TrendingUp className="w-4 h-4" />;
      case 'treatment':
        return <Activity className="w-4 h-4" />;
      default:
        return <Clock className="w-4 h-4" />;
    }
  };

  const getEventColor = (type: string) => {
    switch (type) {
      case 'session':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'comparison':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'treatment':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getAnalysisTypeColor = (type: string) => {
    switch (type.toLowerCase()) {
      case 'facial':
      case 'skin':
        return 'bg-category-skin-light text-category-skin';
      case 'hair':
        return 'bg-category-hair-light text-category-hair';
      case 'cosmetic':
        return 'bg-category-cosmetic-light text-category-cosmetic';
      default:
        return 'bg-secondary text-secondary-foreground';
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
            onClick={() => navigate(`/doctor/analysis/${patientId}`)}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Analysis
          </Button>
          <Separator orientation="vertical" className="h-6" />
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Calendar className="w-6 h-6" />
              Patient Timeline
            </h1>
            <p className="text-muted-foreground">{patient.name} • {patient.email}</p>
          </div>
        </div>
        <Button
          variant="outline"
          onClick={() => navigate(`/doctor/analysis/${patientId}`)}
        >
          <TrendingUp className="w-4 h-4 mr-2" />
          Generate Comparison
        </Button>
      </div>

      {/* Timeline */}
      <Card>
        <CardHeader>
          <CardTitle>Treatment Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          {timeline.length > 0 ? (
            <div className="space-y-6">
              {timeline.map((event, index) => (
                <div key={event.id} className="relative">
                  {/* Timeline connector line */}
                  {index < timeline.length - 1 && (
                    <div className="absolute left-6 top-12 bottom-0 w-0.5 bg-border" />
                  )}
                  
                  <div className="flex gap-4">
                    {/* Event icon */}
                    <div className={`flex items-center justify-center w-12 h-12 rounded-full border-2 ${getEventColor(event.type)}`}>
                      {getEventIcon(event.type)}
                    </div>

                    {/* Event content */}
                    <div className="flex-1 min-w-0">
                      <Card className="border border-muted">
                        <CardContent className="p-4">
                          <div className="flex justify-between items-start mb-2">
                            <div>
                              <h3 className="font-semibold">{event.title}</h3>
                              <p className="text-sm text-muted-foreground">
                                {new Date(event.date).toLocaleDateString('en-US', {
                                  year: 'numeric',
                                  month: 'long',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </p>
                            </div>
                            <div className="flex gap-1 flex-wrap">
                              {event.analysis_types.map((type) => (
                                <Badge
                                  key={type}
                                  variant="secondary"
                                  className={`text-xs ${getAnalysisTypeColor(type)}`}
                                >
                                  {type}
                                </Badge>
                              ))}
                            </div>
                          </div>

                          <p className="text-sm mb-3">{event.description}</p>

                          {/* Additional event details */}
                          <div className="flex items-center gap-4 text-xs text-muted-foreground">
                            {event.session_type && (
                              <span className="capitalize">
                                Type: {event.session_type.replace('_', ' ')}
                              </span>
                            )}
                            {event.improvement_score !== undefined && (
                              <span>
                                Improvement: {event.improvement_score}%
                              </span>
                            )}
                            {event.status && (
                              <Badge variant="outline" className="text-xs">
                                {event.status}
                              </Badge>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <Calendar className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">No Timeline Data</h3>
              <p className="text-muted-foreground">
                No sessions or analysis comparisons found for this patient.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}