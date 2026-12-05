import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useToast } from '@/hooks/use-toast';
import { useBranchContext } from '@/contexts/BranchContext';
import { SessionFilters } from '@/doctor/components/filters/SessionFilters';
import { ProcedureSessionReport } from '@/components/doctor/procedures/ProcedureSessionReport';
import { ClinicalReportModal } from '@/components/doctor/ClinicalReportModal';
import { Eye, Play, Plus, Calendar, User, CheckCircle, Clock, AlertCircle, ChevronLeft, ChevronRight, MapPin, Stethoscope, Activity, Zap, FileText } from 'lucide-react';
import { format } from 'date-fns';
import { useMobileDetection } from '@/hooks/useMobileDetection';
import { motion } from 'framer-motion';

interface Session {
  id: string;
  patient_id: string;
  patient_name: string;
  session_type: string;
  session_status: string;
  session_date: string;
  required_analyses: string[];
  completed_analyses_count: number;
  created_at: string;
  branch_id: string | null;
  branch_name: string;
  session_category?: string;
}

export default function DoctorSessions() {
  const navigate = useNavigate();
  const { user } = useDoctorAuth();
  const { toast } = useToast();
  const { isMobile } = useMobileDetection();
  const { selectedBranchId } = useBranchContext();
  
  const [sessions, setSessions] = useState<Session[]>([]);
  const [filteredSessions, setFilteredSessions] = useState<Session[]>([]);
  const [paginatedSessions, setPaginatedSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [sessionsPerPage] = useState(10);
  const [viewReportSessionId, setViewReportSessionId] = useState<string | null>(null);
  const [clinicalReportModal, setClinicalReportModal] = useState<{
    type: 'facial' | 'hair' | 'skin';
    reportId: string;
    patientId: string;
    sessionId: string;
  } | null>(null);

  useEffect(() => {
    if (user) {
      loadSessions();
    }
  }, [user, selectedBranchId]);

  useEffect(() => {
    filterSessions();
  }, [sessions, searchTerm, selectedStatus, selectedType, selectedBranchId]);

  useEffect(() => {
    paginateSessions();
  }, [filteredSessions, currentPage, sessionsPerPage]);

  const loadSessions = async () => {
    if (!user) return;

    try {
      let query = supabase
        .from('patient_scan_sessions')
        .select(`
          id,
          patient_id,
          session_type,
          session_status,
          session_date,
          session_category,
          required_analyses,
          created_at,
          branch_id,
          profiles!patient_id(full_name),
          clinic_branches(branch_name)
        `)
        .eq('doctor_id', user.id);

      // Apply branch filter - only filter if a specific branch is selected
      if (selectedBranchId && selectedBranchId !== 'all') {
        query = query.eq('branch_id', selectedBranchId);
      }

      query = query.order('session_date', { ascending: false });

      const { data, error } = await query;

      if (error) throw error;

      const sessionList: Session[] = [];
      for (const session of data || []) {
        const completedCount = await getCompletedAnalysesCount(session.id);
        
        sessionList.push({
          id: session.id,
          patient_id: session.patient_id,
          patient_name: session.profiles?.full_name || 'Unknown Patient',
          session_type: session.session_type || 'baseline',
          session_status: session.session_status,
          session_date: session.session_date,
          required_analyses: Array.isArray(session.required_analyses) 
            ? session.required_analyses.map(String) 
            : [],
          completed_analyses_count: completedCount,
          created_at: session.created_at,
          branch_id: session.branch_id,
          branch_name: session.clinic_branches?.branch_name || 'Unknown Branch',
          session_category: session.session_category || 'clinical'
        });
      }
      
      setSessions(sessionList);
    } catch (error) {
      console.error('Error loading sessions:', error);
      toast({
        title: "Error",
        description: "Failed to load sessions",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const getCompletedAnalysesCount = async (sessionId: string) => {
    try {
      const [facial, hair, skin] = await Promise.all([
        supabase.from('comprehensive_facial_analysis').select('id').eq('session_id', sessionId),
        supabase.from('comprehensive_hair_analysis').select('id').eq('session_id', sessionId),
        supabase.from('targeted_skin_analysis').select('id').eq('session_id', sessionId)
      ]);

      return (facial.data?.length || 0) + (hair.data?.length || 0) + (skin.data?.length || 0);
    } catch (error) {
      console.error('Error getting completed analyses:', error);
      return 0;
    }
  };

  const filterSessions = () => {
    let filtered = sessions;

    if (searchTerm) {
      filtered = filtered.filter(
        session =>
          session.patient_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          session.session_type.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (selectedStatus !== 'all') {
      filtered = filtered.filter(session => session.session_status === selectedStatus);
    }

    if (selectedType !== 'all') {
      filtered = filtered.filter(session => session.session_type === selectedType);
    }

    if (selectedBranchId !== 'all') {
      filtered = filtered.filter(session => session.branch_id === selectedBranchId);
    }

    setFilteredSessions(filtered);
    setCurrentPage(1);
  };

  const paginateSessions = () => {
    const startIndex = (currentPage - 1) * sessionsPerPage;
    const endIndex = startIndex + sessionsPerPage;
    setPaginatedSessions(filteredSessions.slice(startIndex, endIndex));
  };

  const totalPages = Math.ceil(filteredSessions.length / sessionsPerPage);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const getStatusBadge = (status: string) => {
    const config = {
      completed: { color: 'bg-scoring-good/10 text-scoring-good border-scoring-good/20', icon: CheckCircle },
      active: { color: 'bg-primary/10 text-primary border-primary/20', icon: Clock },
      pending: { color: 'bg-muted text-muted-foreground border-border', icon: AlertCircle }
    };

    const { color, icon: Icon } = config[status as keyof typeof config] || config.pending;
    
    return (
      <Badge className={`${color} flex items-center gap-1 text-[10px]`}>
        <Icon className="w-3 h-3" />
        {status}
      </Badge>
    );
  };

  const getTypeBadge = (type: string) => {
    const isBaseline = type === 'baseline';
    return (
      <Badge variant={isBaseline ? 'default' : 'secondary'} className="text-[10px] flex items-center gap-1">
        <Stethoscope className="w-3 h-3" />
        {isBaseline ? 'Clinical Baseline' : 'Clinical Follow-up'}
      </Badge>
    );
  };

  const getProcedureBadge = (sessionNumber: number) => {
    return (
      <Badge variant="outline" className="text-[10px] flex items-center gap-1 border-primary/50 text-primary">
        <Activity className="w-3 h-3" />
        Procedure Session {sessionNumber}
      </Badge>
    );
  };

  const getProgressText = (completed: number, required: number) => {
    if (required === 0) return 'No analyses';
    const percentage = Math.round((completed / required) * 100);
    return `${completed}/${required} (${percentage}%)`;
  };

  const handleViewPatient = (session: Session) => {
    navigate(`/doctor/patient/${session.patient_id}`);
  };

  const handleContinueSession = (session: Session) => {
    const params = new URLSearchParams({
      patientId: session.patient_id,
      sessionId: session.id,
      sessionType: session.session_type,
      categories: session.required_analyses[0] || ''
    });
    navigate(`/doctor/workflow/session/scan?${params.toString()}`);
  };

  const handleViewReport = async (session: Session) => {
    // For procedure sessions, use ProcedureSessionReport
    if (session.session_category === 'procedure') {
      setViewReportSessionId(session.id);
      return;
    }

    // For clinical sessions, find the analysis and open ClinicalReportModal
    try {
      // Try to find the analysis in order of preference
      const { data: facial, error: facialError } = await supabase
        .from('comprehensive_facial_analysis')
        .select('id')
        .eq('session_id', session.id)
        .limit(1)
        .maybeSingle();
      
      if (facialError) {
        console.error('Error fetching facial analysis:', facialError);
      }
      
      if (facial) {
        setClinicalReportModal({
          type: 'facial',
          reportId: facial.id,
          patientId: session.patient_id,
          sessionId: session.id
        });
        return;
      }

      const { data: hair, error: hairError } = await supabase
        .from('comprehensive_hair_analysis')
        .select('id')
        .eq('session_id', session.id)
        .limit(1)
        .maybeSingle();

      if (hairError) {
        console.error('Error fetching hair analysis:', hairError);
      }

      if (hair) {
        setClinicalReportModal({
          type: 'hair',
          reportId: hair.id,
          patientId: session.patient_id,
          sessionId: session.id
        });
        return;
      }

      const { data: skin, error: skinError } = await supabase
        .from('targeted_skin_analysis')
        .select('id')
        .eq('session_id', session.id)
        .limit(1)
        .maybeSingle();

      if (skinError) {
        console.error('Error fetching skin analysis:', skinError);
      }

      if (skin) {
        setClinicalReportModal({
          type: 'skin',
          reportId: skin.id,
          patientId: session.patient_id,
          sessionId: session.id
        });
        return;
      }

      toast({
        title: "No Report Found",
        description: "No analysis report found for this session",
        variant: "destructive"
      });
    } catch (error) {
      console.error('Error finding report:', error);
      toast({
        title: "Error",
        description: "Failed to load report",
        variant: "destructive"
      });
    }
  };

  if (loading) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-8 bg-muted rounded w-1/4"></div>
        <div className="h-96 bg-muted rounded"></div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col space-y-3 overflow-hidden">
      <div className="flex flex-col sm:flex-row gap-2 flex-shrink-0">
        <SessionFilters
          searchTerm={searchTerm}
          selectedStatus={selectedStatus}
          selectedType={selectedType}
          onSearchChange={setSearchTerm}
          onStatusChange={setSelectedStatus}
          onTypeChange={setSelectedType}
        />
      </div>

      {/* Desktop Table View */}
      {!isMobile ? (
        <div className="bg-background border rounded-lg flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-background">
                <TableRow>
                  <TableHead className="w-[200px]">Patient</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead>Session Date</TableHead>
                  <TableHead>Progress</TableHead>
                  <TableHead>Report</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedSessions.map(session => (
                  <TableRow key={session.id} className="hover:bg-muted/50">
                    <TableCell className="font-medium">
                      <div className="flex items-center space-x-2">
                        <User className="w-4 h-4 text-muted-foreground" />
                        <span>{session.patient_name}</span>
                      </div>
                    </TableCell>
                    <TableCell>{getTypeBadge(session.session_type)}</TableCell>
                    <TableCell>{getStatusBadge(session.session_status)}</TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2 text-sm">
                        <MapPin className="w-3.5 h-3.5 text-muted-foreground" />
                        <span>{session.branch_name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                        <Calendar className="w-4 h-4" />
                        <span>{format(new Date(session.session_date), 'MMM d, yyyy')}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        {getProgressText(session.completed_analyses_count, session.required_analyses.length)}
                      </div>
                    </TableCell>
                    <TableCell>
                      {session.session_status === 'completed' ? (
                        <Button 
                          type="button"
                          variant="ghost" 
                          size="sm"
                          onClick={() => handleViewReport(session)}
                        >
                          <FileText className="h-4 w-4" />
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">N/A</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end space-x-2">
                        <Button variant="outline" size="sm" onClick={() => handleViewReport(session)}>
                          <Eye className="w-4 h-4 mr-1" />
                          View Report
                        </Button>
                        {session.session_status === 'active' && (
                          <Button size="sm" onClick={() => handleContinueSession(session)}>
                            <Play className="w-4 h-4 mr-1" />
                            Continue
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {paginatedSessions.length === 0 && (
              <div className="p-8 text-center">
                <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">No sessions found</h3>
                <p className="text-muted-foreground mb-4">
                  {searchTerm || selectedStatus !== 'all' || selectedType !== 'all' || selectedBranchId !== 'all'
                    ? 'Try adjusting your filters.'
                    : 'Start creating sessions.'}
                </p>
                <Button onClick={() => navigate('/doctor/new-session')}>
                  <Plus className="w-4 h-4 mr-2" />
                  New Session
                </Button>
              </div>
            )}
          </div>

          {filteredSessions.length > sessionsPerPage && (
            <div className="flex items-center justify-between border-t p-4 flex-shrink-0">
              <div className="text-sm text-muted-foreground">
                Showing {(currentPage - 1) * sessionsPerPage + 1} to{' '}
                {Math.min(currentPage * sessionsPerPage, filteredSessions.length)} of{' '}
                {filteredSessions.length} sessions
              </div>
              
              <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                >
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  Previous
                </Button>
                
                <div className="flex items-center space-x-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                    <Button
                      key={page}
                      variant={currentPage === page ? "default" : "outline"}
                      size="sm"
                      onClick={() => handlePageChange(page)}
                      className="w-8 h-8 p-0"
                    >
                      {page}
                    </Button>
                  ))}
                </div>
                
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages}
                >
                  Next
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Mobile Card View */
        <div className="flex-1 overflow-auto space-y-2 pb-20">
          {paginatedSessions.map((session, index) => (
            <motion.div
              key={session.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              className="bg-card border border-border rounded-lg p-3"
              onClick={() => navigate(`/doctor/session/${session.id}`)}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex-1">
                  <h3 className="font-semibold text-sm">{session.patient_name}</h3>
                  <div className="flex items-center gap-2 mt-1">
                    {getTypeBadge(session.session_type)}
                    {getStatusBadge(session.session_status)}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-muted-foreground">
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3 h-3" />
                  <span>{session.branch_name}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3 h-3" />
                  <span>{format(new Date(session.session_date), 'MMM d, yyyy')}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3 h-3" />
                  <span>Progress: {getProgressText(session.completed_analyses_count, session.required_analyses.length)}</span>
                </div>
              </div>

              <div className="flex gap-2 mt-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleViewPatient(session);
                  }}
                  className="flex-1"
                >
                  <Eye className="w-3 h-3 mr-1" />
                  View
                </Button>
                {session.session_status === 'active' && (
                  <Button
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleContinueSession(session);
                    }}
                    className="flex-1"
                  >
                    <Play className="w-3 h-3 mr-1" />
                    Continue
                  </Button>
                  )}
                </div>
              </motion.div>
            ))}

            {paginatedSessions.length === 0 && (
            <div className="p-8 text-center">
              <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">No sessions found</h3>
              <p className="text-muted-foreground mb-4 text-sm">
                {searchTerm || selectedStatus !== 'all' || selectedType !== 'all' || selectedBranchId !== 'all'
                  ? 'Try adjusting your filters.'
                  : 'Start creating sessions.'}
              </p>
              <Button onClick={() => navigate('/doctor/new-session')}>
                <Plus className="w-4 h-4 mr-2" />
                New Session
              </Button>
            </div>
          )}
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

      {/* Clinical Report Modal */}
      {clinicalReportModal && (
        <ClinicalReportModal
          reportType={clinicalReportModal.type}
          reportId={clinicalReportModal.reportId}
          patientId={clinicalReportModal.patientId}
          sessionId={clinicalReportModal.sessionId}
          open={!!clinicalReportModal}
          onOpenChange={(open) => !open && setClinicalReportModal(null)}
        />
      )}
    </div>
  );
}
