import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, CheckCircle, User, Calendar, Search, FileText, Eye, Filter, SortAsc } from 'lucide-react';

interface CompletedSession {
  id: string;
  patient_id: string;
  session_type: string;
  session_status: string;
  session_date: string;
  session_notes?: string;
  patient_name?: string;
  created_at: string;
  updated_at: string;
}

export default function DoctorWorkflowCompleted() {
  const { user } = useDoctorAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [completedSessions, setCompletedSessions] = useState<CompletedSession[]>([]);
  const [filteredSessions, setFilteredSessions] = useState<CompletedSession[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState('all');
  const [sortBy, setSortBy] = useState('date-desc');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.id) {
      loadCompletedSessions();
    }
  }, [user?.id]);

  useEffect(() => {
    filterAndSortSessions();
  }, [completedSessions, searchTerm, dateFilter, sortBy]);

  const filterAndSortSessions = () => {
    let filtered = completedSessions;

    // Filter by search term
    if (searchTerm) {
      filtered = filtered.filter(session =>
        session.patient_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        session.session_type.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Filter by date
    if (dateFilter !== 'all') {
      const now = new Date();
      const filterDate = new Date();
      
      switch (dateFilter) {
        case 'today':
          filterDate.setHours(0, 0, 0, 0);
          filtered = filtered.filter(session => new Date(session.updated_at) >= filterDate);
          break;
        case 'week':
          filterDate.setDate(now.getDate() - 7);
          filtered = filtered.filter(session => new Date(session.updated_at) >= filterDate);
          break;
        case 'month':
          filterDate.setMonth(now.getMonth() - 1);
          filtered = filtered.filter(session => new Date(session.updated_at) >= filterDate);
          break;
      }
    }

    // Sort sessions
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'date-asc':
          return new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime();
        case 'date-desc':
          return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
        case 'name-asc':
          return (a.patient_name || '').localeCompare(b.patient_name || '');
        case 'name-desc':
          return (b.patient_name || '').localeCompare(a.patient_name || '');
        default:
          return 0;
      }
    });

    setFilteredSessions(filtered);
  };

  const loadCompletedSessions = async () => {
    if (!user) return;

    try {
      const { data: completedSessionsData, error } = await supabase
        .from('patient_scan_sessions')
        .select(`
          *,
          patient:profiles!patient_scan_sessions_patient_id_fkey(
            id,
            full_name
          )
        `)
        .eq('doctor_id', user.id)
        .eq('session_status', 'completed')
        .order('updated_at', { ascending: false });

      if (error) throw error;

      // Process the data to add patient names
      const processedSessions = (completedSessionsData || []).map(session => ({
        ...session,
        patient_name: session.patient?.full_name || 'Unknown Patient'
      }));

      setCompletedSessions(processedSessions);
    } catch (error) {
      console.error('Error loading completed sessions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleViewReport = (session: CompletedSession) => {
    // For now, navigate to the existing session report
    // TODO: Determine if this is a comprehensive analysis and route accordingly
    navigate(`/doctor/session-report?sessionId=${session.id}`);
  };

  const handleViewComprehensiveReport = async (session: CompletedSession, reportType: 'hair' | 'facial') => {
    try {
      // Look for comprehensive analysis for this session
      const tableName = reportType === 'hair' ? 'comprehensive_hair_analysis' : 'comprehensive_facial_analysis';
      
      const { data, error } = await supabase
        .from(tableName)
        .select('id')
        .eq('session_id', session.id)
        .eq('is_active', true)
        .single();

      if (error || !data) {
        toast({
          title: "Report Not Found",
          description: `No comprehensive ${reportType} analysis found for this session`,
          variant: "destructive",
        });
        return;
      }

      navigate(`/doctor/report/${reportType}/${data.id}?sessionId=${session.id}`);
    } catch (error) {
      console.error('Error finding comprehensive report:', error);
      toast({
        title: "Error",
        description: "Failed to load comprehensive report",
        variant: "destructive",
      });
    }
  };

  const handleViewTargetedSkinReport = async (session: CompletedSession) => {
    try {
      // Look for targeted skin analysis for this session
      const { data, error } = await supabase
        .from('targeted_skin_analysis')
        .select('id')
        .eq('session_id', session.id)
        .order('created_at', { ascending: false })
        .limit(1);

      if (error || !data || data.length === 0) {
        toast({
          title: "Report Not Found",
          description: "No targeted skin analysis found for this session",
          variant: "destructive",
        });
        return;
      }
      navigate(`/doctor/report/skin/${data[0].id}?patientId=${session.patient_id}`);
    } catch (error) {
      console.error('Error finding targeted skin report:', error);
      toast({
        title: "Error",
        description: "Failed to load targeted skin report",
        variant: "destructive",
      });
    }
  };

  const handleViewPatient = (session: CompletedSession) => {
    navigate(`/doctor/patient/${session.patient_id}`);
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
            <Button variant="outline" size="sm" onClick={() => navigate('/doctor/workflow')}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Button>
            <div className="flex-1">
              <h1 className="text-3xl font-bold text-gray-900 flex items-center">
                <CheckCircle className="w-8 h-8 mr-3 text-green-500" />
                Completed Sessions
              </h1>
              <p className="text-gray-600 mt-1">
                View completed patient sessions and their reports
              </p>
            </div>
            <Badge variant="secondary" className="text-lg px-3 py-1">
              {completedSessions.length} Total
            </Badge>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Search and Filter Controls */}
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input
              placeholder="Search by patient name or session type..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="flex gap-3">
            <Select value={dateFilter} onValueChange={setDateFilter}>
              <SelectTrigger className="w-32">
                <Filter className="w-4 h-4 mr-2" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Time</SelectItem>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="week">Last Week</SelectItem>
                <SelectItem value="month">Last Month</SelectItem>
              </SelectContent>
            </Select>
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="w-36">
                <SortAsc className="w-4 h-4 mr-2" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="date-desc">Latest First</SelectItem>
                <SelectItem value="date-asc">Oldest First</SelectItem>
                <SelectItem value="name-asc">Name A-Z</SelectItem>
                <SelectItem value="name-desc">Name Z-A</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Sessions Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredSessions.map((session) => (
            <Card key={session.id} className="group hover:shadow-lg transition-all duration-200 hover:-translate-y-1">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center space-x-3 flex-1">
                    <div className="w-12 h-12 bg-green-50 border-2 border-green-200 rounded-full flex items-center justify-center">
                      <CheckCircle className="w-6 h-6 text-green-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-lg font-semibold truncate group-hover:text-primary transition-colors">
                        {session.patient_name}
                      </CardTitle>
                      <CardDescription className="text-sm text-muted-foreground truncate">
                        {session.session_type.charAt(0).toUpperCase() + session.session_type.slice(1)}
                      </CardDescription>
                      <div className="flex items-center mt-1 text-xs text-muted-foreground">
                        <Calendar className="w-3 h-3 mr-1" />
                        Completed {new Date(session.updated_at).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric'
                        })}
                      </div>
                    </div>
                  </div>
                  <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 text-xs font-medium">
                    Completed
                  </Badge>
                </div>
              </CardHeader>
              
              <CardContent className="space-y-4">
                {session.session_notes && (
                  <div className="bg-muted/50 p-3 rounded-lg border-l-4 border-green-200">
                    <div className="flex items-start space-x-2">
                      <FileText className="w-4 h-4 mt-0.5 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        <span className="font-medium">Notes:</span> {session.session_notes}
                      </p>
                    </div>
                  </div>
                )}
                
                <div className="space-y-3">
                  <Button 
                    onClick={() => handleViewReport(session)}
                    className="w-full"
                    size="sm"
                  >
                    <FileText className="w-4 h-4 mr-2" />
                    Session Report
                  </Button>
                  
                  {/* Analysis Report Buttons */}
                  <div className="grid grid-cols-2 gap-2">
                    <Button 
                      variant="outline"
                      onClick={() => handleViewComprehensiveReport(session, 'hair')}
                      size="sm"
                      className="text-xs bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100"
                    >
                      Hair Analysis
                    </Button>
                    <Button 
                      variant="outline"
                      onClick={() => handleViewComprehensiveReport(session, 'facial')}
                      size="sm"
                      className="text-xs bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100"
                    >
                      Facial Analysis
                    </Button>
                  </div>
                  
                  <Button 
                    variant="outline"
                    onClick={() => handleViewTargetedSkinReport(session)}
                    size="sm"
                    className="w-full text-xs bg-green-50 text-green-700 border-green-200 hover:bg-green-100"
                  >
                    Targeted Skin Analysis
                  </Button>
                  
                  <Button 
                    variant="outline"
                    onClick={() => handleViewPatient(session)}
                    size="sm"
                    className="w-full"
                  >
                    <Eye className="w-4 h-4 mr-2" />
                    Patient Details
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {filteredSessions.length === 0 && completedSessions.length > 0 && (
          <Card>
            <CardContent className="py-12 text-center">
              <Search className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">
                No sessions match your search
              </h3>
              <p className="text-muted-foreground mb-4">
                Try adjusting your search terms or filters
              </p>
              <Button variant="outline" onClick={() => {
                setSearchTerm('');
                setDateFilter('all');
              }}>
                Clear Filters
              </Button>
            </CardContent>
          </Card>
        )}

        {completedSessions.length === 0 && (
          <Card>
            <CardContent className="py-12 text-center">
              <CheckCircle className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">
                No Completed Sessions Yet
              </h3>
              <p className="text-muted-foreground mb-6">
                Completed sessions will appear here once you finish patient sessions
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button onClick={() => navigate('/doctor/workflow/patients')}>
                  Create New Session
                </Button>
                <Button variant="outline" onClick={() => navigate('/doctor/workflow/sessions')}>
                  View Active Sessions
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
