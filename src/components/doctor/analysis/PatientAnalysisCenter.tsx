import { doctorClinicId, NO_CLINIC_ID } from '@/lib/doctorClinic';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Search, Calendar, TrendingUp, Eye, Share2, FileImage, Users } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';

interface PatientWithSessions {
  id: string;
  name: string;
  initials: string;
  baseline_sessions: number;
  followup_sessions: number;
  paired_sessions: number; // baseline sessions that have follow-ups
  latest_session: string;
  analysis_types: string[];
  total_comparisons: number;
  last_comparison_date?: string;
}

export const PatientAnalysisCenter = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useDoctorAuth();
  const [patients, setPatients] = useState<PatientWithSessions[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.id) {
      loadPatientsWithSessions();
    }
  }, [user?.id]);

  const loadPatientsWithSessions = async () => {
    if (!user?.id) return;

    try {
      setLoading(true);

      // Get patients with session data
      const { data: relationships, error: relError } = await supabase
        .from('clinic_patient_relationships')
        .select(`
          patient_id,
          profiles!clinic_patient_relationships_patient_id_fkey (
            full_name
          )
        `)
        .eq('clinic_id', await doctorClinicId(user.id))
        .eq('relationship_status', 'active');

      if (relError) throw relError;

      // Get session data for each patient
      const patientsWithSessions = await Promise.all(
        relationships?.map(async (rel) => {
          const patientId = rel.patient_id;
          
          // Get patient name from profiles
          const patientName = rel.profiles?.full_name || 'Patient';
          const patientInitials = patientName.split(' ').map(n => n[0]).join('').toUpperCase() || 'P';
          
          // Get session counts and relationships
          const { data: sessions, error: sessionError } = await supabase
            .from('patient_scan_sessions')
            .select('id, session_type, created_at, baseline_session_id')
            .eq('patient_id', patientId)
            .eq('doctor_id', user.id);

          if (sessionError) {
            console.error('Error fetching sessions:', sessionError);
            return null;
          }

          // Get comparison counts
          const { data: comparisons, error: compError } = await supabase
            .from('ai_analysis_comparisons')
            .select('created_at, analysis_type')
            .eq('patient_id', patientId)
            .eq('doctor_id', user.id);

          if (compError) {
            console.error('Error fetching comparisons:', compError);
          }

          const baselineSessions = sessions?.filter(s => s.session_type === 'baseline') || [];
          const followupSessions = sessions?.filter(s => s.session_type === 'follow_up') || [];
          
          // Count paired sessions (baselines that have corresponding follow-ups)
          const pairedSessions = baselineSessions.filter(baseline => 
            followupSessions.some(followup => followup.baseline_session_id === baseline.id)
          );
          
          const analysisTypes = ['facial', 'hair', 'skin']; // Default analysis types
          const latestSession = sessions?.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];
          const latestComparison = comparisons?.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];

          return {
            id: patientId,
            name: patientName,
            initials: patientInitials,
            baseline_sessions: baselineSessions.length,
            followup_sessions: followupSessions.length,
            paired_sessions: pairedSessions.length,
            latest_session: latestSession?.created_at || '',
            analysis_types: analysisTypes,
            total_comparisons: comparisons?.length || 0,
            last_comparison_date: latestComparison?.created_at
          };
        }) || []
      );

      setPatients(patientsWithSessions.filter(Boolean) as PatientWithSessions[]);
    } catch (error) {
      console.error('Error loading patients:', error);
      toast({
        title: "Error",
        description: "Failed to load patient analysis data.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const displayedPatients = patients;

  const getAnalysisTypeColor = (type: string) => {
    switch (type) {
      case 'facial': return 'bg-category-medicine-light text-category-medicine';
      case 'hair': return 'bg-category-hair-light text-category-hair';
      case 'skin': return 'bg-category-skin-light text-category-skin';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse space-y-4">
          <div className="h-16 bg-muted rounded-lg"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-48 bg-muted rounded-lg"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Analysis Center</h1>
            <p className="text-muted-foreground">
              Compare baseline and follow-up sessions for comprehensive patient analysis
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="flex items-center gap-1">
              <Users className="w-3 h-3" />
              {patients.length} Patients
            </Badge>
          </div>
        </div>

      </div>

      {/* Patient Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {displayedPatients.map((patient) => (
          <Card key={patient.id} className="hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <Avatar>
                    <AvatarFallback className="bg-primary/10 text-primary font-medium">
                      {patient.initials}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <CardTitle className="text-lg">{patient.name}</CardTitle>
                    <p className="text-sm text-muted-foreground">
                      {patient.baseline_sessions + patient.followup_sessions} sessions
                    </p>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Session Stats */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                <div className="text-center p-2 bg-muted/50 rounded-lg">
                  <div className="text-lg font-bold text-primary">{patient.baseline_sessions}</div>
                  <div className="text-xs text-muted-foreground">Baseline</div>
                </div>
                <div className="text-center p-2 bg-muted/50 rounded-lg">
                  <div className="text-lg font-bold text-category-skin">{patient.followup_sessions}</div>
                  <div className="text-xs text-muted-foreground">Follow-up</div>
                </div>
                <div className="text-center p-2 bg-scoring-excellent rounded-lg">
                  <div className="text-lg font-bold text-white">{patient.paired_sessions}</div>
                  <div className="text-xs text-white/80">Paired</div>
                </div>
              </div>

              {/* Analysis Types */}
              <div className="space-y-2">
                <div className="text-sm font-medium">Analysis Types</div>
                <div className="flex flex-wrap gap-1">
                  {patient.analysis_types.map((type) => (
                    <Badge key={type} variant="secondary" className={getAnalysisTypeColor(type)}>
                      {type}
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Comparison Stats */}
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-category-skin" />
                  <span>{patient.total_comparisons} comparisons</span>
                </div>
                {patient.last_comparison_date && (
                  <div className="flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-muted-foreground" />
                    <span className="text-muted-foreground">
                      {new Date(patient.last_comparison_date).toLocaleDateString()}
                    </span>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-2">
                <Button
                  size="sm"
                  className="flex-1"
                  onClick={() => navigate(`/doctor/analysis/${patient.id}`)}
                  disabled={patient.paired_sessions === 0}
                >
                  <Eye className="w-4 h-4 mr-2" />
                  Analyze
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigate(`/doctor/analysis/${patient.id}/timeline`)}
                  disabled={patient.baseline_sessions + patient.followup_sessions === 0}
                >
                  <FileImage className="w-4 h-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {displayedPatients.length === 0 && !loading && (
        <Card>
          <CardContent className="text-center py-12">
            <FileImage className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No Analysis Data Available</h3>
            <p className="text-muted-foreground mb-4">
              No patients with paired baseline and follow-up sessions found.
            </p>
            <Button variant="outline" onClick={() => navigate('/doctor/sessions')}>
              View All Sessions
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
};