import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { 
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { 
  ChevronDown, 
  ChevronRight, 
  Calendar, 
  Activity, 
  CheckCircle, 
  Clock, 
  AlertTriangle,
  Play,
  Trash2,
  Scan,
  Eye,
  Plus
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useSessionScans } from '@/hooks/useSessionScans';
import { GenerateTreatmentButton } from './GenerateTreatmentButton';
import { Skeleton } from '@/components/ui/skeleton';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { TreatmentPlanModal } from './TreatmentPlanModal';
import { ProcedureSessionReport } from './procedures/ProcedureSessionReport';

interface EnhancedTimelineProps {
  sessions: any[];
  patientId: string;
  doctorId: string;
  filterType?: 'facial' | 'hair' | 'targeted' | null;
  onCreateFollowUp?: (baselineId: string) => void;
  onDeleteSession?: (sessionId: string) => void;
  onContinueSession?: (sessionId: string) => void;
  onStartScan?: (sessionId: string) => void;
  onGenerateTreatment?: (sessionId: string, sessionType: string) => void;
  onTreatmentGenerated?: () => void;
  sessionsPerPage?: number;
}

export const EnhancedPatientTimeline: React.FC<EnhancedTimelineProps> = ({
  sessions,
  patientId,
  doctorId,
  filterType,
  onCreateFollowUp,
  onDeleteSession,
  onContinueSession,
  onStartScan,
  onGenerateTreatment,
  onTreatmentGenerated,
  sessionsPerPage = 20
}) => {
  const navigate = useNavigate();
  const [expandedBaselines, setExpandedBaselines] = useState<Set<string>>(new Set());
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [sessionToDelete, setSessionToDelete] = useState<any>(null);
  const [viewReportSessionId, setViewReportSessionId] = useState<string | null>(null);
const [currentPage, setCurrentPage] = useState(1);

// Treatment plan modal state
const [treatmentModalOpen, setTreatmentModalOpen] = useState(false);
const [selectedSessionForTreatment, setSelectedSessionForTreatment] = useState<{
  sessionId: string;
  analysisId: string;
} | null>(null);
const [existingTreatmentPlan, setExistingTreatmentPlan] = useState<any>(null);

// Load treatment plans for this patient/doctor
const { data: treatmentPlans = [], refetch: refetchTreatments } = useQuery({
  queryKey: ['timeline-treatments', patientId, doctorId],
  queryFn: async () => {
    const { data, error } = await supabase
      .from('treatment_suggestions')
      .select('*')
      .eq('patient_id', patientId)
      .eq('doctor_id', doctorId)
      .in('approval_status', ['pending', 'approved', 'completed'])
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  },
  enabled: Boolean(patientId && doctorId)
});

// Fast session scanning - filter-aware
const sessionIds = useMemo(() => sessions.map(session => session.id), [sessions]);
const { sessionScans, loading: scansLoading } = useSessionScans(sessionIds, filterType);

// Fetch ALL analyses for this patient (not just session-linked ones)
const { data: allPatientAnalyses = [], isLoading: analysesLoading } = useQuery({
  queryKey: ['patient-all-analyses', patientId, filterType],
  queryFn: async () => {
    if (!filterType) return [];
    
    if (filterType === 'hair') {
      const { data, error } = await supabase
        .from('comprehensive_hair_analysis')
        .select('id, session_id, created_at, is_active, overall_health_score')
        .eq('patient_id', patientId)
        .eq('doctor_id', doctorId)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data || [];
    } else if (filterType === 'facial') {
      const { data, error } = await supabase
        .from('comprehensive_facial_analysis')
        .select(`
          id, 
          session_id, 
          created_at, 
          overall_analysis,
          patient_scan_sessions!inner(doctor_id)
        `)
        .eq('patient_id', patientId)
        .eq('patient_scan_sessions.doctor_id', doctorId)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data || [];
    } else if (filterType === 'targeted') {
      const { data, error } = await supabase
        .from('targeted_skin_analysis')
        .select('id, session_id, created_at, diagnosis_name')
        .eq('patient_id', patientId)
        .eq('doctor_id', doctorId)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data || [];
    }
    
    return [];
  },
  enabled: Boolean(patientId && filterType)
});

// Fetch procedure sessions with analyses for this patient
const { data: procedureSessionsWithAnalyses = [] } = useQuery({
  queryKey: ['patient-procedure-analyses', patientId, doctorId, filterType],
  queryFn: async () => {
    if (!filterType || (filterType !== 'hair' && filterType !== 'facial' && filterType !== 'targeted')) return [];
    
    const { data, error } = await supabase
      .from('procedure_sessions')
      .select(`
        id,
        session_number,
        scheduled_date,
        status,
        checked_in_at,
        analysis_id,
        procedure_bookings!inner(
          id,
          patient_id,
          doctor_id,
          clinic_procedures!inner(
            procedure_name,
            procedure_category,
            procedure_types!inner(
              analysis_category
            )
          )
        )
      `)
      .eq('procedure_bookings.patient_id', patientId)
      .eq('procedure_bookings.doctor_id', doctorId)
      .not('analysis_id', 'is', null);
    
    if (error) throw error;
    
    const filtered = (data || []).filter((session: any) => {
      const analysisCategory = session.procedure_bookings?.clinic_procedures?.procedure_types?.analysis_category;
      // Treat legacy 'skin_facial' as facial, and map 'targeted' procedures to 'targeted' tab
      const normalizedCategory = analysisCategory === 'skin_facial' ? 'facial' : analysisCategory;
      return (filterType === 'hair' && normalizedCategory === 'hair') ||
             (filterType === 'facial' && normalizedCategory === 'facial') ||
             (filterType === 'targeted' && normalizedCategory === 'targeted');
    });
    
    return filtered;
  },
  enabled: Boolean(patientId && doctorId && filterType)
});

// Map treatment plans by session id for quick lookup
const treatmentBySessionId = useMemo(() => {
  const map = new Map<string, any>();
  (treatmentPlans || []).forEach((plan: any) => {
    if (plan?.session_id && !map.has(plan.session_id)) {
      map.set(plan.session_id, plan);
    }
  });
  return map;
}, [treatmentPlans]);

  const getSessionScanInfo = useMemo(() => {
    return (sessionId: string) => {
      return sessionScans.find(scan => scan.sessionId === sessionId);
    };
  }, [sessionScans]);

  // Group sessions by baseline (filter-aware) - moved before pagination
  const allGroupedSessions = useMemo(() => {
    if (!filterType) {
      const baselines = sessions.filter(s => s.session_type === 'baseline');
      return baselines.map(baseline => {
        const followUps = sessions.filter(s => s.session_type === 'follow_up' && s.baseline_session_id === baseline.id);
        return { baseline, followUps, isProcedure: false };
      });
    }

    const targetType: 'facial' | 'hair' | 'skin' = (filterType === 'hair' ? 'hair' : filterType === 'targeted' ? 'skin' : 'facial');

    // Get all session IDs that have analyses from the direct query
    const sessionIdsWithAnalyses = new Set(
      allPatientAnalyses
        .filter(a => a.session_id)
        .map(a => a.session_id)
    );

    // Include baselines that either have the target analysis or any of their follow-ups have it
    const baselines = sessions
      .filter(s => s.session_type === 'baseline')
      .filter(baseline => {
        const baselineInfo = getSessionScanInfo(baseline.id);
        const baselineMatches = baselineInfo?.analysisType === targetType || sessionIdsWithAnalyses.has(baseline.id);
        const hasMatchingFollowUp = sessions.some(s =>
          s.session_type === 'follow_up' &&
          s.baseline_session_id === baseline.id &&
          (getSessionScanInfo(s.id)?.analysisType === targetType || sessionIdsWithAnalyses.has(s.id))
        );
        return baselineMatches || hasMatchingFollowUp;
      });

    const clinicalGroups = baselines.map(baseline => {
      const followUps = sessions.filter(s =>
        s.session_type === 'follow_up' &&
        s.baseline_session_id === baseline.id &&
        (getSessionScanInfo(s.id)?.analysisType === targetType || sessionIdsWithAnalyses.has(s.id))
      );
      return { baseline, followUps, isProcedure: false };
    });

    // Add procedure sessions as individual "groups" (no baseline/follow-up structure)
    const procedureGroups = (procedureSessionsWithAnalyses || []).map((procSession: any) => {
      const procedureName = procSession.procedure_bookings?.clinic_procedures?.procedure_name || 'Unknown Procedure';
      const bookingId = procSession.procedure_bookings?.id;
      
      // Create a pseudo-baseline session object for procedure sessions
      const pseudoBaseline = {
        id: procSession.id,
        session_type: 'procedure',
        session_status: procSession.status,
        created_at: procSession.checked_in_at || procSession.scheduled_date,
        notes: `Procedure - ${procedureName} - Session ${procSession.session_number}`,
        isProcedureSession: true,
        procedureName,
        sessionNumber: procSession.session_number,
        analysisId: procSession.analysis_id,
        bookingId
      };
      
      return { baseline: pseudoBaseline, followUps: [], isProcedure: true };
    });

    // Merge clinical and procedure groups, sorted by date (most recent first)
    const allGroups = [...clinicalGroups, ...procedureGroups].sort((a, b) => {
      const dateA = new Date(a.baseline.created_at).getTime();
      const dateB = new Date(b.baseline.created_at).getTime();
      return dateB - dateA;
    });

    return allGroups;
  }, [sessions, filterType, getSessionScanInfo, allPatientAnalyses, procedureSessionsWithAnalyses]);

  // Pagination - apply to grouped sessions
  const totalGroups = allGroupedSessions.length;
  const totalPages = Math.ceil(totalGroups / sessionsPerPage);
  const startIndex = (currentPage - 1) * sessionsPerPage;
  const endIndex = startIndex + sessionsPerPage;
  const groupedSessions = allGroupedSessions.slice(startIndex, endIndex);


  const getSessionStatus = useMemo(() => {
    return (session: any) => {
      const scanInfo = getSessionScanInfo(session.id);
      
      if (session.session_status === 'completed' && scanInfo?.hasScans) {
        return { status: 'completed', label: 'Completed', color: 'bg-green-100 text-green-800', icon: CheckCircle };
      }
      if (session.session_status === 'checked_in') {
        return { status: 'in_progress', label: scanInfo?.hasScans ? 'Scan Done' : 'In Progress', color: 'bg-blue-100 text-blue-800', icon: Clock };
      }
      if (session.session_status === 'active' && !scanInfo?.hasScans) {
        return { status: 'needs_scans', label: 'Needs Scans', color: 'bg-amber-100 text-amber-800', icon: AlertTriangle };
      }
      if (session.session_status === 'active' && scanInfo?.hasScans) {
        return { status: 'ready_complete', label: 'Ready to Complete', color: 'bg-blue-100 text-blue-800', icon: Clock };
      }
      return { status: 'draft', label: 'Draft', color: 'bg-gray-100 text-gray-800', icon: Clock };
    };
  }, [getSessionScanInfo]);

  const toggleBaseline = (baselineId: string) => {
    const newExpanded = new Set(expandedBaselines);
    if (newExpanded.has(baselineId)) {
      newExpanded.delete(baselineId);
    } else {
      newExpanded.add(baselineId);
    }
    setExpandedBaselines(newExpanded);
  };

  const handleDeleteClick = (session: any) => {
    setSessionToDelete(session);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (sessionToDelete && onDeleteSession) {
      onDeleteSession(sessionToDelete.id);
    }
    setDeleteDialogOpen(false);
    setSessionToDelete(null);
  };

  const getActionButtons = (session: any) => {
    const buttons = [] as React.ReactNode[];
    const status = getSessionStatus(session);
    const scanInfo = getSessionScanInfo(session.id);

    // Does this session have a treatment plan?
    const sessionPlan = (treatmentPlans as any[])?.find((p: any) => p?.session_id === session.id);

    // For procedure sessions, only show View Report button
    if (session.isProcedureSession && session.analysisId) {
      const reportType = filterType === 'hair' ? 'hair' : 'facial';
      buttons.push(
        <Button
          key="view"
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            setViewReportSessionId(session.id);
          }}
        >
          <Eye className="w-3 h-3 mr-1" />
          View Report
        </Button>
      );
      return buttons;
    }

    // Start/Continue Session button (only for clinical sessions)
    if (status.status === 'needs_scans') {
      buttons.push(
        <Button
          key="start"
          size="sm"
          onClick={() => {
            if (onStartScan) {
              onStartScan(session.id);
            } else {
              navigate(`/doctor/scan/${session.id}?patientId=${patientId}`);
            }
          }}
        >
          <Play className="w-3 h-3 mr-1" />
          Start Scan
        </Button>
      );
    } else if (status.status === 'ready_complete') {
      buttons.push(
        <Button
          key="continue"
          size="sm"
          onClick={() => {
            if (onContinueSession) {
              onContinueSession(session.id);
            } else {
              navigate(`/doctor/scan/${session.id}?patientId=${patientId}`);
            }
          }}
        >
          <Play className="w-3 h-3 mr-1" />
          Continue
        </Button>
      );
    }

    // View Report button
    if (scanInfo?.hasAnalysis && scanInfo?.analysisId) {
      const derivedType = (scanInfo.analysisType ?? (filterType === 'hair' ? 'hair' : filterType === 'targeted' ? 'skin' : 'facial')) as 'facial' | 'hair' | 'skin';
      buttons.push(
        <Button
          key="view"
          size="sm"
          variant="outline"
          onClick={() => {
            navigate(`/doctor/report/${derivedType}/${scanInfo.analysisId}?patientId=${patientId}&sessionId=${session.id}`);
          }}
        >
          <Eye className="w-3 h-3 mr-1" />
          View
        </Button>
      );
    }
    
    // Treatment: show View Treatment if a plan exists for this session; otherwise allow Generate (baseline only)
    if (scanInfo?.hasAnalysis && scanInfo?.analysisId) {
      const reportType: 'facial' | 'hair' | 'skin' = (scanInfo.analysisType ?? (
        filterType === 'hair' ? 'hair' : filterType === 'targeted' ? 'skin' : 'facial'
      )) as 'facial' | 'hair' | 'skin';

      if (sessionPlan) {
        buttons.push(
          <Button
            key="view-treatment"
            size="sm"
            variant="default"
            onClick={() => {
              setSelectedSessionForTreatment({ sessionId: session.id, analysisId: scanInfo.analysisId });
              setExistingTreatmentPlan(sessionPlan);
              setTreatmentModalOpen(true);
            }}
            className="h-8"
          >
            <Eye className="w-3 h-3 mr-1" />
            View Treatment
          </Button>
        );
      } else if (session.session_type === 'baseline') {
        buttons.push(
          <GenerateTreatmentButton
            key="treatment"
            reportId={scanInfo.analysisId}
            reportType={reportType}
            patientId={patientId}
            doctorId={doctorId}
            sessionId={session.id}
            className="h-8"
          />
        );
      }
    }

    // Create Follow-up button for completed baseline sessions
    if (session.session_type === 'baseline' && status.status === 'completed') {
      buttons.push(
        <Button
          key="followup"
          size="sm"
          variant="outline"
          onClick={() => onCreateFollowUp && onCreateFollowUp(session.id)}
        >
          <Plus className="w-3 h-3 mr-1" />
          Follow-up
        </Button>
      );
    }

    // Delete button
    buttons.push(
      <Button
        key="delete"
        size="sm"
        variant="destructive"
        onClick={() => handleDeleteClick(session)}
      >
        <Trash2 className="w-3 h-3 mr-1" />
        Delete
      </Button>
    );

    return buttons;
  };


  if (scansLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (groupedSessions.length === 0) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <div className="text-gray-500">
            <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <h3 className="text-lg font-medium mb-2">No Sessions Found</h3>
            <p className="text-sm">
              {filterType 
                ? `No ${filterType} sessions found for this patient.`
                : 'No sessions found for this patient.'
              }
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary Header - Shows total count when filter is active */}
      {filterType && (allPatientAnalyses.length > 0 || procedureSessionsWithAnalyses.length > 0) && (
        <div className="bg-primary/10 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-foreground">
                {allPatientAnalyses.length + procedureSessionsWithAnalyses.length} {filterType === 'hair' ? 'Hair' : filterType === 'facial' ? 'Facial' : 'Skin'} Analyses Found
              </h3>
              <p className="text-sm text-muted-foreground">
                {allPatientAnalyses.length} clinical sessions, {procedureSessionsWithAnalyses.length} procedure sessions
              </p>
            </div>
            <Badge variant="outline" className="text-lg px-4 py-2">
              {allPatientAnalyses.length + procedureSessionsWithAnalyses.length} Total
            </Badge>
          </div>
        </div>
      )}

      {/* Grouped Sessions by Baseline */}
      {groupedSessions.map(({ baseline, followUps, isProcedure }) => {
        const baselineStatus = getSessionStatus(baseline);
        const baselineScanInfo = getSessionScanInfo(baseline.id);
        const isExpanded = expandedBaselines.has(baseline.id);

        // Procedure sessions display differently (no collapsible, simpler card)
        if (isProcedure) {
          return (
            <Card key={baseline.id} className="border-l-4 border-l-purple-500">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div>
                      <CardTitle className="text-lg font-semibold text-gray-900">
                        {baseline.procedureName} - Session {baseline.sessionNumber}
                      </CardTitle>
                      <div className="flex items-center space-x-2 mt-1">
                        <Badge variant="secondary" className="bg-purple-100 text-purple-800">
                          <Activity className="h-3 w-3 mr-1" />
                          Procedure Session
                        </Badge>
                        <span className="text-sm text-gray-500">
                          {new Date(baseline.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {getActionButtons(baseline)}
                  </div>
                </div>
              </CardHeader>
            </Card>
          );
        }

        // Clinical sessions (baseline + follow-ups) display with collapsible structure
        return (
          <Card key={baseline.id} className="border-l-4 border-l-blue-500">
            <Collapsible open={isExpanded} onOpenChange={() => toggleBaseline(baseline.id)}>
              <CollapsibleTrigger asChild>
                <CardHeader className="cursor-pointer hover:bg-gray-50 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4 text-gray-400" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-gray-400" />
                      )}
                      <div>
                        <CardTitle className="text-lg font-semibold text-gray-900">
                          Baseline Session
                        </CardTitle>
                        <div className="flex items-center space-x-2 mt-1">
                          <Badge 
                            variant="secondary" 
                            className={baselineStatus.color}
                          >
                            <baselineStatus.icon className="h-3 w-3 mr-1" />
                            {baselineStatus.label}
                          </Badge>
                          <span className="text-sm text-gray-500">
                            {new Date(baseline.created_at).toLocaleDateString()}
                          </span>
                          {baselineScanInfo && (
                            <Badge variant="outline" className="text-xs">
                              {baselineScanInfo.displayText}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Activity className="h-4 w-4 text-gray-400" />
                      <span className="text-sm text-gray-500">
                        {followUps.length} follow-up{followUps.length !== 1 ? 's' : ''}
                      </span>
                    </div>
                  </div>
                </CardHeader>
              </CollapsibleTrigger>

              <CollapsibleContent>
                <CardContent className="pt-0 space-y-4">
                  {/* Baseline Session Actions */}
                  <div className="bg-blue-50 rounded-lg p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-medium text-gray-900">Baseline Session</h4>
                        <p className="text-sm text-gray-500 mt-1">
                          Created on {new Date(baseline.created_at).toLocaleDateString()}
                        </p>
                        {baseline.notes && (
                          <p className="text-sm text-gray-600 mt-2">{baseline.notes}</p>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {getActionButtons(baseline)}
                      </div>
                    </div>
                  </div>

                  {/* Follow-up Sessions */}
                  {followUps.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="font-medium text-gray-900">Follow-up Sessions</h4>
                      {followUps.map((followUp) => {
                        const followUpStatus = getSessionStatus(followUp);
                        const followUpScanInfo = getSessionScanInfo(followUp.id);

                        return (
                          <div key={followUp.id} className="bg-gray-50 rounded-lg p-4">
                            <div className="flex items-center justify-between">
                              <div>
                                <div className="flex items-center space-x-2">
                                  <Badge 
                                    variant="secondary" 
                                    className={followUpStatus.color}
                                  >
                                    <followUpStatus.icon className="h-3 w-3 mr-1" />
                                    {followUpStatus.label}
                                  </Badge>
                                  <span className="text-sm text-gray-500">
                                    {new Date(followUp.created_at).toLocaleDateString()}
                                  </span>
                                  {followUpScanInfo && (
                                    <Badge variant="outline" className="text-xs">
                                      {followUpScanInfo.displayText}
                                    </Badge>
                                  )}
                                </div>
                                {followUp.notes && (
                                  <p className="text-sm text-gray-600 mt-2">{followUp.notes}</p>
                                )}
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {getActionButtons(followUp)}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </CollapsibleContent>
            </Collapsible>
          </Card>
        );
      })}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center items-center space-x-2 mt-6">
          <Button
            variant="outline"
            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
            disabled={currentPage === 1}
          >
            Previous
          </Button>
          <span className="text-sm text-gray-500">
            Page {currentPage} of {totalPages}
          </span>
          <Button
            variant="outline"
            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
            disabled={currentPage === totalPages}
          >
            Next
          </Button>
        </div>
      )}

      {/* Procedure Report Dialog */}
      {viewReportSessionId && (
        <ProcedureSessionReport
          sessionId={viewReportSessionId}
          open={!!viewReportSessionId}
          onOpenChange={(open) => !open && setViewReportSessionId(null)}
        />
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Session</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this session? This action cannot be undone.
              {sessionToDelete?.session_type === 'baseline' && 
                ' Deleting a baseline session will also delete all associated follow-up sessions.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};