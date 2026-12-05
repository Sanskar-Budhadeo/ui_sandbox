import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { supabase } from '@/integrations/supabase/client';
import { DoctorBackButton } from '@/doctor/components/layout/DoctorBackButton';
import { FollowUpScheduler } from '@/components/doctor/FollowUpScheduler';
import { FollowUpList } from '@/components/doctor/FollowUpList';
import { SessionTemplateManager } from '@/components/doctor/SessionTemplateManager';
import { 
  Activity, 
  Search, 
  Calendar,
  User,
  Play,
  Clock,
  FileText,
  Eye,
  Plus,
  CalendarDays
} from 'lucide-react';

interface PatientSession {
  id: string;
  patient_id: string;
  session_type: string;
  session_status: string;
  session_date: string;
  session_notes?: string;
  patient_name?: string;
  created_at: string;
  updated_at: string;
  follow_up_status?: string;
  follow_up_date?: string;
  is_follow_up?: boolean;
}

export default function DoctorWorkflowSessions() {
  const { user } = useDoctorAuth();
  const navigate = useNavigate();
  
  const [pendingSessions, setPendingSessions] = useState<PatientSession[]>([]);
  const [activeSessions, setActiveSessions] = useState<PatientSession[]>([]);
  const [completedSessions, setCompletedSessions] = useState<PatientSession[]>([]);
  const [filteredPending, setFilteredPending] = useState<PatientSession[]>([]);
  const [filteredActive, setFilteredActive] = useState<PatientSession[]>([]);
  const [filteredCompleted, setFilteredCompleted] = useState<PatientSession[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedSession, setSelectedSession] = useState<PatientSession | null>(null);
  const [showFollowUpScheduler, setShowFollowUpScheduler] = useState(false);

  useEffect(() => {
    if (user?.id) {
      loadAllSessions();
    }
  }, [user?.id]);

  useEffect(() => {
    // Filter sessions based on search term
    const filterSessions = (sessions: PatientSession[]) =>
      sessions.filter(session =>
        session.patient_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        session.session_type.toLowerCase().includes(searchTerm.toLowerCase())
      );

    setFilteredPending(filterSessions(pendingSessions));
    setFilteredActive(filterSessions(activeSessions));
    setFilteredCompleted(filterSessions(completedSessions));
  }, [searchTerm, pendingSessions, activeSessions, completedSessions]);

  const loadAllSessions = async () => {
    if (!user) return;

    try {
      const { data: sessionsData, error } = await supabase
        .from('patient_scan_sessions')
        .select(`
          *,
          patient:profiles!patient_scan_sessions_patient_id_fkey(
            id,
            full_name
          )
        `)
        .eq('doctor_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Process the data to add patient names
      const processedSessions = (sessionsData || []).map(session => ({
        ...session,
        patient_name: session.patient?.full_name || 'Unknown Patient'
      }));

      // Separate sessions by status
      const pending = processedSessions.filter(s => s.session_status === 'pending');
      const active = processedSessions.filter(s => s.session_status === 'active');
      const completed = processedSessions.filter(s => s.session_status === 'completed');

      setPendingSessions(pending);
      setActiveSessions(active);
      setCompletedSessions(completed);
    } catch (error) {
      console.error('Error loading sessions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleStartSession = (session: PatientSession) => {
    // Navigate to the session scan page
    navigate(`/doctor/scan?sessionId=${session.id}&patientId=${session.patient_id}&sessionType=continue&categories=facial`);
  };

  const handleViewReport = (session: PatientSession) => {
    // Navigate to the session report page
    navigate(`/doctor/session-report?sessionId=${session.id}`);
  };

  const handleViewPatient = (session: PatientSession) => {
    navigate(`/doctor/patient/${session.patient_id}`);
  };

  const handleScheduleFollowUp = (session: PatientSession) => {
    setSelectedSession(session);
    setShowFollowUpScheduler(true);
  };

  const handleFollowUpScheduled = () => {
    setShowFollowUpScheduler(false);
    setSelectedSession(null);
    loadAllSessions(); // Refresh the sessions list
  };

  const getFollowUpStatusBadge = (status?: string) => {
    if (!status || status === 'none') return null;
    
    const statusConfig = {
      scheduled: { variant: 'default' as const, label: 'Follow-up Scheduled' },
      completed: { variant: 'secondary' as const, label: 'Follow-up Completed' },
      overdue: { variant: 'destructive' as const, label: 'Follow-up Overdue' }
    };

    const config = statusConfig[status as keyof typeof statusConfig];
    if (!config) return null;

    return (
      <Badge variant={config.variant} className="text-xs">
        {config.label}
      </Badge>
    );
  };

  const renderSessionsGrid = (sessions: PatientSession[], status: 'pending' | 'active' | 'completed') => {
    const statusConfig = {
      pending: { 
        borderColor: 'border-l-yellow-500', 
        bgGradient: 'from-yellow-50 to-amber-50',
        badgeColor: 'bg-yellow-100 text-yellow-700 border-yellow-300',
        iconBg: 'from-yellow-500 to-amber-500',
        buttonColors: 'border-yellow-300 text-yellow-700 hover:bg-yellow-100',
        primaryButton: 'bg-yellow-600 hover:bg-yellow-700',
        icon: Clock,
        actionText: status === 'pending' ? 'Start Session' : 'Continue Session'
      },
      active: { 
        borderColor: 'border-l-orange-500', 
        bgGradient: 'from-orange-50 to-amber-50',
        badgeColor: 'bg-orange-100 text-orange-700 border-orange-300',
        iconBg: 'from-orange-500 to-amber-500',
        buttonColors: 'border-orange-300 text-orange-700 hover:bg-orange-100',
        primaryButton: 'bg-orange-600 hover:bg-orange-700',
        icon: Activity,
        actionText: 'Continue Session'
      },
      completed: { 
        borderColor: 'border-l-green-500', 
        bgGradient: 'from-green-50 to-emerald-50',
        badgeColor: 'bg-green-100 text-green-700 border-green-300',
        iconBg: 'from-green-500 to-emerald-500',
        buttonColors: 'border-green-300 text-green-700 hover:bg-green-100',
        primaryButton: 'bg-green-600 hover:bg-green-700',
        icon: FileText,
        actionText: 'View Report'
      }
    };

    const config = statusConfig[status];
    const IconComponent = config.icon;

    return (
      <>
        {/* Search */}
        <div className="mb-6">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              placeholder="Search by patient name or session type..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* Sessions Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sessions.map((session) => (
            <Card key={session.id} className={`hover:shadow-md transition-shadow border-l-4 ${config.borderColor} bg-gradient-to-br ${config.bgGradient}`}>
              <CardContent className="p-4">
                {/* Header with session icon */}
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-3">
                    <div className={`w-10 h-10 bg-gradient-to-br ${config.iconBg} rounded-lg flex items-center justify-center shadow-sm`}>
                      <IconComponent className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-gray-900">{session.patient_name}</h3>
                      <p className="text-sm font-medium">{session.session_type}</p>
                    </div>
                  </div>
                  <Badge variant="outline" className={config.badgeColor}>
                    {status.charAt(0).toUpperCase() + status.slice(1)}
                  </Badge>
                </div>

                {/* Session info */}
                <div className="space-y-2 mb-4">
                  <div className="flex items-center text-sm text-gray-600">
                    <Calendar className="w-4 h-4 mr-2" />
                    Created {new Date(session.created_at).toLocaleDateString()}
                  </div>
                  
                  {session.follow_up_date && (
                    <div className="flex items-center text-sm text-gray-600">
                      <CalendarDays className="w-4 h-4 mr-2" />
                      Follow-up: {new Date(session.follow_up_date).toLocaleDateString()}
                    </div>
                  )}

                  {getFollowUpStatusBadge(session.follow_up_status)}
                  
                  {session.session_notes && (
                    <div className="p-2 rounded-md border">
                      <p className="text-xs"><strong>Notes:</strong> {session.session_notes}</p>
                    </div>
                  )}
                </div>
                
                {/* Action buttons */}
                <div className="space-y-2">
                  <Button 
                    onClick={() => status === 'completed' ? handleViewReport(session) : handleStartSession(session)}
                    className={`w-full ${config.primaryButton} text-white h-8`}
                    size="sm"
                  >
                    <Play className="w-3 h-3 mr-2" />
                    {config.actionText}
                  </Button>
                  
                  <div className="grid grid-cols-2 gap-2">
                    {status === 'completed' ? (
                      <Button 
                        variant="outline"
                        onClick={() => handleViewPatient(session)}
                        size="sm"
                        className={`h-7 text-xs ${config.buttonColors}`}
                      >
                        <Eye className="w-3 h-3 mr-1" />
                        Patient
                      </Button>
                    ) : (
                      <Button 
                        variant="outline"
                        onClick={() => handleViewReport(session)}
                        size="sm"
                        className={`h-7 text-xs ${config.buttonColors}`}
                      >
                        <FileText className="w-3 h-3 mr-1" />
                        Report
                      </Button>
                    )}
                    
                    <Button 
                      variant="outline"
                      onClick={() => handleViewPatient(session)}
                      size="sm"
                      className={`h-7 text-xs ${config.buttonColors}`}
                    >
                      <Eye className="w-3 h-3 mr-1" />
                      Patient
                    </Button>
                  </div>
                  
                  {status === 'active' && (!session.follow_up_status || session.follow_up_status === 'none') && (
                    <Button 
                      variant="outline"
                      onClick={() => handleScheduleFollowUp(session)}
                      size="sm"
                      className={`w-full h-7 text-xs ${config.buttonColors}`}
                    >
                      <Calendar className="w-3 h-3 mr-2" />
                      Schedule Follow-up
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Empty states */}
        {sessions.length === 0 && (
          <Card>
            <CardContent className="py-12 text-center">
              <IconComponent className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                No {status.charAt(0).toUpperCase() + status.slice(1)} Sessions
              </h3>
              <p className="text-gray-600 mb-6">
                {status === 'pending' && 'No sessions are waiting to be started'}
                {status === 'active' && 'No sessions are currently active'}
                {status === 'completed' && 'No sessions have been completed yet'}
              </p>
              {status === 'pending' && (
                <Button onClick={() => navigate('/doctor/patients')}>
                  Create New Session
                </Button>
              )}
            </CardContent>
          </Card>
        )}
      </>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center space-x-4">
            <DoctorBackButton />
            <div className="flex-1">
              <h1 className="text-3xl font-bold text-gray-900 flex items-center">
                <Activity className="w-8 h-8 mr-3 text-blue-500" />
                Session Management
              </h1>
              <p className="text-gray-600 mt-1">
                Manage active sessions, schedule follow-ups, and create templates
              </p>
            </div>
            <div className="flex space-x-2">
              <Badge variant="secondary" className="text-sm px-2 py-1">
                {pendingSessions.length} Pending
              </Badge>
              <Badge variant="default" className="text-sm px-2 py-1">
                {activeSessions.length} Active
              </Badge>
              <Badge variant="outline" className="text-sm px-2 py-1">
                {completedSessions.length} Completed
              </Badge>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Tabs defaultValue="pending" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="pending">
              <Clock className="w-4 h-4 mr-2" />
              Pending Sessions
            </TabsTrigger>
            <TabsTrigger value="active">
              <Activity className="w-4 h-4 mr-2" />
              Active Sessions
            </TabsTrigger>
            <TabsTrigger value="completed">
              <FileText className="w-4 h-4 mr-2" />
              Completed Sessions
            </TabsTrigger>
          </TabsList>

          <TabsContent value="pending" className="space-y-6 mt-6">
            {renderSessionsGrid(filteredPending, 'pending')}
          </TabsContent>

          <TabsContent value="active" className="space-y-6 mt-6">
            {renderSessionsGrid(filteredActive, 'active')}
          </TabsContent>

          <TabsContent value="completed" className="space-y-6 mt-6">
            {renderSessionsGrid(filteredCompleted, 'completed')}
          </TabsContent>
        </Tabs>

        {/* Follow-up Scheduler Modal */}
        {showFollowUpScheduler && selectedSession && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-modal">
            <div className="bg-white rounded-lg max-w-md w-full">
              <div className="p-4 border-b">
                <h3 className="text-lg font-semibold">Schedule Follow-up</h3>
                <p className="text-sm text-gray-600">
                  Patient: {selectedSession.patient_name}
                </p>
              </div>
              <div className="p-4">
                <FollowUpScheduler
                  sessionId={selectedSession.id}
                  patientId={selectedSession.patient_id}
                  doctorId={user?.id || ''}
                  onScheduled={handleFollowUpScheduled}
                />
              </div>
              <div className="p-4 border-t">
                <Button 
                  variant="outline" 
                  onClick={() => setShowFollowUpScheduler(false)}
                  className="w-full"
                >
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
