import { useClinic } from '@/hooks/useClinic';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useToast } from '@/hooks/use-toast';
import { 
  FileText,
  User,
  Eye,
  Search,
  Activity,
  Brain,
  Heart,
  Zap,
  Clock
} from 'lucide-react';
import { PrescriptionButton } from '@/components/doctor/PrescriptionButton';
import { formatDistanceToNow } from 'date-fns';
import { useDoctorHeaderActions } from '@/doctor/components/layout/DoctorLayout';
import { ReportsHeaderActions } from '@/doctor/components/ReportsHeaderActions';
import { DateRange } from 'react-day-picker';
import { deriveReportList } from '@/lib/reportListFilters';
import { DUMMY_DOCTOR_REPORTS } from '@/doctor/data/dummyDoctorReports';
import { useReportsViewMode } from '@/doctor/hooks/useReportsViewMode';
import { ModernDoctorReportsView } from '@/doctor/components/ModernDoctorReportsView';

interface ReportData {
  id: string;
  patient_id: string;
  patient_name: string;
  patient_email: string;
  report_type: 'facial' | 'hair' | 'skin';
  created_at: string;
  session_id?: string;
  session_type?: string;
  analysis_summary: string;
  confidence_score?: number;
  overall_health_score?: number;
  treatment_plan_id?: string;
}

export default function DoctorReports() {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const activeScope = React.useRef(clinicId);
  activeScope.current = clinicId;
  const { user, isDoctor, loading } = useDoctorAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { setActions, clearActions } = useDoctorHeaderActions();
  const { isModern, setViewMode } = useReportsViewMode();
  
  const [reports, setReports] = useState<ReportData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedReportType, setSelectedReportType] = useState<string>('all');
  const [dateRange, setDateRange] = useState<DateRange | undefined>(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const thirtyDaysAgo = new Date(today);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    return {
      from: thirtyDaysAgo,
      to: today
    };
  });

  useEffect(() => {
    if (loading) return;
    
    if (!isDoctor || !user) {
      navigate('/doctor/login', { replace: true });
      return;
    }

    loadAllReports();
  }, [loading, isDoctor, user, navigate, clinicId]);

  const { visible: filteredReports, counts: reportCounts } = React.useMemo(
    () => deriveReportList(reports, searchTerm, selectedReportType, dateRange),
    [reports, searchTerm, selectedReportType, dateRange],
  );

  // Inject header actions into main header
  React.useEffect(() => {
    setActions(
      <ReportsHeaderActions
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        dateRange={dateRange}
        onDateChange={setDateRange}
      />
    );
    return () => clearActions();
  }, [searchTerm, dateRange, setActions, clearActions]);

  const loadAllReports = async () => {
    setReports([]);
    if (!user || !clinicId) { setIsLoading(false); return; }
    const scope = clinicId;
    setIsLoading(true);
    try {
      const allReports: ReportData[] = [];

      // Get doctor's patients first
      const { data: relationships, error: relationshipsError } = await supabase
        .from('clinic_patient_relationships')
        .select(`
          patient_id,
          profiles:patient_id(
            id,
            full_name,
            email
          )
        `)
        .eq('clinic_id', clinicId).is('deleted_at', null)
        .eq('relationship_status', 'active');

      if (relationshipsError) {
        console.error('Error fetching relationships:', relationshipsError);
        throw relationshipsError;
      }

      if (!relationships || relationships.length === 0) {
        if (activeScope.current === scope) setReports(DUMMY_DOCTOR_REPORTS);
        setIsLoading(false);
        return;
      }

      const patientIds = relationships.map(r => r.patient_id);
      const patientMap = new Map(
        relationships.map(r => [
          r.patient_id, 
          { 
            name: (r.profiles as any)?.full_name || 'Unknown Patient', 
            email: (r.profiles as any)?.email || 'Unknown Email' 
          }
        ])
      );

      const { data: ownedSessions, error: sessionsError } = await supabase.from('patient_scan_sessions')
        .select('id').eq('clinic_id', clinicId).in('patient_id', patientIds);
      if (sessionsError) throw sessionsError;
      const ownedSessionIds = (ownedSessions || []).map(s => s.id);
      if (!ownedSessionIds.length) {
        if (activeScope.current === scope) setReports(DUMMY_DOCTOR_REPORTS);
        return;
      }
      // Load facial analyses
      const { data: facialAnalyses } = await supabase
        .from('comprehensive_facial_analysis')
        .select(`
          id,
          patient_id,
          created_at,
          session_id,
          overall_analysis
        `)
        .in('patient_id', patientIds).in('session_id', ownedSessionIds)
        .order('created_at', { ascending: false });

      // Get session info for facial analyses
      if (facialAnalyses && facialAnalyses.length > 0) {
        const sessionIds = facialAnalyses.map(a => a.session_id).filter(Boolean);
        const { data: sessions } = await supabase
          .from('patient_scan_sessions')
          .select('id, session_type')
          .in('id', sessionIds).eq('clinic_id', clinicId);

        const sessionMap = new Map(sessions?.map(s => [s.id, s.session_type]) || []);

        facialAnalyses.forEach(analysis => {
          const patient = patientMap.get(analysis.patient_id);
          if (patient) {
            allReports.push({
              id: analysis.id,
              patient_id: analysis.patient_id,
              patient_name: patient.name,
              patient_email: patient.email,
              report_type: 'facial',
              created_at: analysis.created_at,
              session_id: analysis.session_id || undefined,
              session_type: sessionMap.get(analysis.session_id || '') || 'unknown',
              analysis_summary: 'Comprehensive Facial Analysis',
              overall_health_score: undefined
            });
          }
        });
      }

      // Load hair analyses
      const { data: hairAnalyses } = await supabase
        .from('comprehensive_hair_analysis')
        .select(`
          id,
          patient_id,
          created_at,
          session_id,
          overall_health_score
        `)
        .in('patient_id', patientIds).in('session_id', ownedSessionIds)
        .order('created_at', { ascending: false });

      // Get session info for hair analyses
      if (hairAnalyses && hairAnalyses.length > 0) {
        const sessionIds = hairAnalyses.map(a => a.session_id).filter(Boolean);
        const { data: sessions } = await supabase
          .from('patient_scan_sessions')
          .select('id, session_type')
          .in('id', sessionIds).eq('clinic_id', clinicId);

        const sessionMap = new Map(sessions?.map(s => [s.id, s.session_type]) || []);

        hairAnalyses.forEach(analysis => {
          const patient = patientMap.get(analysis.patient_id);
          if (patient) {
            allReports.push({
              id: analysis.id,
              patient_id: analysis.patient_id,
              patient_name: patient.name,
              patient_email: patient.email,
              report_type: 'hair',
              created_at: analysis.created_at,
              session_id: analysis.session_id || undefined,
              session_type: sessionMap.get(analysis.session_id || '') || 'unknown',
              analysis_summary: 'Comprehensive Hair Analysis',
              overall_health_score: analysis.overall_health_score
            });
          }
        });
      }

      // Load skin analyses
      const { data: skinAnalyses } = await supabase
        .from('targeted_skin_analysis')
        .select(`
          id,
          patient_id,
          created_at,
          session_id,
          diagnosis_name,
          confidence_score,
          region
        `)
        .in('patient_id', patientIds).in('session_id', ownedSessionIds)
        .order('created_at', { ascending: false });

      // Get session info for skin analyses
      if (skinAnalyses && skinAnalyses.length > 0) {
        const sessionIds = skinAnalyses.map(a => a.session_id).filter(Boolean);
        const { data: sessions } = await supabase
          .from('patient_scan_sessions')
          .select('id, session_type')
          .in('id', sessionIds).eq('clinic_id', clinicId);

        const sessionMap = new Map(sessions?.map(s => [s.id, s.session_type]) || []);

        skinAnalyses.forEach(analysis => {
          const patient = patientMap.get(analysis.patient_id);
          if (patient) {
            allReports.push({
              id: analysis.id,
              patient_id: analysis.patient_id,
              patient_name: patient.name,
              patient_email: patient.email,
              report_type: 'skin',
              created_at: analysis.created_at,
              session_id: analysis.session_id || undefined,
              session_type: sessionMap.get(analysis.session_id || '') || 'unknown',
              analysis_summary: `${analysis.region} Analysis - ${analysis.diagnosis_name || 'Skin Analysis'}`,
              confidence_score: analysis.confidence_score
            });
          }
        });
      }

      // Get treatment plans for all session IDs
      const allSessionIds = allReports.map(r => r.session_id).filter(Boolean);
      const treatmentPlanMap = new Map();
      
      if (allSessionIds.length > 0) {
        const { data: treatmentPlans } = await supabase
          .from('treatment_suggestions')
          .select('id, session_id')
          .in('session_id', allSessionIds).eq('clinic_id', clinicId)
          .eq('approval_status', 'approved');

        treatmentPlans?.forEach(plan => {
          treatmentPlanMap.set(plan.session_id, plan.id);
        });
      }

      // Add treatment plan IDs to reports
      allReports.forEach(report => {
        if (report.session_id) {
          report.treatment_plan_id = treatmentPlanMap.get(report.session_id);
        }
      });

      // Sort all reports by date (newest first)
      allReports.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      
      if (activeScope.current === scope) {
        setReports(allReports.length > 0 ? allReports : DUMMY_DOCTOR_REPORTS);
      }
    } catch (error) {
      console.error('Error loading reports:', error);
      toast({
        title: "Error Loading Reports",
        description: "Failed to load patient reports. Please try again.",
        variant: "destructive",
      });
    } finally {
      if (activeScope.current === scope) setIsLoading(false);
    }
  };

  const getReportIcon = (type: string) => {
    switch (type) {
      case 'facial': return Brain;
      case 'hair': return Heart;
      case 'skin': return Zap;
      default: return FileText;
    }
  };

  const getReportColor = (type: string) => {
    switch (type) {
      case 'facial': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'hair': return 'bg-green-100 text-green-800 border-green-200';
      case 'skin': return 'bg-purple-100 text-purple-800 border-purple-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const handleViewReport = (report: ReportData) => {
    navigate(`/doctor/report/${report.report_type}/${report.id}?patientId=${report.patient_id}&from=reports`);
  };

  const handleViewPatient = (patientId: string) => {
    navigate(`/doctor/patient/${patientId}`);
  };

  if (loading || isLoading) {
    return (
      <div className="h-full flex flex-col space-y-4 overflow-hidden animate-pulse">
        <Card className="flex-shrink-0">
          <CardContent className="p-3">
            <div className="h-9 bg-gray-200 rounded"></div>
          </CardContent>
        </Card>
        <div className="flex-1 min-h-0">
          <div className="grid grid-cols-4 gap-2 mb-3">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-8 bg-gray-200 rounded"></div>
            ))}
          </div>
          <div className="space-y-2">
            {[1, 2, 3, 4, 5].map(i => (
              <Card key={i}>
                <CardContent className="p-3">
                  <div className="h-4 bg-gray-200 rounded mb-2"></div>
                  <div className="h-3 bg-gray-100 rounded w-3/4"></div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (isModern) {
    return (
      <ModernDoctorReportsView
        filteredReports={filteredReports}
        reportCounts={reportCounts}
        selectedReportType={selectedReportType}
        onSelectReportType={setSelectedReportType}
        searchTerm={searchTerm}
        onViewReport={handleViewReport}
        onViewPatient={handleViewPatient}
        onManagePatients={() => navigate('/doctor/patients')}
        onSwitchToClassic={() => setViewMode('classic')}
        userId={user?.id}
        onReload={loadAllReports}
      />
    );
  }

  return (
    <div className="h-full flex flex-col space-y-4 overflow-hidden">
      <div className="flex justify-end flex-shrink-0">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setViewMode('modern')}
          className="h-7 px-2.5 text-xs"
        >
          Switch to Optimized View
        </Button>
      </div>

      {/* Report Type Tabs */}
      <div className="flex-1 min-h-0">
        <Tabs value={selectedReportType} onValueChange={setSelectedReportType} className="w-full animate-fade-in h-full flex flex-col">
          <TabsList className="grid w-full grid-cols-4 mb-3 flex-shrink-0">
            <TabsTrigger value="all" className="flex items-center gap-2 data-[state=active]:bg-blue-500 data-[state=active]:text-white text-xs">
              <FileText className="w-3 h-3" />
              All ({reportCounts.all})
            </TabsTrigger>
            <TabsTrigger value="facial" className="flex items-center gap-2 data-[state=active]:bg-blue-500 data-[state=active]:text-white text-xs">
              <Brain className="w-3 h-3" />
              Facial ({reportCounts.facial})
            </TabsTrigger>
            <TabsTrigger value="hair" className="flex items-center gap-2 data-[state=active]:bg-green-500 data-[state=active]:text-white text-xs">
              <Heart className="w-3 h-3" />
              Hair ({reportCounts.hair})
            </TabsTrigger>
            <TabsTrigger value="skin" className="flex items-center gap-2 data-[state=active]:bg-purple-500 data-[state=active]:text-white text-xs">
              <Zap className="w-3 h-3" />
              Skin ({reportCounts.skin})
            </TabsTrigger>
          </TabsList>

          <TabsContent value={selectedReportType} className="mt-0 flex-1 overflow-auto">
            {filteredReports.length > 0 ? (
              <div className="grid gap-2">
                {filteredReports.map((report, index) => {
                  const ReportIcon = getReportIcon(report.report_type);
                  
                  return (
                    <Card 
                      key={`${report.report_type}-${report.id}`} 
                      className="hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 animate-fade-in border-l-2 border-l-blue-500"
                      style={{ animationDelay: `${index * 25}ms` }}
                    >
                      <CardContent className="p-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2 flex-1 min-w-0">
                            <div className="w-8 h-8 bg-gradient-to-br from-blue-100 to-blue-200 rounded-lg flex items-center justify-center flex-shrink-0">
                              <ReportIcon className="w-4 h-4 text-blue-600" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <h3 className="text-sm font-semibold truncate">{report.analysis_summary}</h3>
                              <div className="flex items-center gap-1 mt-0.5 text-xs text-gray-600">
                                <User className="w-3 h-3 flex-shrink-0" />
                                <span className="font-medium truncate">{report.patient_name}</span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                            <Badge className={`${getReportColor(report.report_type)} text-xs px-1.5 py-0.5`}>
                              {report.report_type.charAt(0).toUpperCase() + report.report_type.slice(1)}
                            </Badge>
                            <div className="flex items-center gap-1 text-xs text-gray-500">
                              <Clock className="w-3 h-3" />
                              <span className="hidden sm:inline">{formatDistanceToNow(new Date(report.created_at), { addSuffix: true })}</span>
                            </div>
                             <div className="flex gap-1">
                               {/* Show prescription button if there's an approved treatment plan */}
                               {report.treatment_plan_id && user && (
                                 <PrescriptionButton
                                   treatmentPlanId={report.treatment_plan_id}
                                   doctorId={user.id}
                                   patientId={report.patient_id}
                                   sessionId={report.session_id}
                                   size="sm"
                                   showStatus={false}
                                   className="h-6 px-2 text-xs"
                                   onPrescriptionGenerated={loadAllReports}
                                 />
                               )}
                               <Button
                                 size="sm"
                                 variant="outline"
                                 onClick={() => handleViewPatient(report.patient_id)}
                                 className="h-6 px-2 text-xs"
                               >
                                 <User className="w-3 h-3" />
                               </Button>
                               <Button
                                 size="sm"
                                 onClick={() => handleViewReport(report)}
                                 className="bg-blue-600 hover:bg-blue-700 h-6 px-2 text-xs"
                               >
                                 <Eye className="w-3 h-3" />
                               </Button>
                             </div>
                          </div>
                        </div>
                        {(report.confidence_score || report.overall_health_score) && (
                          <div className="flex items-center gap-3 mt-2 text-xs text-gray-600">
                            {report.confidence_score && (
                              <div className="flex items-center gap-1">
                                <Activity className="w-3 h-3 text-green-600" />
                                <span>{report.confidence_score}%</span>
                              </div>
                            )}
                            {report.overall_health_score && (
                              <div className="flex items-center gap-1">
                                <Heart className="w-3 h-3 text-red-600" />
                                <span>{report.overall_health_score}</span>
                              </div>
                            )}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            ) : (
              <Card className="animate-fade-in">
                <CardContent className="py-12 text-center">
                  <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
                    <FileText className="w-6 h-6 text-gray-400" />
                  </div>
                  <h3 className="text-base font-semibold text-gray-900 mb-2">
                    {searchTerm ? 'No Reports Found' : 'No Reports Available'}
                  </h3>
                  <p className="text-gray-600 max-w-md mx-auto text-sm">
                    {searchTerm 
                      ? 'Try adjusting your search criteria or check if the patient name is spelled correctly.' 
                      : 'Reports will appear here once patients complete their analyses. Start by creating patient sessions.'
                    }
                  </p>
                  {!searchTerm && (
                    <Button 
                      onClick={() => navigate('/doctor/patients')} 
                      className="mt-3 hover-scale text-sm"
                    >
                      Manage Patients
                    </Button>
                  )}
                </CardContent>
                </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}