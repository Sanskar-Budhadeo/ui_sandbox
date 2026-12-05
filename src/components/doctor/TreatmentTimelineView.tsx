import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CheckCircle, Clock, Calendar, FileText, Plus, Camera, Scan, UserPlus, AlertTriangle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useSessionScans } from '@/hooks/useSessionScans';
import { FollowUpSessionCreator } from './FollowUpSessionCreator';

interface TreatmentPlan {
  id: string;
  treatment_type: string;
  plan_name: string;
  plan_status: string;
  duration_weeks?: number;
  start_date?: string;
  end_date?: string;
  plan_details?: any;
  created_at: string;
}

interface PatientSession {
  id: string;
  session_type: string;
  session_date: string;
  session_status: string;
  session_notes?: string;
}

interface TimelineItem {
  id: string;
  type: 'session' | 'treatment';
  title: string;
  date: string;
  status: string;
  notes?: string;
  duration?: number;
  endDate?: string;
  sessionType?: string;
}

interface TreatmentTimelineViewProps {
  patientId: string;
  doctorId: string;
  treatmentPlans?: TreatmentPlan[];
  sessions?: PatientSession[];
}

export const TreatmentTimelineView: React.FC<TreatmentTimelineViewProps> = ({
  patientId,
  doctorId,
  treatmentPlans = [],
  sessions = []
}) => {
  const navigate = useNavigate();
  
  // Get session IDs for scan checking
  const sessionIds = sessions.map(session => session.id);
  const { sessionScans, loading: scansLoading } = useSessionScans(sessionIds);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'default';
      case 'active': return 'secondary';
      case 'draft': return 'outline';
      case 'cancelled': return 'destructive';
      default: return 'outline';
    }
  };

  const getStatusIcon = (status: string, hasScans: boolean = false) => {
    if (status === 'completed' && hasScans) return <CheckCircle className="w-4 h-4 text-green-600" />;
    if (status === 'active') return <Clock className="w-4 h-4 text-orange-600" />;
    return <Calendar className="w-4 h-4" />;
  };

  const getSessionScanInfo = (sessionId: string) => {
    return sessionScans.find(scan => scan.sessionId === sessionId);
  };

  const handleStartScan = (sessionId: string) => {
    // Store session context for the scan process
    sessionStorage.setItem('currentSessionId', sessionId);
    sessionStorage.setItem('currentPatientId', patientId);
    sessionStorage.setItem('scanContext', 'session-baseline');
    
    // Navigate to the scan selection page
    navigate('/doctor/scan-with-patient');
  };

  const getCompletedBaselineSessions = () => {
    return sessions.filter(session => 
      session.session_type === 'baseline' && 
      session.session_status === 'completed' &&
      getSessionScanInfo(session.id)?.hasScans
    );
  };

  const getSessionProgressStage = (session: any) => {
    const scanInfo = getSessionScanInfo(session.id);
    
    if (session.session_type === 'baseline') {
      if (session.session_status === 'active' && !scanInfo?.hasScans) {
        return { stage: 'needs_scans', label: 'Needs Scans', color: 'amber' };
      }
      if (session.session_status === 'completed' && scanInfo?.hasScans) {
        return { stage: 'completed', label: 'Completed', color: 'green' };
      }
      if (session.session_status === 'active' && scanInfo?.hasScans) {
        return { stage: 'ready_to_complete', label: 'Ready to Complete', color: 'blue' };
      }
    }
    
    if (session.session_type === 'follow_up') {
      if (session.session_status === 'active' && !scanInfo?.hasScans) {
        return { stage: 'needs_scans', label: 'Needs Scans', color: 'amber' };
      }
      if (session.session_status === 'completed' && scanInfo?.hasScans) {
        return { stage: 'completed', label: 'Completed', color: 'green' };
      }
    }
    
    return { stage: 'unknown', label: session.session_status, color: 'gray' };
  };

  // Combine sessions and treatment plans into a timeline
  const timelineItems: TimelineItem[] = [
    ...sessions.map(session => ({
      id: session.id,
      type: 'session' as const,
      title: `${session.session_type.charAt(0).toUpperCase() + session.session_type.slice(1)} Session`,
      date: session.session_date,
      status: session.session_status,
      notes: session.session_notes,
      sessionType: session.session_type,
    })),
    ...treatmentPlans.map(plan => ({
      id: plan.id,
      type: 'treatment' as const,
      title: plan.plan_name,
      date: plan.start_date || plan.created_at,
      status: plan.plan_status,
      duration: plan.duration_weeks,
      endDate: plan.end_date,
    }))
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <div className="space-y-6">
      {/* Timeline Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Treatment Timeline</h2>
          <p className="text-gray-600">Track sessions and treatment plans chronologically</p>
        </div>
        <div className="flex items-center gap-2">
          <FollowUpSessionCreator
            patientId={patientId}
            doctorId={doctorId}
            onSessionCreated={() => window.location.reload()}
          />
          <Button variant="outline">
            <Plus className="w-4 h-4 mr-2" />
            Add Treatment Plan
          </Button>
        </div>
      </div>

      {/* Treatment Plans Overview */}
      {treatmentPlans.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <FileText className="w-5 h-5 mr-2" />
              Active Treatment Plans
            </CardTitle>
            <CardDescription>Current and upcoming treatment protocols</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4">
              {treatmentPlans.map((plan) => (
                <div key={plan.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex-1">
                    <h4 className="font-medium">{plan.plan_name}</h4>
                    <p className="text-sm text-gray-600 capitalize">{plan.treatment_type}</p>
                    {plan.duration_weeks && (
                      <p className="text-sm text-gray-500">Duration: {plan.duration_weeks} weeks</p>
                    )}
                  </div>
                  <div className="flex items-center space-x-2">
                    {plan.start_date && (
                      <span className="text-sm text-gray-500">
                        {new Date(plan.start_date).toLocaleDateString()}
                      </span>
                    )}
                    <Badge variant={getStatusColor(plan.plan_status)}>
                      {plan.plan_status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Timeline */}
      <Card>
        <CardHeader>
          <CardTitle>Session Progress Timeline</CardTitle>
          <CardDescription>Track baseline and follow-up sessions with their completion status</CardDescription>
        </CardHeader>
        <CardContent>
          {timelineItems.length > 0 ? (
            <div className="relative">
              {/* Timeline line */}
              <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-gray-200"></div>
              
              <div className="space-y-6">
                {timelineItems.map((item, index) => {
                  const scanInfo = item.type === 'session' ? getSessionScanInfo(item.id) : null;
                  const progressStage = item.type === 'session' ? getSessionProgressStage(sessions.find(s => s.id === item.id)) : null;

                  return (
                    <div key={item.id} className="relative flex items-start">
                      {/* Timeline dot */}
                      <div className="flex-shrink-0 w-16 h-16 rounded-full bg-white border-4 border-gray-200 flex items-center justify-center relative z-10">
                        {item.type === 'session' ? 
                          getStatusIcon(item.status, scanInfo?.hasScans) : 
                          getStatusIcon(item.status)
                        }
                      </div>
                      
                      {/* Content */}
                      <div className="ml-6 flex-1">
                        <div className="bg-white border rounded-lg p-4 shadow-sm">
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="font-medium">{item.title}</h4>
                            <div className="flex items-center space-x-2">
                              <Badge variant={getStatusColor(item.status)}>
                                {item.status}
                              </Badge>
                              {scanInfo && !scansLoading && (
                                <Badge variant="outline" className="text-xs">
                                  {scanInfo.scanCount} scan{scanInfo.scanCount !== 1 ? 's' : ''}
                                </Badge>
                              )}
                              {progressStage && (
                                <Badge 
                                  variant="outline" 
                                  className={`text-xs ${
                                    progressStage.color === 'green' ? 'border-green-200 text-green-700 bg-green-50' :
                                    progressStage.color === 'amber' ? 'border-amber-200 text-amber-700 bg-amber-50' :
                                    progressStage.color === 'blue' ? 'border-blue-200 text-blue-700 bg-blue-50' :
                                    'border-gray-200 text-gray-700 bg-gray-50'
                                  }`}
                                >
                                  {progressStage.label}
                                </Badge>
                              )}
                            </div>
                          </div>
                          
                          <div className="space-y-1 text-sm text-gray-600">
                            <p>Date: {new Date(item.date).toLocaleDateString()}</p>
                            
                            {item.type === 'treatment' && item.duration && (
                              <p>Duration: {item.duration} weeks</p>
                            )}
                            
                            {item.type === 'treatment' && item.endDate && (
                              <p>End Date: {new Date(item.endDate).toLocaleDateString()}</p>
                            )}
                            
                            {item.type === 'session' && item.notes && (
                              <p className="text-gray-700 mt-2">Notes: {item.notes}</p>
                            )}
                          </div>

                          {/* Session-specific action buttons */}
                          {item.type === 'session' && (
                            <div className="mt-3 pt-3 border-t border-gray-100">
                              {/* Baseline session without scans */}
                              {item.sessionType === 'baseline' && item.status === 'active' && !scanInfo?.hasScans && (
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center text-amber-600">
                                    <AlertTriangle className="w-4 h-4 mr-2" />
                                    <span className="text-sm font-medium">Baseline needs scans to be completed</span>
                                  </div>
                                  <Button
                                    size="sm"
                                    onClick={() => handleStartScan(item.id)}
                                    className="flex items-center gap-2"
                                  >
                                    <Scan className="w-4 h-4" />
                                    Start Scan
                                  </Button>
                                </div>
                              )}

                              {/* Completed baseline with scans - show follow-up option */}
                              {item.sessionType === 'baseline' && item.status === 'completed' && scanInfo?.hasScans && (
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center text-green-600">
                                    <CheckCircle className="w-4 h-4 mr-2" />
                                    <span className="text-sm font-medium">Baseline completed - Ready for follow-up</span>
                                  </div>
                                  <FollowUpSessionCreator
                                    patientId={patientId}
                                    doctorId={doctorId}
                                    onSessionCreated={() => window.location.reload()}
                                    triggerButton={
                                      <Button size="sm" variant="outline">
                                        <UserPlus className="w-4 h-4 mr-2" />
                                        Create Follow-up
                                      </Button>
                                    }
                                  />
                                </div>
                              )}

                              {/* Follow-up session without scans */}
                              {item.sessionType === 'follow_up' && item.status === 'active' && !scanInfo?.hasScans && (
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center text-amber-600">
                                    <AlertTriangle className="w-4 h-4 mr-2" />
                                    <span className="text-sm font-medium">Follow-up needs scans</span>
                                  </div>
                                  <Button
                                    size="sm"
                                    onClick={() => handleStartScan(item.id)}
                                    className="flex items-center gap-2"
                                  >
                                    <Scan className="w-4 h-4" />
                                    Start Scan
                                  </Button>
                                </div>
                              )}

                              {/* Continue active session */}
                              {item.status === 'active' && (
                                <div className="mt-2">
                                  <Button 
                                    size="sm"
                                    onClick={() => navigate(`/doctor/session/${item.id}`)}
                                    variant="outline"
                                  >
                                    Continue Session
                                  </Button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              <Calendar className="w-12 h-12 mx-auto mb-4 text-gray-300" />
              <p>No timeline entries yet</p>
              <p className="text-sm">Create a baseline session to start tracking progress</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
