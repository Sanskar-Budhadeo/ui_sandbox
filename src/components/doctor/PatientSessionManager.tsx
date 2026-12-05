import React, { useState, useEffect } from 'react';
import { formatPhoneDisplay } from '@/lib/phone';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { usePatientSessions } from '@/hooks/usePatientSessions';
import { PatientProgressChart } from './PatientProgressChart';
import { BaselineSessionCreator } from './BaselineSessionCreator';
import { FollowUpSessionCreator } from './FollowUpSessionCreator';
import { EnhancedPatientTimeline } from './EnhancedPatientTimeline';
import { 
  Calendar, 
  TrendingUp, 
  Activity, 
  FileText,
  CheckCircle,
  Clock,
  AlertTriangle
} from 'lucide-react';
import { SessionRelationshipDisplay } from './SessionRelationshipDisplay';
import { SessionProgressComparison } from './SessionProgressComparison';
import { useSessionValidation } from '@/hooks/useSessionValidation';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';

interface Patient {
  id: string;
  patient: {
    id: string;
    full_name: string;
    email: string;
    phone?: string;
    medical_conditions?: string[];
    allergies?: string[];
  };
  consent_given: boolean;
  created_at: string;
}

interface PatientSessionManagerProps {
  patient: Patient;
  doctorId: string;
  onBack: () => void;
}

export const PatientSessionManager: React.FC<PatientSessionManagerProps> = ({
  patient,
  doctorId,
  onBack
}) => {
  const [activeTab, setActiveTab] = useState('timeline');
  const [selectedSession, setSelectedSession] = useState<any>(null);
  const [sessionContext, setSessionContext] = useState<any>(null);
  
  // State for controlling the follow-up modal
  const [followUpModalOpen, setFollowUpModalOpen] = useState(false);
  const [selectedBaselineForFollowUp, setSelectedBaselineForFollowUp] = useState<string>('');
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const { 
    sessions, 
    progressData, 
    treatmentPlans,
    loading,
    loadPatientData,
    createFollowUpSession
  } = usePatientSessions(patient.patient.id, doctorId);

  const { getSessionWithBaseline, getFollowUpSessions } = useSessionValidation();

  useEffect(() => {
    loadPatientData();
  }, [patient.patient.id]);

  // Load session context when sessions change
  useEffect(() => {
    const loadSessionContext = async () => {
      if (sessions && sessions.length > 0) {
        // Get the most recent session
        const recentSession = sessions[0];
        const context = await getSessionWithBaseline(recentSession.id);
        setSessionContext(context);
        setSelectedSession(recentSession);
      }
    };

    loadSessionContext();
  }, [sessions, getSessionWithBaseline]);

  const handleSessionSelect = async (sessionId: string) => {
    const session = sessions?.find(s => s.id === sessionId);
    if (session) {
      const context = await getSessionWithBaseline(sessionId);
      setSessionContext(context);
      setSelectedSession(session);
    }
  };

  const baselineSession = sessions?.find(s => s.session_type === 'baseline');
  const followUpSessions = sessions?.filter(s => s.session_type === 'follow_up') || [];
  const completedBaselineSessions = sessions?.filter(s => 
    s.session_type === 'baseline' && s.session_status === 'completed'
  ) || [];

  const getSessionStatusInfo = () => {
    if (!baselineSession) {
      return {
        status: 'no_baseline',
        message: 'No baseline session created yet',
        color: 'gray',
        icon: Clock
      };
    }

    if (baselineSession.session_status === 'active') {
      return {
        status: 'baseline_active',
        message: 'Baseline session active - needs scans',
        color: 'amber',
        icon: AlertTriangle
      };
    }

    if (baselineSession.session_status === 'completed') {
      return {
        status: 'baseline_completed',
        message: 'Baseline completed - ready for follow-ups',
        color: 'green',
        icon: CheckCircle
      };
    }

    return {
      status: 'unknown',
      message: 'Unknown status',
      color: 'gray',
      icon: Clock
    };
  };

  const sessionStatus = getSessionStatusInfo();
  const StatusIcon = sessionStatus.icon;

  const handleStartScan = (sessionId: string) => {
    // Store session context for the scan process
    sessionStorage.setItem('currentSessionId', sessionId);
    sessionStorage.setItem('currentPatientId', patient.patient.id);
    sessionStorage.setItem('scanContext', 'session-baseline');
    
    // Navigate to the scan selection page
    navigate('/doctor/scan-with-patient');
  };

  const handleContinueSession = (sessionId: string) => {
    // Navigate to the session scan page with URL parameters
    navigate(`/doctor/session-scan?patientId=${patient.patient.id}&sessionId=${sessionId}&sessionType=follow_up&categories=facial`);
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (!confirm('Are you sure you want to delete this session? This action cannot be undone.')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('patient_scan_sessions')
        .delete()
        .eq('id', sessionId)
        .eq('doctor_id', doctorId);

      if (error) throw error;

      toast({
        title: "Session Deleted",
        description: "The session has been successfully deleted.",
      });

      loadPatientData();
    } catch (error) {
      console.error('Error deleting session:', error);
      toast({
        title: "Error",
        description: "Failed to delete the session. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleCreateFollowUp = async (baselineId: string) => {
    try {
      const session = await createFollowUpSession({
        baseline_session_id: baselineId,
        session_notes: `Follow-up session for ${patient.patient.full_name}`
      });
      
      toast({
        title: "Follow-up Created",
        description: "New follow-up session has been created successfully.",
      });
      
      loadPatientData();
      
      // Navigate to the session scan page with URL parameters for the new follow-up session
      navigate(`/doctor/session-scan?patientId=${patient.patient.id}&sessionId=${session.id}&sessionType=follow_up&categories=facial`);
    } catch (error) {
      console.error('Error creating follow-up:', error);
      toast({
        title: "Error",
        description: "Failed to create follow-up session. Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="w-full p-6">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <Button variant="outline" onClick={onBack} className="mb-4">
              ← Back to Patients
            </Button>
            <h1 className="text-2xl font-bold text-gray-900">
              Patient Session Management
            </h1>
            <p className="text-gray-600">
              Managing sessions for {patient.patient.full_name}
            </p>
          </div>
          <div className="flex gap-2">
            {!baselineSession && (
              <BaselineSessionCreator
                patientId={patient.patient.id}
                doctorId={doctorId}
                onSessionCreated={loadPatientData}
              />
            )}
            {completedBaselineSessions.length > 0 && (
              <FollowUpSessionCreator
                patientId={patient.patient.id}
                doctorId={doctorId}
                onSessionCreated={loadPatientData}
              />
            )}
          </div>
        </div>
      </div>

      {/* Session Relationship Display */}
      {sessionContext && (
        <div className="mb-6">
          <SessionRelationshipDisplay
            currentSession={sessionContext.session}
            baselineSession={sessionContext.baselineSession}
            followUpSessions={sessionContext.session.session_type === 'baseline' ? followUpSessions : undefined}
            patientName={patient.patient.full_name}
            onSessionClick={handleSessionSelect}
          />
        </div>
      )}

      {/* Session Status Banner */}
      <Card className="mb-6">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                sessionStatus.color === 'green' ? 'bg-green-100' :
                sessionStatus.color === 'amber' ? 'bg-amber-100' :
                'bg-gray-100'
              }`}>
                <StatusIcon className={`w-5 h-5 ${
                  sessionStatus.color === 'green' ? 'text-green-600' :
                  sessionStatus.color === 'amber' ? 'text-amber-600' :
                  'text-gray-600'
                }`} />
              </div>
              <div>
                <h3 className="font-medium">Session Flow Status</h3>
                <p className={`text-sm ${
                  sessionStatus.color === 'green' ? 'text-green-700' :
                  sessionStatus.color === 'amber' ? 'text-amber-700' :
                  'text-gray-700'
                }`}>
                  {sessionStatus.message}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-600">
                Baseline: {baselineSession ? baselineSession.session_status : 'Not created'}
              </p>
              <p className="text-sm text-gray-600">
                Follow-ups: {followUpSessions.length}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Session Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Baseline Session</p>
                <p className="text-lg font-bold">
                  {baselineSession ? baselineSession.session_status : 'Not Created'}
                </p>
              </div>
              {baselineSession ? (
                baselineSession.session_status === 'completed' ? (
                  <CheckCircle className="w-8 h-8 text-green-600" />
                ) : (
                  <Clock className="w-8 h-8 text-orange-600" />
                )
              ) : (
                <AlertTriangle className="w-8 h-8 text-gray-400" />
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Follow-ups</p>
                <p className="text-lg font-bold">{followUpSessions.length}</p>
              </div>
              <Calendar className="w-8 h-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Treatment Plans</p>
                <p className="text-lg font-bold">{treatmentPlans?.length || 0}</p>
              </div>
              <FileText className="w-8 h-8 text-purple-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Progress Score</p>
                <p className="text-lg font-bold">
                  {progressData?.improvement_percentage ? 
                    `${Math.round(progressData.improvement_percentage)}%` : 'N/A'}
                </p>
              </div>
              <TrendingUp className="w-8 h-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="progress">Progress</TabsTrigger>
          <TabsTrigger value="comparison">Comparison</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        <TabsContent value="timeline" className="mt-6">
          <EnhancedPatientTimeline
            sessions={sessions || []}
            patientId={patient.patient.id}
            doctorId={doctorId}
            onCreateFollowUp={handleCreateFollowUp}
            onDeleteSession={handleDeleteSession}
            onContinueSession={handleContinueSession}
            onStartScan={handleStartScan}
          />
        </TabsContent>

        <TabsContent value="overview" className="mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Recent Sessions */}
            <Card>
              <CardHeader>
                <CardTitle>Recent Sessions</CardTitle>
                <CardDescription>Latest patient analysis sessions</CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="animate-pulse space-y-4">
                    <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                    <div className="h-4 bg-gray-200 rounded w-1/2"></div>
                  </div>
                ) : sessions && sessions.length > 0 ? (
                  <div className="space-y-4">
                    {sessions.slice(0, 5).map((session) => (
                      <div key={session.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div>
                          <p className="font-medium capitalize">{session.session_type} Session</p>
                          <p className="text-sm text-gray-600">
                            {new Date(session.session_date).toLocaleDateString()}
                          </p>
                        </div>
                        <Badge variant={session.session_status === 'completed' ? 'default' : 'secondary'}>
                          {session.session_status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-4">
                    No sessions recorded yet
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Patient Information */}
            <Card>
              <CardHeader>
                <CardTitle>Patient Information</CardTitle>
                <CardDescription>Medical history and conditions</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <h4 className="font-medium text-gray-900 mb-2">Contact Information</h4>
                    <p className="text-sm text-gray-600">{patientContactEmail(patient.patient.email)}</p>
                    {patient.patient.phone && (
                      <p className="text-sm text-gray-600">{formatPhoneDisplay(patient.patient.phone)}</p>
                    )}
                  </div>
                  
                  {patient.patient.medical_conditions && patient.patient.medical_conditions.length > 0 && (
                    <div>
                      <h4 className="font-medium text-gray-900 mb-2">Medical Conditions</h4>
                      <div className="flex flex-wrap gap-2">
                        {patient.patient.medical_conditions.map((condition, index) => (
                          <Badge key={index} variant="outline">{condition}</Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {patient.patient.allergies && patient.patient.allergies.length > 0 && (
                    <div>
                      <h4 className="font-medium text-gray-900 mb-2">Allergies</h4>
                      <div className="flex flex-wrap gap-2">
                        {patient.patient.allergies.map((allergy, index) => (
                          <Badge key={index} variant="destructive">{allergy}</Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="progress" className="mt-6">
          <PatientProgressChart 
            patientId={patient.patient.id}
            doctorId={doctorId}
            progressData={progressData}
          />
        </TabsContent>

        <TabsContent value="comparison" className="mt-6">
          {sessionContext?.baselineSession && sessionContext?.session?.session_type === 'follow_up' ? (
            <SessionProgressComparison
              baselineSession={sessionContext.baselineSession}
              followUpSession={sessionContext.session}
              patientId={patient.patient.id}
            />
          ) : (
            <Card>
              <CardContent className="p-6 text-center">
                <Activity className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                <p className="text-gray-500">Progress comparison requires a baseline and follow-up session</p>
                <p className="text-sm text-gray-400">
                  Complete both baseline and follow-up sessions to see detailed progress analysis
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="history" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Complete Session History</CardTitle>
              <CardDescription>All analysis sessions and progress entries</CardDescription>
            </CardHeader>
            <CardContent>
              {sessions && sessions.length > 0 ? (
                <div className="space-y-4">
                  {sessions.map((session) => (
                    <div key={session.id} className="border rounded-lg p-4">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-medium capitalize">
                          {session.session_type} Session
                        </h4>
                        <Badge variant={session.session_status === 'completed' ? 'default' : 'secondary'}>
                          {session.session_status}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-600 mb-2">
                        Date: {new Date(session.session_date).toLocaleDateString()}
                      </p>
                      {session.session_notes && (
                        <p className="text-sm text-gray-700">
                          Notes: {session.session_notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 text-center py-8">
                  No session history available
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};
