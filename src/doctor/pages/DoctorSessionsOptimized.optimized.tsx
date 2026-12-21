import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useToast } from '@/hooks/use-toast';
import { useBranchContext } from '@/contexts/BranchContext';
import { 
  Eye, 
  Play, 
  Plus, 
  Calendar, 
  User, 
  CheckCircle, 
  Clock, 
  AlertCircle, 
  ChevronLeft, 
  ChevronRight,
  Filter,
  MoreHorizontal,
  Download,
  RefreshCw,
  Grid3X3,
  List,
  SortAsc,
  SortDesc
} from 'lucide-react';
import { format } from 'date-fns';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useDoctorHeaderActions } from '@/doctor/components/layout/DoctorLayout';
import { SessionsHeaderActions } from '@/doctor/components/SessionsHeaderActions';

interface Session {
  id: string;
  patient_id: string;
  patient_name: string;
  branch_name: string;
  session_type: string;
  session_status: string;
  session_date: string;
  session_category: string;
  analysis_type: string;
  required_analyses: string[];
  completed_analyses_count: number;
  created_at: string;
  progress_percentage: number;
}

type ViewMode = 'table' | 'grid';
type SortField = 'session_date' | 'patient_name' | 'session_type' | 'session_status' | 'branch_name';
type SortOrder = 'asc' | 'desc';

export default function DoctorSessions() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useDoctorAuth();
  const { toast } = useToast();
  const { setActions, clearActions } = useDoctorHeaderActions();
  const { selectedBranchId } = useBranchContext();

  // State
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  // View and filtering state
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [searchTerm, setSearchTerm] = useState(searchParams.get('search') || '');
  const [selectedStatus, setSelectedStatus] = useState<string>(searchParams.get('status') || 'all');
  const [selectedType, setSelectedType] = useState<string>(searchParams.get('type') || 'all');
  const [sortField, setSortField] = useState<SortField>('session_date');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [sessionsPerPage] = useState(20);

  useEffect(() => {
    if (user) {
      loadSessions();
    }
  }, [user, selectedBranchId]);

  // Update URL params when filters change
  useEffect(() => {
    const params = new URLSearchParams();
    if (searchTerm) params.set('search', searchTerm);
    if (selectedStatus !== 'all') params.set('status', selectedStatus);
    if (selectedType !== 'all') params.set('type', selectedType);
    setSearchParams(params);
  }, [searchTerm, selectedStatus, selectedType, setSearchParams]);

  // Inject header actions into main header - defined early but references handleRefresh defined later
  React.useEffect(() => {
    const handleRefresh = async () => {
      setRefreshing(true);
      await loadSessions();
      setRefreshing(false);
    };

    setActions(
      <SessionsHeaderActions
        viewMode={viewMode}
        setViewMode={setViewMode}
        refreshing={refreshing}
        onRefresh={handleRefresh}
      />
    );
    return () => clearActions();
  }, [viewMode, refreshing, setActions, clearActions]);

  // OPTIMIZED: Single query with all data including analysis counts
  const loadSessions = async () => {
    if (!user) return;
    
    setLoading(true);
    try {
      // For now, use the optimized fallback method directly
      // TODO: Create RPC function 'get_doctor_sessions_with_analysis_counts' in Supabase
      await loadSessionsFallback();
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

  // Fallback method with optimized queries
  const loadSessionsFallback = async () => {
    try {
      // Get sessions with patient info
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
          profiles!patient_id(full_name),
          branch_id,
          appointment:appointments!patient_scan_sessions_appointment_id_fkey(branch_id)
        `)
        .eq('doctor_id', user!.id);

      // Apply branch filter - only filter if a specific branch is selected
      // Branch filter is applied client-side below so sessions whose branch
      // comes from the linked appointment are also matched.

      query = query.order('session_date', { ascending: false });

      let { data: sessionsData, error: sessionsError } = await query;

      if (sessionsError) throw sessionsError;
      if (selectedBranchId && selectedBranchId !== 'all') {
        sessionsData = (sessionsData || []).filter((s: any) =>
          (s.branch_id || s.appointment?.branch_id) === selectedBranchId);
      }

      // Resolve branch names: session branch, else the linked appointment's branch
      const branchIdOf = (s: any) => s.branch_id || s.appointment?.branch_id || null;
      const branchIds = [...new Set((sessionsData || []).map(branchIdOf).filter(Boolean))] as string[];
      const branchNameMap = new Map<string, string>();
      if (branchIds.length) {
        const { data: br } = await supabase.from('clinic_branches').select('id, branch_name').in('id', branchIds);
        (br || []).forEach((b: any) => branchNameMap.set(b.id, b.branch_name));
      }

      // Get all analysis counts in parallel batches
      const sessionIds = sessionsData.map(s => s.id);
      const batchSize = 50; // Increase batch size since we're fetching actual records now
      const sessionList: Session[] = [];

      for (let i = 0; i < sessionIds.length; i += batchSize) {
        const batch = sessionIds.slice(i, i + batchSize);
        
        // Fetch actual analysis records (not just counts) to group by session
        const [facialData, hairData, skinData] = await Promise.all([
          supabase
            .from('comprehensive_facial_analysis')
            .select('session_id')
            .in('session_id', batch),
          supabase
            .from('comprehensive_hair_analysis')
            .select('session_id')
            .in('session_id', batch),
          supabase
            .from('targeted_skin_analysis')
            .select('session_id')
            .in('session_id', batch)
        ]);

        // Create a map of session_id to completed analysis count
        const analysisCountMap = new Map<string, number>();
        
        // Count analyses per session
        [
          ...(facialData.data || []),
          ...(hairData.data || []),
          ...(skinData.data || [])
        ].forEach(analysis => {
          if (analysis.session_id) {
            analysisCountMap.set(
              analysis.session_id,
              (analysisCountMap.get(analysis.session_id) || 0) + 1
            );
          }
        });

        // Process this batch
        for (const session of sessionsData.slice(i, i + batchSize)) {
          const requiredCount = Array.isArray(session.required_analyses) ? session.required_analyses.length : 0;
          const completedCount = analysisCountMap.get(session.id) || 0;
          
          // Derive analysis type from required_analyses (typically has one type)
          let analysisType = 'facial';
          if (Array.isArray(session.required_analyses) && session.required_analyses.length > 0) {
            analysisType = String(session.required_analyses[0]);
          }
          
          sessionList.push({
            id: session.id,
            patient_id: session.patient_id,
            patient_name: session.profiles?.full_name || 'Unknown Patient',
            branch_name: branchNameMap.get(branchIdOf(session)) || 'No branch',
            session_type: session.session_type || 'baseline',
            session_status: session.session_status,
            session_date: session.session_date,
            session_category: session.session_category || 'clinical',
            analysis_type: analysisType,
            required_analyses: Array.isArray(session.required_analyses) ? session.required_analyses.map(String) : [],
            completed_analyses_count: completedCount,
            created_at: session.created_at,
            progress_percentage: requiredCount > 0 ? Math.round((completedCount / requiredCount) * 100) : 0
          });
        }
      }

      setSessions(sessionList);
    } catch (error) {
      console.error('Error loading sessions (fallback):', error);
      toast({
        title: "Error",
        description: "Failed to load sessions",
        variant: "destructive"
      });
    }
  };

  // Memoized filtering and sorting
  const filteredAndSortedSessions = useMemo(() => {
    let filtered = sessions;

    // Apply filters
    if (searchTerm) {
      filtered = filtered.filter(session => 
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

    // Apply sorting
    filtered.sort((a, b) => {
      let aValue: any = a[sortField];
      let bValue: any = b[sortField];

      if (sortField === 'session_date') {
        aValue = new Date(aValue).getTime();
        bValue = new Date(bValue).getTime();
      }

      if (typeof aValue === 'string') {
        aValue = aValue.toLowerCase();
        bValue = (bValue as string).toLowerCase();
      }

      if (sortOrder === 'asc') {
        return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
      } else {
        return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
      }
    });

    return filtered;
  }, [sessions, searchTerm, selectedStatus, selectedType, sortField, sortOrder]);

  // Memoized pagination
  const paginatedSessions = useMemo(() => {
    const startIndex = (currentPage - 1) * sessionsPerPage;
    return filteredAndSortedSessions.slice(startIndex, startIndex + sessionsPerPage);
  }, [filteredAndSortedSessions, currentPage, sessionsPerPage]);

  const totalPages = Math.ceil(filteredAndSortedSessions.length / sessionsPerPage);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const getStatusBadge = (status: string) => {
    const config = {
      completed: { color: 'bg-scoring-good/10 text-scoring-good border-scoring-good/20', icon: CheckCircle },
      active: { color: 'bg-primary/10 text-primary border-primary/20', icon: Clock },
      pending: { color: 'bg-muted text-muted-foreground border-border', icon: AlertCircle }
    };
    
    const { color, icon: Icon } = config[status as keyof typeof config] || config.pending;
    return (
      <Badge className={`${color} flex items-center gap-1`}>
        <Icon className="w-3 h-3" />
        {status}
      </Badge>
    );
  };

  const getTypeBadge = (type: string) => {
    const isBaseline = type === 'baseline';
    return <Badge variant={isBaseline ? 'default' : 'secondary'}>{isBaseline ? 'Baseline' : 'Follow-up'}</Badge>;
  };

  const getCategoryBadge = (category: string) => {
    const isProcedure = category === 'procedure';
    return (
      <Badge variant={isProcedure ? 'outline' : 'secondary'} className={isProcedure ? 'border-primary text-primary' : ''}>
        {isProcedure ? 'Procedure' : 'Clinical'}
      </Badge>
    );
  };

  const getAnalysisTypeBadge = (type: string) => {
    const typeConfig: Record<string, { label: string; className: string }> = {
      facial: { label: 'Facial', className: 'bg-category-cosmetic-light text-category-cosmetic border-category-cosmetic' },
      hair: { label: 'Hair', className: 'bg-category-hair-light text-category-hair border-category-hair' },
      targeted_skin: { label: 'Targeted', className: 'bg-category-skin-light text-category-skin border-category-skin' }
    };
    
    const config = typeConfig[type] || { label: type, className: 'bg-muted text-muted-foreground' };
    return <Badge variant="outline" className={config.className}>{config.label}</Badge>;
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
    navigate(`/doctor/scan?${params.toString()}`);
  };

  const SessionCard = ({ session }: { session: Session }) => (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-muted-foreground" />
            <span className="font-medium">{session.patient_name}</span>
          </div>
          {getStatusBadge(session.session_status)}
        </div>
        
        <div className="space-y-2 mb-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Category:</span>
            {getCategoryBadge(session.session_category)}
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Analysis:</span>
            {getAnalysisTypeBadge(session.analysis_type)}
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Type:</span>
            {getTypeBadge(session.session_type)}
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Date:</span>
            <span>{format(new Date(session.session_date), 'MMM d, yyyy')}</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Progress:</span>
            <span>{session.completed_analyses_count}/{session.required_analyses.length}</span>
          </div>
        </div>
        
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => handleViewPatient(session)} className="flex-1">
            <Eye className="w-4 h-4 mr-1" />
            View
          </Button>
          {session.session_status === 'active' && (
            <Button size="sm" onClick={() => handleContinueSession(session)} className="flex-1">
              <Play className="w-4 h-4 mr-1" />
              Continue
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );

  if (loading) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-8 bg-muted rounded w-1/4"></div>
        <div className="h-96 bg-muted rounded"></div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-white px-4 py-5 sm:px-6 space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-950">Patient Sessions</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Review clinical analysis sessions, track progress, and start new assessments
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center rounded-lg border border-neutral-200 bg-[#FAF8F4] p-0.5">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setViewMode('table')}
              className={`h-8 px-2.5 rounded-md text-xs font-medium transition-all ${
                viewMode === 'table'
                  ? 'bg-neutral-950 text-white hover:bg-neutral-900 hover:text-white'
                  : 'text-neutral-600 hover:text-neutral-950'
              }`}
              aria-label="List view"
            >
              <List className="w-3.5 h-3.5 mr-1.5" />
              List
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setViewMode('grid')}
              className={`h-8 px-2.5 rounded-md text-xs font-medium transition-all ${
                viewMode === 'grid'
                  ? 'bg-neutral-950 text-white hover:bg-neutral-900 hover:text-white'
                  : 'text-neutral-600 hover:text-neutral-950'
              }`}
              aria-label="Grid view"
            >
              <Grid3X3 className="w-3.5 h-3.5 mr-1.5" />
              Grid
            </Button>
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => refetchSessions()}
            className="h-9 px-3 rounded-lg border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 transition-all duration-150 text-xs font-medium"
            aria-label="Refresh sessions"
          >
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
            Refresh
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={() => navigate('/doctor/new-session')}
            className="h-9 px-4 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 hover:shadow-sm transition-all duration-150 text-xs sm:text-sm font-medium"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            New Session
          </Button>
        </div>
      </div>

      {/* Main Content Panel */}
      <div className="min-h-0">
        {paginatedSessions.length === 0 && !loading ? (
          <Card className="rounded-xl border border-neutral-200 bg-[#FAF8F4]/60 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <CardContent className="px-6 py-12 text-center">
              <div className="max-w-md mx-auto space-y-3">
                <div className="h-11 w-11 rounded-xl bg-white border border-neutral-200 shadow-xs mx-auto flex items-center justify-center">
                  <AlertCircle className="w-5 h-5 text-neutral-700" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-neutral-950">No sessions found</h3>
                  <p className="text-xs sm:text-sm text-neutral-500 leading-relaxed">
                    {searchTerm || selectedStatus !== 'all' || selectedType !== 'all'
                      ? `Try adjusting your filters to see more sessions. Total available: ${sessions.length}`
                      : sessions.length > 0
                        ? `You have ${sessions.length} sessions, but none match the current view.`
                        : 'Start by creating your first patient session.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {(searchTerm || selectedStatus !== 'all' || selectedType !== 'all') && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSearchTerm('');
                        setSelectedStatus('all');
                        setSelectedType('all');
                        setSearchParams({});
                      }}
                      className="h-9 px-3.5 rounded-lg border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-100"
                    >
                      Clear Filters
                    </Button>
                  )}
                  <Button
                    size="sm"
                    onClick={() => navigate('/doctor/new-session')}
                    className="h-9 px-4 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 hover:shadow-sm transition-all duration-150"
                  >
                    <Plus className="w-4 h-4 mr-1.5" />
                    New Session
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : viewMode === 'table' ? (
          <Card className="rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
            <CardContent className="p-0">
              <div className="overflow-auto">
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-background">
                    <TableRow>
                      <TableHead className="cursor-pointer" onClick={() => handleSort('patient_name')}>
                        <div className="flex items-center gap-1">
                          Patient
                          {sortField === 'patient_name' && (
                            sortOrder === 'asc' ? <SortAsc className="w-4 h-4" /> : <SortDesc className="w-4 h-4" />
                          )}
                        </div>
                      </TableHead>
                      <TableHead className="cursor-pointer" onClick={() => handleSort('branch_name')}>
                        <div className="flex items-center gap-1">
                          Branch
                          {sortField === 'branch_name' && (
                            sortOrder === 'asc' ? <SortAsc className="w-4 h-4" /> : <SortDesc className="w-4 h-4" />
                          )}
                        </div>
                      </TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Analysis Type</TableHead>
                      <TableHead className="cursor-pointer" onClick={() => handleSort('session_type')}>
                        <div className="flex items-center gap-1">
                          Type
                          {sortField === 'session_type' && (
                            sortOrder === 'asc' ? <SortAsc className="w-4 h-4" /> : <SortDesc className="w-4 h-4" />
                          )}
                        </div>
                      </TableHead>
                      <TableHead className="cursor-pointer" onClick={() => handleSort('session_status')}>
                        <div className="flex items-center gap-1">
                          Status
                          {sortField === 'session_status' && (
                            sortOrder === 'asc' ? <SortAsc className="w-4 h-4" /> : <SortDesc className="w-4 h-4" />
                          )}
                        </div>
                      </TableHead>
                      <TableHead className="cursor-pointer" onClick={() => handleSort('session_date')}>
                        <div className="flex items-center gap-1">
                          Date
                          {sortField === 'session_date' && (
                            sortOrder === 'asc' ? <SortAsc className="w-4 h-4" /> : <SortDesc className="w-4 h-4" />
                          )}
                        </div>
                      </TableHead>
                      <TableHead>Progress</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedSessions.map((session) => (
                      <TableRow key={session.id} className="hover:bg-muted/50">
                        <TableCell className="font-medium">
                          <div className="flex items-center space-x-2">
                            <User className="w-4 h-4 text-muted-foreground" />
                            <span>{session.patient_name}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground">{session.branch_name}</span>
                        </TableCell>
                        <TableCell>{getCategoryBadge(session.session_category)}</TableCell>
                        <TableCell>{getAnalysisTypeBadge(session.analysis_type)}</TableCell>
                        <TableCell>{getTypeBadge(session.session_type)}</TableCell>
                        <TableCell>{getStatusBadge(session.session_status)}</TableCell>
                        <TableCell>
                          <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                            <Calendar className="w-4 h-4" />
                            <span>{format(new Date(session.session_date), 'MMM d, yyyy')}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className="text-sm">
                              {session.completed_analyses_count}/{session.required_analyses.length}
                            </div>
                            <div className="w-16 h-2 bg-muted rounded-full overflow-hidden">
                              <div 
                                className="h-full bg-primary transition-all"
                                style={{ width: `${session.progress_percentage}%` }}
                              />
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end space-x-2">
                            <Button variant="outline" size="sm" onClick={() => handleViewPatient(session)}>
                              <Eye className="w-4 h-4 mr-1" />
                              View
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
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4 h-full overflow-auto">
            {paginatedSessions.map((session) => (
              <SessionCard key={session.id} session={session} />
            ))}
          </div>
        )}
      </div>

      {/* Pagination */}
      {filteredAndSortedSessions.length > sessionsPerPage && (
        <div className="flex items-center justify-between">
          <div className="text-sm text-muted-foreground">
            Showing {(currentPage - 1) * sessionsPerPage + 1} to {Math.min(currentPage * sessionsPerPage, filteredAndSortedSessions.length)} of {filteredAndSortedSessions.length} sessions
          </div>
          
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(currentPage - 1)}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </Button>
            
            <div className="flex items-center space-x-1">
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                const page = currentPage <= 3 ? i + 1 : currentPage - 2 + i;
                if (page > totalPages) return null;
                return (
                  <Button
                    key={page}
                    variant={currentPage === page ? "default" : "outline"}
                    size="sm"
                    onClick={() => setCurrentPage(page)}
                    className="w-8 h-8 p-0"
                  >
                    {page}
                  </Button>
                );
              })}
            </div>
            
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(currentPage + 1)}
              disabled={currentPage === totalPages}
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}