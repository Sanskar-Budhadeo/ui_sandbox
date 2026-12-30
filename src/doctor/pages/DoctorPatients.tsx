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
  const [selectedPatient, setSelectedPatient] = useState<any>(null);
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
    <div className="min-h-full bg-white space-y-4">
      {/* Header & Compact Status Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-950">Patients</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Search your clinic patient directory, review registration status, and manage profiles
          </p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v); setCurrentPage(1); setSelectedPatient(null); }} className="space-y-4">
          <TabsList className="h-auto bg-[#FAF8F4] border border-neutral-200 p-1 rounded-xl flex-wrap justify-start gap-1">
            <TabsTrigger value="all" className="gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium data-[state=active]:bg-neutral-950 data-[state=active]:text-white">
              <Users className="w-3.5 h-3.5" />
              All Patients
              <span className="ml-1 rounded-full bg-black/10 px-1.5 py-0.5 text-[10px] tabular-nums">{allCount}</span>
            </TabsTrigger>
            <TabsTrigger value="active" className="gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium data-[state=active]:bg-neutral-950 data-[state=active]:text-white">
              <CheckCircle className="w-3.5 h-3.5" />
              Active
              <span className="ml-1 rounded-full bg-black/10 px-1.5 py-0.5 text-[10px] tabular-nums">{activeCount}</span>
            </TabsTrigger>
            <TabsTrigger value="setup" className="gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium data-[state=active]:bg-neutral-950 data-[state=active]:text-white">
              <AlertCircle className="w-3.5 h-3.5" />
              Needs Setup
              <span className="ml-1 rounded-full bg-black/10 px-1.5 py-0.5 text-[10px] tabular-nums">{allCount - activeCount}</span>
            </TabsTrigger>
            <TabsTrigger value="archived" className="gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium data-[state=active]:bg-neutral-950 data-[state=active]:text-white">
              <Trash2 className="w-3.5 h-3.5" />
              Archived
              {archivedFiltered.length > 0 && (
                <span className="ml-1 rounded-full bg-black/10 px-1.5 py-0.5 text-[10px] tabular-nums">
                  {archivedFiltered.length}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          {activeTab !== 'archived' && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="space-y-4"
            >
              {paginatedPatients.length > 0 ? (
                <>
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    {/* Left Panel: Searchable Patient List */}
                    <Card className="lg:col-span-7 rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
                      <div className="px-4 py-2.5 border-b border-neutral-100 bg-[#FAF8F4]/60 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-neutral-600">
                        <span>Patient Directory</span>
                        <span className="tabular-nums">{paginatedPatients.length} shown</span>
                      </div>
                      <div className="divide-y divide-neutral-100">
                        {paginatedPatients.map((patient) => {
                          const isSelected = selectedPatient?.id === patient.id;
                          return (
                            <div
                              key={patient.id}
                              onClick={() => setSelectedPatient(patient)}
                              className={`px-4 py-3 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-[#FAF8F4] border-l-2 border-l-neutral-950'
                                  : 'bg-white hover:bg-[#FAF8F4]/50'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="relative flex-shrink-0">
                                  <div className="w-9 h-9 bg-neutral-950 rounded-full flex items-center justify-center">
                                    <User className="w-4 h-4 text-white" />
                                  </div>
                                  {patient.consent_given && (
                                    <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-600 rounded-full flex items-center justify-center border border-white">
                                      <CheckCircle className="w-2.5 h-2.5 text-white" />
                                    </div>
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-sm font-semibold text-neutral-950 truncate">
                                      {patient.patient.full_name}
                                    </span>
                                    <Badge
                                      variant="outline"
                                      className={`px-1.5 py-0 text-[10px] font-medium shrink-0 ${
                                        patient.hasActiveBaseline
                                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                          : 'bg-amber-50 text-amber-700 border-amber-200'
                                      }`}
                                    >
                                      {patient.hasActiveBaseline ? 'Active' : 'Setup'}
                                    </Badge>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-neutral-500 tabular-nums mt-0.5">
                                    {clinicPatientDisplayId(patient) && <span>ID: {clinicPatientDisplayId(patient)} ·</span>}
                                    <span>{patient.patient.phone ? formatPhoneDisplay(patient.patient.phone) : 'No phone'}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                                <Button
                                  onClick={() => navigate(`/doctor/patient/${patient.patient.id}`)}
                                  variant="ghost"
                                  size="icon-sm"
                                  className="h-7 w-7 rounded-md text-neutral-600 hover:bg-neutral-950 hover:text-white"
                                  title="View Patient"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </Button>
                                <Button
                                  onClick={() => setEditingPatient(patient)}
                                  variant="ghost"
                                  size="icon-sm"
                                  className="h-7 w-7 rounded-md text-neutral-600 hover:bg-neutral-950 hover:text-white"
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
                                  className="h-7 w-7 rounded-md text-neutral-600 hover:bg-destructive/10 hover:text-destructive"
                                  title="Archive Patient"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </Card>

                    {/* Right Panel: Patient Overview */}
                    <Card className="lg:col-span-5 rounded-xl border border-neutral-200 bg-[#FAF8F4]/60 p-4 sm:p-5 shadow-none">
                      {!selectedPatient ? (
                        <div className="rounded-lg border border-dashed border-neutral-200 bg-white px-4 py-8 text-center space-y-2">
                          <User className="w-7 h-7 text-neutral-400 mx-auto" />
                          <p className="text-sm font-semibold text-neutral-950">Select a patient to view details</p>
                          <p className="text-xs text-neutral-500 leading-relaxed">
                            Click any patient in the directory to inspect registration status, last visit, sessions, and package.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h3 className="text-base font-semibold text-neutral-950 truncate">
                                {selectedPatient.patient.full_name}
                              </h3>
                              <p className="text-xs text-neutral-500 tabular-nums mt-0.5">
                                {clinicPatientDisplayId(selectedPatient) ? `ID: ${clinicPatientDisplayId(selectedPatient)} · ` : ''}
                                {selectedPatient.patient.phone ? formatPhoneDisplay(selectedPatient.patient.phone) : 'No phone'}
                              </p>
                            </div>
                            <Badge
                              variant="outline"
                              className={`px-2 py-0.5 text-[11px] font-medium shrink-0 ${
                                selectedPatient.hasActiveBaseline
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-amber-50 text-amber-700 border-amber-200'
                              }`}
                            >
                              {selectedPatient.hasActiveBaseline ? 'Active' : 'Setup'}
                            </Badge>
                          </div>

                          <div className="grid grid-cols-2 gap-2.5 text-xs">
                            <div className="rounded-lg border border-neutral-200 bg-white p-3">
                              <div className="text-neutral-500">Registered</div>
                              <div className="font-semibold text-neutral-950 mt-0.5 tabular-nums">
                                {new Date(selectedPatient.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' })}
                              </div>
                            </div>
                            <div className="rounded-lg border border-neutral-200 bg-white p-3">
                              <div className="text-neutral-500">Last Visit</div>
                              <div className="font-semibold text-neutral-950 mt-0.5 tabular-nums">
                                {selectedPatient.lastSessionDate
                                  ? new Date(selectedPatient.lastSessionDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                                  : '—'}
                              </div>
                            </div>
                            <div className="rounded-lg border border-neutral-200 bg-white p-3">
                              <div className="text-neutral-500">Sessions</div>
                              <div className="font-semibold text-neutral-950 mt-0.5 tabular-nums">
                                {selectedPatient.sessionsCount || 0}
                              </div>
                            </div>
                            <div className="rounded-lg border border-neutral-200 bg-white p-3">
                              <div className="text-neutral-500">Package</div>
                              <div className="font-semibold text-neutral-950 mt-0.5 tabular-nums">
                                {selectedPatient.activePackage && selectedPatient.activePackage.total > 0
                                  ? `${selectedPatient.activePackage.current}/${selectedPatient.activePackage.total}`
                                  : '—'}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-neutral-200/80">
                            <Button
                              size="sm"
                              onClick={() => navigate(`/doctor/patient/${selectedPatient.patient.id}`)}
                              className="flex-1 h-8 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 text-xs font-medium"
                            >
                              <Eye className="w-3.5 h-3.5 mr-1.5" />
                              View Profile
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setEditingPatient(selectedPatient)}
                              className="h-8 px-3 rounded-lg border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-100 text-xs"
                            >
                              <Edit className="w-3.5 h-3.5 mr-1" />
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setArchivingPatientId(selectedPatient.patient.id);
                                setArchiveConfirmOpen(true);
                              }}
                              className="h-8 px-3 rounded-lg border-neutral-200 bg-white text-destructive hover:bg-destructive/10 text-xs"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </div>
                      )}
                    </Card>
                  </div>
                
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