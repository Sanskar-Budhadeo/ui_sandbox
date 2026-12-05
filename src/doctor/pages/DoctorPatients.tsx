import { useClinic } from '@/hooks/useClinic';
import { filterArchivedPatients } from '@/lib/reportListFilters';
import { format } from 'date-fns';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useBranchContext } from '@/contexts/BranchContext';
import { scopeDoctorPatientRelationships } from '@/lib/doctorPatientBranchScope';
import { clinicPatientDisplayId } from '@/lib/clinicPatientDisplayId';
import { formatPhoneDisplay, normalizePhone } from '@/lib/phone';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { CallPatientButton } from '@/doctor/components/calling/CallPatientButton';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { useDoctorAuth } from '../hooks/useDoctorAuth';
import { supabase } from '@/integrations/supabase/client';
import { AddPatientDialog } from '@/components/doctor/AddPatientDialog';
import { EditPatientDialog } from '@/components/doctor/EditPatientDialog';
import { 
  Users, 
  Search, 
  Calendar, 
  User, 
  Activity, 
  Clock, 
  AlertCircle, 
  CheckCircle, 
  Filter,
  UserPlus,
  Eye,
  Play,
  MoreHorizontal,
  Stethoscope,
  TrendingUp,
  FileText,
  Edit,
  Star,
  Crown,
  Package,
  ArchiveRestore,
  Trash2
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useDoctorHeaderActions } from '@/doctor/components/layout/DoctorLayout';
import { PatientsHeaderActions } from '@/doctor/components/PatientsHeaderActions';
import { DataPagination } from '@/components/ui/data-pagination';
import { DateRange } from 'react-day-picker';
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

interface Patient {
  id: string;
  clinic_patient_id?: string | null;
  patient_code?: string | null;
  patient: {
    id: string;
    full_name: string;
    email: string;
    phone?: string;
    birth_date?: string;
    gender?: string;
    medical_conditions?: string[];
    allergies?: string[];
  };
  consent_given: boolean;
  created_at: string;
  hasActiveBaseline?: boolean;
  lastSessionDate?: string;
  lastSessionType?: string;
  sessionsCount?: number;
  // VIP/Membership info
  loyaltyTier?: 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond';
  hasActiveMembership?: boolean;
  activePackage?: { current: number; total: number; name?: string };
}

export default function DoctorPatients() {
  const { user, isDoctor, loading, doctorProfile } = useDoctorAuth();
  const { selectedBranchId } = useBranchContext();
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const currentClinicRef = useRef(clinicId);
  currentClinicRef.current = clinicId;
  const patientLoadVersion = useRef(0);
  const navigate = useNavigate();
  const { setActions, clearActions } = useDoctorHeaderActions();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [archivedPatients, setArchivedPatients] = useState<Array<{
    id: string;
    patient_id: string;
    full_name: string;
    phone?: string;
    deleted_at: string;
  }>>([]);
  const [archivedLoading, setArchivedLoading] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [dateRange, setDateRange] = useState<DateRange | undefined>();
  const [isLoading, setIsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [archivedPage, setArchivedPage] = useState(1);
  const [archivedPageSize, setArchivedPageSize] = useState(24);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [archivingPatientId, setArchivingPatientId] = useState<string | null>(null);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  useEffect(() => {
    if (loading) return;
    if (!isDoctor || !user) {
      navigate('/doctor/login', { replace: true });
      return;
    }
  }, [loading, isDoctor, user, navigate, selectedBranchId, clinicId]);

  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [listTotal, setListTotal] = useState(0);
  const [allCount, setAllCount] = useState(0);
  const [activeCount, setActiveCount] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm), 300);
    return () => clearTimeout(t);
  }, [searchTerm]);
  useEffect(() => { setCurrentPage(1); setArchivedPage(1); }, [debouncedSearch, statusFilter, dateRange, activeTab, selectedBranchId]);

  const handlePatientAdded = React.useCallback(() => {
    loadPatients();
  }, [user, selectedBranchId, clinicId]);

  // Inject header actions into main header
  React.useEffect(() => {
    if (!user) return;
    
    setActions(
      <PatientsHeaderActions
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        dateRange={dateRange}
        setDateRange={setDateRange}
        doctorId={user.id}
        onPatientAdded={handlePatientAdded}
      />
    );
    return () => clearActions();
  }, [searchTerm, statusFilter, dateRange, user, setActions, clearActions, handlePatientAdded]);

  const loadPatients = () => setReloadKey((k) => k + 1);

  // One server call per page: merge, filters, tab counts and badges are computed in the database.
  useEffect(() => {
    const loadVersion = ++patientLoadVersion.current;
    setPatients([]); setListTotal(0); setAllCount(0); setActiveCount(0);
    if (loading || !isDoctor || !user || !clinicId || activeTab === 'archived') { setIsLoading(false); return; }
    setIsLoading(true);
    const tab = activeTab === 'active' || activeTab === 'setup' ? activeTab
      : statusFilter === 'active' || statusFilter === 'setup' ? statusFilter : 'all';
    (supabase.rpc as any)('get_clinic_doctor_patients_page', {
      p_clinic_id: clinicId,
      p_branch_id: selectedBranchId && selectedBranchId !== 'all' ? selectedBranchId : null,
      p_search: debouncedSearch.trim() || null,
      p_tab: tab,
      p_from: dateRange?.from ? format(dateRange.from, 'yyyy-MM-dd') : null,
      p_to: dateRange?.to ? format(dateRange.to, 'yyyy-MM-dd') : (dateRange?.from ? format(dateRange.from, 'yyyy-MM-dd') : null),
      p_limit: pageSize,
      p_offset: (currentPage - 1) * pageSize,
    }).then(({ data, error }: any) => {
      if (loadVersion !== patientLoadVersion.current) return;
      if (error) { console.error('Error loading patients:', error); setIsLoading(false); return; }
      const res = data || {};
      setPatients((res.rows || []) as Patient[]);
      setListTotal(Number(res.total || 0));
      setAllCount(Number(res.all_count || 0));
      setActiveCount(Number(res.active_count || 0));
      setIsLoading(false);
    });
  }, [loading, isDoctor, user, clinicId, selectedBranchId, debouncedSearch, statusFilter, dateRange, activeTab, currentPage, pageSize, reloadKey]);

  const loadArchivedPatients = useCallback(async () => {
    setArchivedPatients([]);
    if (!user || !clinicId) return;
    try {
      setArchivedLoading(true);
      const { data, error } = await supabase
        .from('clinic_patient_relationships')
        .select(`
          id,
          patient_id,
          deleted_at,
          patient:profiles!clinic_patient_relationships_patient_id_fkey(
            full_name,
            phone
          )
        `)
        .eq('clinic_id', clinicId)
        .not('deleted_at', 'is', null)
        .order('deleted_at', { ascending: false });

      if (error) throw error;

      if (currentClinicRef.current !== clinicId) return;
      setArchivedPatients((data || []).map((r: any) => ({
        id: r.id,
        patient_id: r.patient_id,
        full_name: r.patient?.full_name || 'Unknown',
        phone: r.patient?.phone,
        deleted_at: r.deleted_at,
      })));
    } catch (err) {
      console.error('Error loading archived patients:', err);
    } finally {
      setArchivedLoading(false);
    }
  }, [user, clinicId]);

  const handleRestorePatient = async (patientId: string) => {
    if (!user) return;
    try {
      setRestoringId(patientId);

      if (!clinicId) throw new Error('Select a clinic');
      const { error } = await supabase.from('clinic_patient_relationships').update({ deleted_at: null })
        .eq('clinic_id', clinicId).eq('patient_id', patientId);
      if (error) throw error;
      // Refetch both lists
      await Promise.all([loadPatients(), loadArchivedPatients()]);
    } catch (err) {
      console.error('Error restoring patient:', err);
    } finally {
      setRestoringId(null);
    }
  };

  const handleArchivePatient = async () => {
    if (!user || !archivingPatientId) return;
    try {
      const now = new Date().toISOString();

      if (!clinicId) throw new Error('Select a clinic');
      const { error } = await supabase.from('clinic_patient_relationships').update({ deleted_at: now })
        .eq('clinic_id', clinicId).eq('patient_id', archivingPatientId);
      if (error) throw error;
      toast.success('Patient archived successfully');
      await Promise.all([loadPatients(), loadArchivedPatients()]);
    } catch (err) {
      console.error('Error archiving patient:', err);
      toast.error('Failed to archive patient');
    } finally {
      setArchivingPatientId(null);
      setArchiveConfirmOpen(false);
    }
  };

  // Load archived patients when switching to archived tab
  useEffect(() => {
    if (activeTab === 'archived') {
      loadArchivedPatients();
    }
  }, [activeTab, loadArchivedPatients]);

  const handleStartSession = (patient: Patient, sessionType: 'baseline' | 'follow_up') => {
    navigate(`/doctor/patient/${patient.patient.id}?startSession=${sessionType}`);
  };

  if (loading || isLoading) {
    return (
      <div className="min-h-full bg-background">
        <div className="w-full p-6">
          <div className="animate-pulse space-y-4">
            <div className="flex items-center justify-between">
              <div className="h-8 bg-muted rounded w-48"></div>
              <div className="h-10 bg-muted rounded w-32"></div>
            </div>
            <Card>
              <div className="p-0">
                <div className="border-b border-border bg-muted/30 flex gap-4 px-4 py-3">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="h-4 bg-muted rounded w-20"></div>
                  ))}
                </div>
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-4 px-4 py-3 border-b border-border last:border-b-0">
                    <div className="flex items-center gap-2 flex-1">
                      <div className="h-8 w-8 bg-muted rounded-full"></div>
                      <div className="space-y-1">
                        <div className="h-4 bg-muted rounded w-32"></div>
                        <div className="h-3 bg-muted rounded w-24"></div>
                      </div>
                    </div>
                    <div className="h-5 bg-muted rounded w-14"></div>
                    <div className="h-4 bg-muted rounded w-16"></div>
                    <div className="h-4 bg-muted rounded w-16"></div>
                    <div className="h-4 bg-muted rounded w-10"></div>
                    <div className="flex gap-1">
                      <div className="h-7 w-7 bg-muted rounded"></div>
                      <div className="h-7 w-7 bg-muted rounded"></div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  // Pagination logic
  const totalPatients = listTotal;
  const paginatedPatients = patients;
  const archivedFiltered = filterArchivedPatients(archivedPatients, searchTerm);
  const archivedPaged = archivedFiltered.slice((archivedPage - 1) * archivedPageSize, archivedPage * archivedPageSize);
  const countBadge = (n: number) => (
    <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-[10px]">{n}</Badge>
  );

  return (
    <div className="w-full space-y-4">
      <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v); setCurrentPage(1); }} className="space-y-4">
          <TabsList>
            <TabsTrigger value="all" className="gap-1.5">
              <Users className="w-3.5 h-3.5" />
              All Patients
              {countBadge(allCount)}
            </TabsTrigger>
            <TabsTrigger value="active" className="gap-1.5">
              <CheckCircle className="w-3.5 h-3.5" />
              Active
              {countBadge(activeCount)}
            </TabsTrigger>
            <TabsTrigger value="setup" className="gap-1.5">
              <AlertCircle className="w-3.5 h-3.5" />
              Needs Setup
              {countBadge(allCount - activeCount)}
            </TabsTrigger>
            <TabsTrigger value="archived" className="gap-1.5">
              <Trash2 className="w-3.5 h-3.5" />
              Archived
              {archivedFiltered.length > 0 && (
                <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-[10px]">
                  {archivedFiltered.length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          {activeTab !== 'archived' && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="space-y-4"
            >
              {paginatedPatients.length > 0 ? (
                <>
                  <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-border bg-muted/40">
                            <th className="text-left font-medium text-muted-foreground py-2.5 px-4 whitespace-nowrap">Patient</th>
                            <th className="text-left font-medium text-muted-foreground py-2.5 px-3 whitespace-nowrap hidden sm:table-cell">Status</th>
                            <th className="text-left font-medium text-muted-foreground py-2.5 px-3 whitespace-nowrap hidden md:table-cell">Registered</th>
                            <th className="text-left font-medium text-muted-foreground py-2.5 px-3 whitespace-nowrap hidden lg:table-cell">Last Visit</th>
                            <th className="text-center font-medium text-muted-foreground py-2.5 px-3 whitespace-nowrap hidden lg:table-cell">Sessions</th>
                            <th className="text-left font-medium text-muted-foreground py-2.5 px-3 whitespace-nowrap hidden xl:table-cell">Package</th>
                            <th className="text-right font-medium text-muted-foreground py-2.5 px-3 whitespace-nowrap">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {paginatedPatients.map((patient) => (
                            <tr
                              key={patient.id}
                              className="border-b border-border last:border-b-0 hover:bg-muted/20 transition-colors cursor-pointer"
                              onClick={() => navigate(`/doctor/patient/${patient.patient.id}`)}
                            >
                              {/* Patient */}
                              <td className="py-2.5 px-4">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="relative flex-shrink-0">
                                    <div className="w-8 h-8 bg-gradient-to-br from-primary to-primary/80 rounded-full flex items-center justify-center">
                                      <User className="w-4 h-4 text-primary-foreground" />
                                    </div>
                                    {patient.consent_given && (
                                      <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-scoring-good rounded-full flex items-center justify-center border border-background">
                                        <CheckCircle className="w-2 h-2 text-white" />
                                      </div>
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-sm font-medium text-foreground truncate max-w-[160px]">
                                        {patient.patient.full_name}
                                      </span>
                                      {patient.loyaltyTier && ['gold', 'platinum', 'diamond'].includes(patient.loyaltyTier) && (
                                        <Star 
                                          className={`w-3.5 h-3.5 flex-shrink-0 fill-current ${
                                            patient.loyaltyTier === 'diamond' ? 'text-blue-400' :
                                            patient.loyaltyTier === 'platinum' ? 'text-purple-400' :
                                            'text-amber-400'
                                          }`}
                                        />
                                      )}
                                      {patient.hasActiveMembership && (
                                        <span className="w-4 h-4 flex-shrink-0 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-[9px] font-bold">M</span>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                      {clinicPatientDisplayId(patient) && <span className="truncate">ID: {clinicPatientDisplayId(patient)} · </span>}
                                      <span className="truncate max-w-[140px]">{patient.patient.phone ? formatPhoneDisplay(patient.patient.phone) : 'No phone'}</span>
                                      {patient.patient.phone && (
                                        <CallPatientButton
                                          phone={patient.patient.phone}
                                          patientName={patient.patient.full_name}
                                          patientId={patient.patient.id}
                                          variant="inline"
                                        />
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </td>

                              {/* Status */}
                              <td className="py-2.5 px-3 hidden sm:table-cell">
                                <Badge 
                                  variant={patient.hasActiveBaseline ? "default" : "secondary"}
                                  className={`px-1.5 py-0.5 text-[10px] font-medium ${
                                    patient.hasActiveBaseline 
                                      ? 'bg-scoring-good/10 text-scoring-good border-scoring-good/20' 
                                      : 'bg-scoring-average/10 text-scoring-average border-scoring-average/20'
                                  }`}
                                >
                                  {patient.hasActiveBaseline ? "Active" : "Setup"}
                                </Badge>
                              </td>

                              {/* Registered */}
                              <td className="py-2.5 px-3 hidden md:table-cell">
                                <span className="text-xs text-muted-foreground whitespace-nowrap">
                                  {new Date(patient.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' })}
                                </span>
                              </td>

                              {/* Last Visit */}
                              <td className="py-2.5 px-3 hidden lg:table-cell">
                                {patient.lastSessionDate ? (
                                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                                    {new Date(patient.lastSessionDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                  </span>
                                ) : (
                                  <span className="text-xs text-muted-foreground/50">—</span>
                                )}
                              </td>

                              {/* Sessions */}
                              <td className="py-2.5 px-3 text-center hidden lg:table-cell">
                                <span className="text-xs text-muted-foreground">
                                  {patient.sessionsCount || 0}
                                </span>
                              </td>

                              {/* Package */}
                              <td className="py-2.5 px-3 hidden xl:table-cell">
                                {patient.activePackage && patient.activePackage.total > 0 ? (
                                  <div className="flex items-center gap-1.5">
                                    <Package className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                                    <span className="text-xs font-medium text-primary whitespace-nowrap">
                                      {patient.activePackage.current}/{patient.activePackage.total}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-xs text-muted-foreground/50">—</span>
                                )}
                              </td>

                              {/* Actions */}
                              <td className="py-2.5 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                                <div className="flex items-center justify-end gap-1">
                                  <Button
                                    onClick={() => navigate(`/doctor/patient/${patient.patient.id}`)}
                                    variant="ghost"
                                    size="icon-sm"
                                    className="h-7 w-7"
                                    title="View Patient"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </Button>
                                  <Button
                                    onClick={() => setEditingPatient(patient)}
                                    variant="ghost"
                                    size="icon-sm"
                                    className="h-7 w-7"
                                    title="Edit Patient"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                  </Button>
                                  <Button
                                    onClick={() => {
                                      setArchivingPatientId(patient.patient.id);
                                      setArchiveConfirmOpen(true);
                                    }}
                                    variant="ghost"
                                    size="icon-sm"
                                    className="h-7 w-7 hover:bg-destructive/10 hover:text-destructive"
                                    title="Archive Patient"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                
                {/* Pagination */}
                <DataPagination
                  currentPage={currentPage}
                  totalItems={totalPatients}
                  pageSize={pageSize}
                  onPageChange={setCurrentPage}
                  onPageSizeChange={(newSize) => {
                    setPageSize(newSize);
                    setCurrentPage(1);
                  }}
                />
              </>
              ) : (
                <Card>
                  <CardContent className="py-16 text-center">
                    {allCount === 0 && !debouncedSearch && !dateRange?.from ? (
                      <div>
                        <Users className="w-20 h-20 text-muted-foreground mx-auto mb-6" />
                        <h3 className="text-xl font-semibold mb-3">No Patients Yet</h3>
                        <p className="text-muted-foreground mb-8 max-w-md mx-auto">
                          Start building your practice by adding your first patient. They'll receive secure access to their health portal.
                        </p>
                        <AddPatientDialog 
                          doctorId={user.id} 
                          onPatientAdded={handlePatientAdded}
                        />
                      </div>
                    ) : (
                      <div>
                        <Search className="w-20 h-20 text-muted-foreground mx-auto mb-6" />
                        <h3 className="text-xl font-semibold mb-3">No Patients Found</h3>
                        <p className="text-muted-foreground">
                          Try adjusting your search terms or filters
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </motion.div>
          )}

          <TabsContent value="archived">
            {archivedLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Card key={i} className="p-4">
                    <div className="animate-pulse space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 bg-muted rounded-full"></div>
                        <div className="flex-1 space-y-1">
                          <div className="h-4 bg-muted rounded w-3/4"></div>
                          <div className="h-3 bg-muted rounded w-1/2"></div>
                        </div>
                      </div>
                      <div className="h-8 bg-muted rounded"></div>
                    </div>
                  </Card>
                ))}
              </div>
            ) : archivedFiltered.length > 0 ? (
              <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {archivedPaged.map((patient) => (
                  <Card key={patient.id} className="border border-border/50">
                    <CardContent className="p-3">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="w-8 h-8 bg-muted rounded-full flex items-center justify-center">
                          <User className="w-4 h-4 text-muted-foreground" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="text-sm font-semibold text-foreground truncate">
                            {patient.full_name}
                          </h3>
                          <p className="text-xs text-muted-foreground truncate">
                            {patient.phone ? formatPhoneDisplay(patient.phone) : 'No phone'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 text-[11px] text-muted-foreground mb-3">
                        <Trash2 className="w-3 h-3" />
                        <span>
                          Archived {new Date(patient.deleted_at).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric'
                          })}
                        </span>
                      </div>

                      <Button
                        onClick={() => handleRestorePatient(patient.patient_id)}
                        variant="outline"
                        size="sm"
                        className="w-full h-7 text-xs"
                        disabled={restoringId === patient.patient_id}
                      >
                        <ArchiveRestore className="w-3 h-3 mr-1.5" />
                        {restoringId === patient.patient_id ? 'Restoring...' : 'Restore'}
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
              <DataPagination
                currentPage={archivedPage}
                totalItems={archivedFiltered.length}
                pageSize={archivedPageSize}
                onPageChange={setArchivedPage}
                onPageSizeChange={(n) => { setArchivedPageSize(n); setArchivedPage(1); }}
              />
              </>
            ) : (
              <Card>
                <CardContent className="py-16 text-center">
                  <ArchiveRestore className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Archived Patients</h3>
                  <p className="text-sm text-muted-foreground">
                    Patients you delete will appear here and can be restored.
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>

        {/* Edit Patient Dialog */}
        {editingPatient && (
          <EditPatientDialog
            patientId={editingPatient.patient.id}
            clinicId={clinicId}
            initialData={{
              full_name: editingPatient.patient.full_name,
              email: editingPatient.patient.email,
              phone: editingPatient.patient.phone || null,
              birth_date: editingPatient.patient.birth_date || null,
              gender: editingPatient.patient.gender || null,
              medical_conditions: editingPatient.patient.medical_conditions || null,
              allergies: editingPatient.patient.allergies || null
            }}
            open={!!editingPatient}
            onOpenChange={(open) => !open && setEditingPatient(null)}
            onPatientUpdated={handlePatientAdded}
          />
        )}

        {/* Archive Confirmation Dialog */}
        <AlertDialog open={archiveConfirmOpen} onOpenChange={setArchiveConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Archive Patient</AlertDialogTitle>
              <AlertDialogDescription>
                This will move the patient to the archived list. You can restore them later from the "Archived" tab.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setArchivingPatientId(null)}>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleArchivePatient} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                Archive
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
  );
}