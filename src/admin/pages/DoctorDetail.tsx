import { doctorClinicId } from '@/lib/doctorClinic';
import { useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { UserCheck, Mail, Calendar, Activity, Users, CheckCircle, XCircle, Clock, Eye, Search, Shield, Edit, KeyRound, Ban, RotateCcw } from 'lucide-react';

import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { PatientAnalysisModal } from '@/components/admin/PatientAnalysisModal';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { DoctorLicenseEditor } from '@/admin/components/DoctorLicenseEditor';
import { LicenseStatusCard } from '@/admin/components/LicenseStatusCard';
import { DoctorProfileEditor } from '@/admin/components/DoctorProfileEditor';
import { DataPagination } from '@/components/ui/data-pagination';
import { ResetUserPasswordDialog } from '@/admin/components/ResetUserPasswordDialog';
import { useAdminAuth } from '@/hooks/useAdminAuth';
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


const DoctorDetail = () => {
  const { doctorId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isSuperAdmin, isDeploymentOfficer } = useAdminAuth();
  const [patientSearch, setPatientSearch] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<{ id: string; name: string } | null>(null);
  const [licenseEditorOpen, setLicenseEditorOpen] = useState(false);
  const [profileEditorOpen, setProfileEditorOpen] = useState(false);
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false);
  const [deactivateConfirmOpen, setDeactivateConfirmOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Reset to page 1 when search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [patientSearch]);

  const { data: doctor, isLoading, refetch } = useQuery({
    queryKey: ['admin-doctor-detail', doctorId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('doctor_profiles')
        .select(`
          *,
          profiles!user_id(
            full_name,
            email,
            phone,
            is_suspended,
            created_at
          ),
          clinic:clinics!doctor_profiles_clinic_id_fkey(
            clinic_name,
            address,
            phone,
            email
          )
        `)
        .eq('id', doctorId)
        .single();
      
      if (error) throw error;
      return data;
    },
    enabled: !!doctorId
  });

  const { data: doctorStats } = useQuery({
    queryKey: ['admin-doctor-stats', doctorId],
    queryFn: async () => {
      const [patientsResult, analysesResult, reportsResult] = await Promise.all([
        supabase.from('doctor_patient_relationships')
          .select('id', { count: 'exact', head: true })
          .eq('doctor_id', doctor?.user_id)
          .eq('relationship_status', 'active'),
        supabase.from('comprehensive_facial_analysis')
          .select('id', { count: 'exact', head: true })
          .eq('patient_id', doctor?.user_id),
        supabase.from('clinical_reports')
          .select('id', { count: 'exact', head: true })
          .eq('doctor_id', doctor?.user_id)
      ]);

      return {
        totalPatients: patientsResult.count || 0,
        totalAnalyses: analysesResult.count || 0,
        totalReports: reportsResult.count || 0
      };
    },
    enabled: !!doctor?.user_id
  });

  const { data: recentActivity } = useQuery({
    queryKey: ['admin-doctor-activity', doctorId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('comprehensive_facial_analysis')
        .select('id, created_at, patient_id')
        .eq('patient_id', doctor?.user_id)
        .order('created_at', { ascending: false })
        .limit(5);
      
      if (error) throw error;
      return data;
    },
    enabled: !!doctor?.user_id
  });

  const { data: patientsData } = useQuery({
    queryKey: ['doctor-patients', doctor?.user_id, patientSearch, currentPage, pageSize],
    queryFn: async () => {
      const from = (currentPage - 1) * pageSize;
      const to = from + pageSize - 1;

      let query = supabase
        .from('doctor_patient_relationships')
        .select(`
          *,
          patient:profiles!doctor_patient_relationships_patient_id_fkey(
            id,
            full_name,
            email,
            phone,
            created_at
          )
        `, { count: 'exact' })
        .eq('doctor_id', doctor?.user_id)
        .eq('relationship_status', 'active')
        .order('created_at', { ascending: false })
        .range(from, to);

      if (patientSearch.trim()) {
        query = query.or(`patient.full_name.ilike.%${patientSearch}%,patient.email.ilike.%${patientSearch}%,patient.phone.ilike.%${patientSearch}%`);
      }

      const { data, error, count } = await query;
      if (error) throw error;
      return { patients: data || [], total: count || 0 };
    },
    enabled: !!doctor?.user_id
  });

  const patients = patientsData?.patients || [];
  const totalPatients = patientsData?.total || 0;

  const { data: analysisCountsData } = useQuery({
    queryKey: ['patient-analysis-counts', doctor?.user_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('analysis_results')
        .select('patient_id, created_at')
        .eq('doctor_id', doctor?.user_id)
        .not('patient_id', 'is', null);

      if (error) throw error;

      const counts: Record<string, { count: number; lastActivity: string }> = {};
      data.forEach((analysis) => {
        if (!counts[analysis.patient_id]) {
          counts[analysis.patient_id] = { count: 0, lastActivity: analysis.created_at };
        }
        counts[analysis.patient_id].count++;
        if (new Date(analysis.created_at) > new Date(counts[analysis.patient_id].lastActivity)) {
          counts[analysis.patient_id].lastActivity = analysis.created_at;
        }
      });

      return counts;
    },
    enabled: !!doctor?.user_id
  });

  const { data: branchesData } = useQuery({
    queryKey: ['doctor-branches', doctor?.user_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('*', { count: 'exact' })
        .eq('clinic_id', await doctorClinicId(doctor?.user_id))
        .eq('is_active', true);

      if (error) throw error;
      return { branches: data, count: data?.length || 0 };
    },
    enabled: !!doctor?.user_id
  });

  const { data: kiosksData } = useQuery({
    queryKey: ['doctor-kiosks', doctor?.user_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('kiosk_devices')
        .select('*', { count: 'exact' })
        .eq('doctor_id', doctor?.user_id)
        .eq('status', 'active');

      if (error) throw error;
      return { kiosks: data, count: data?.length || 0 };
    },
    enabled: !!doctor?.user_id
  });


  const handleVerificationToggle = async () => {
    if (!doctor) return;

    if (!doctor.is_verified) {
      const missingFields: string[] = [];
      if (!doctor.profiles?.full_name?.trim()) missingFields.push('Full Name');
      if (!doctor.profiles?.email?.trim()) missingFields.push('Email');
      if (!doctor.profiles?.phone?.trim() && !doctor.phone?.trim()) missingFields.push('Phone Number');
      if (!doctor.medical_license_number?.trim()) missingFields.push('Medical License Number');
      if (!doctor.years_of_experience || Number(doctor.years_of_experience) <= 0) missingFields.push('Years of Experience');
      if (!doctor.specialization || (Array.isArray(doctor.specialization) && doctor.specialization.length === 0)) {
        missingFields.push('Specialization');
      }

      if (missingFields.length > 0) {
        toast.error('Cannot verify doctor: Mandatory information missing', {
          description: `Please complete before verifying: ${missingFields.join(', ')}`,
        });
        return;
      }
    }

    try {
      const newStatus = !doctor.is_verified;
      const { error } = await supabase
        .from('doctor_profiles')
        .update({ 
          is_verified: newStatus,
          verification_status: newStatus ? 'verified' : 'pending'
        })
        .eq('id', doctor.id);

      if (error) throw error;
      
      toast.success(`Doctor ${newStatus ? 'verified' : 'unverified'} successfully`);
      refetch();
      queryClient.invalidateQueries({ queryKey: ['doctors-management'] });
      queryClient.invalidateQueries({ queryKey: ['doctor-management-stats'] });
      queryClient.invalidateQueries({ queryKey: ['admin-doctors'] });
      queryClient.invalidateQueries({ queryKey: ['admin-doctor-stats'] });
      queryClient.invalidateQueries({ queryKey: ['clinic-doctors'] });
      queryClient.invalidateQueries({ queryKey: ['admin-clinic-doctors'] });
      queryClient.invalidateQueries({ queryKey: ['admin-doctor-detail', doctorId] });
    } catch (error) {
      console.error('Error updating verification:', error);
      toast.error('Failed to update verification status');
    }
  };

  const handleToggleSuspend = async () => {
    if (!doctor) return;
    const isSuspended = (doctor as any).profiles?.is_suspended || false;
    const action = isSuspended ? 'reactivate' : 'deactivate';
    try {
      // Use the admin RPC for proper suspension handling
      const { error: rpcErr } = await (supabase.rpc as any)('admin_toggle_user_suspension', {
        p_user_id: doctor.user_id,
        p_suspend: !isSuspended,
      });
      if (rpcErr) {
        // Fallback: direct update
        const { error } = await supabase
          .from('profiles')
          .update({ is_suspended: !isSuspended })
          .eq('id', doctor.user_id);
        if (error) throw error;
        await supabase
          .from('doctor_profiles')
          .update({ is_verified: isSuspended }) // re-verify if reactivating
          .eq('user_id', doctor.user_id);
      }
      toast.success(`Doctor ${action}d successfully`);
      refetch();
      queryClient.invalidateQueries({ queryKey: ['doctors-management'] });
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-doctor-detail', doctorId] });
    } catch (err: any) {
      toast.error(err.message || `Failed to ${action} doctor`);
    } finally {
      setDeactivateConfirmOpen(false);
    }
  };

  const handleEditorSuccess = () => {
    refetch();
    queryClient.invalidateQueries({ queryKey: ['doctors-management'] });
    queryClient.invalidateQueries({ queryKey: ['doctor-management-stats'] });
    queryClient.invalidateQueries({ queryKey: ['admin-doctors'] });
    queryClient.invalidateQueries({ queryKey: ['clinic-doctors'] });
    queryClient.invalidateQueries({ queryKey: ['admin-clinic-doctors'] });
    queryClient.invalidateQueries({ queryKey: ['admin-doctor-detail', doctorId] });
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-muted rounded w-1/3 mb-4"></div>
          <div className="h-32 bg-muted rounded"></div>
        </div>
      </div>
    );
  }

  if (!doctor) {
    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold">Doctor Not Found</h2>
        <Card>
          <CardContent className="p-6 text-center">
            <p className="text-muted-foreground">The requested doctor could not be found.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const getVerificationBadge = (isVerified: boolean, verificationStatus?: string | null) => {
    const status = verificationStatus ?? (isVerified ? 'verified' : 'pending');
    if (status === 'verified') {
      return (
        <Badge variant="outline" className="text-emerald-700 bg-emerald-50 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
          <CheckCircle className="mr-1 h-3.5 w-3.5" />
          Verified
        </Badge>
      );
    }
    if (status === 'rejected') {
      return (
        <Badge variant="outline" className="text-red-700 bg-red-50 border-red-300 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800">
          <XCircle className="mr-1 h-3.5 w-3.5" />
          Rejected
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="text-amber-700 bg-amber-50 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
        <Clock className="mr-1 h-3.5 w-3.5" />
        Pending Verification
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="sr-only">Doctor Details</h1>
        <div className="flex space-x-2">
          <Button 
            variant="outline"
            onClick={() => setProfileEditorOpen(true)}
          >
            <Edit className="mr-2 h-4 w-4" />
            Edit Profile
          </Button>
          {(isSuperAdmin || isDeploymentOfficer) && (
            <Button
              variant="outline"
              onClick={() => setResetPasswordOpen(true)}
            >
              <KeyRound className="mr-2 h-4 w-4" />
              Reset Password
            </Button>
          )}
          <Button 
            variant={doctor.is_verified ? "outline" : "default"}
            onClick={handleVerificationToggle}
          >
            {doctor.is_verified ? (
              <>
                <XCircle className="mr-2 h-4 w-4" />
                Revoke Verification
              </>
            ) : (
              <>
                <CheckCircle className="mr-2 h-4 w-4" />
                Verify Doctor
              </>
            )}
          </Button>
          <Button
            variant={(doctor as any).profiles?.is_suspended ? 'default' : 'destructive'}
            onClick={() => setDeactivateConfirmOpen(true)}
          >
            {(doctor as any).profiles?.is_suspended ? (
              <><RotateCcw className="mr-2 h-4 w-4" />Reactivate Doctor</>
            ) : (
              <><Ban className="mr-2 h-4 w-4" />Deactivate Doctor</>
            )}
          </Button>
        </div>
      </div>

      {/* Doctor Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <UserCheck className="mr-2 h-5 w-5" />
            Doctor Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-muted-foreground">Full Name</label>
                <p className="text-lg font-semibold">{doctor.profiles?.full_name || 'Not provided'}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Email</label>
                <p className="text-lg">{doctor.profiles?.email}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Phone</label>
                <p className="text-lg">{doctor.profiles?.phone || doctor.phone || 'Not provided'}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Verification Status</label>
                <div className="mt-1">{getVerificationBadge(doctor.is_verified, (doctor as any).verification_status)}</div>
              </div>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-muted-foreground">Medical License Number</label>
                <p className="text-lg font-mono">{doctor.medical_license_number}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Years of Experience</label>
                <p className="text-lg">{doctor.years_of_experience || 'Not specified'} years</p>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Clinic Name</label>
                <p className="text-lg">{doctor.clinic?.clinic_name || doctor.clinic_name || 'Not provided'}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Joined</label>
                <p className="text-lg">{new Date(doctor.created_at).toLocaleDateString()}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Doctor Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Active Patients</p>
                <p className="text-2xl font-bold">{doctorStats?.totalPatients || 0}</p>
              </div>
              <Users className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Analyses</p>
                <p className="text-2xl font-bold">{doctorStats?.totalAnalyses || 0}</p>
              </div>
              <Eye className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Reports Generated</p>
                <p className="text-2xl font-bold">{doctorStats?.totalReports || 0}</p>
              </div>
              <Activity className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Tabs */}
      <Tabs defaultValue="specialization" className="space-y-6">
        <TabsList>
          <TabsTrigger value="specialization">Specialization</TabsTrigger>
          <TabsTrigger value="license">License</TabsTrigger>
          <TabsTrigger value="patients">Patients ({totalPatients})</TabsTrigger>
          <TabsTrigger value="activity">Recent Activity</TabsTrigger>
          <TabsTrigger value="clinic">Clinic Info</TabsTrigger>
        </TabsList>

        <TabsContent value="specialization">
          <Card>
            <CardHeader>
              <CardTitle>Medical Specialization</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium text-muted-foreground">Specializations</label>
                <div className="flex flex-wrap gap-2 mt-2">
                  {doctor.specialization?.map((spec, index) => (
                    <Badge key={index} variant="default">{spec}</Badge>
                  ))}
                  {!doctor.specialization?.length && (
                    <p className="text-muted-foreground">No specializations listed</p>
                  )}
                </div>
              </div>
              
              <div>
                <label className="text-sm font-medium text-muted-foreground">Credentials</label>
                <div className="flex flex-wrap gap-2 mt-2">
                  {doctor.credentials?.map((credential, index) => (
                    <Badge key={index} variant="outline">{credential}</Badge>
                  ))}
                  {!doctor.credentials?.length && (
                    <p className="text-muted-foreground">No credentials listed</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="license">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <LicenseStatusCard
              currentBranches={branchesData?.count || 0}
              maxBranches={doctor.max_branches}
              currentKiosks={kiosksData?.count || 0}
              maxKiosks={doctor.max_kiosks}
              tier={doctor.license_tier}
              expiresAt={doctor.license_expires_at}
            />
            
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="w-5 h-5" />
                  License Management
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {doctor.license_notes && (
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Notes</label>
                    <p className="mt-1 text-sm">{doctor.license_notes}</p>
                  </div>
                )}
                <Button onClick={() => setLicenseEditorOpen(true)} className="w-full">
                  Edit License
                </Button>
              </CardContent>
            </Card>
          </div>

          {branchesData && branchesData.branches && branchesData.branches.length > 0 && (
            <Card className="mt-6">
              <CardHeader>
                <CardTitle>Active Branches ({branchesData.count})</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {branchesData.branches.map((branch: any) => (
                    <div key={branch.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <p className="font-medium">{branch.branch_name}</p>
                        <p className="text-sm text-muted-foreground">{branch.address || 'No address'}</p>
                      </div>
                      <Badge variant="outline">{branch.branch_code}</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {kiosksData && kiosksData.kiosks && kiosksData.kiosks.length > 0 && (
            <Card className="mt-6">
              <CardHeader>
                <CardTitle>Active Kiosks ({kiosksData.count})</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {kiosksData.kiosks.map((kiosk: any) => (
                    <div key={kiosk.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <p className="font-medium">{kiosk.device_name}</p>
                        <p className="text-sm text-muted-foreground">
                          Last active: {kiosk.last_login ? format(new Date(kiosk.last_login), 'PP') : 'Never'}
                        </p>
                      </div>
                      <Badge variant="outline">{kiosk.device_code}</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="patients">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  Active Patients ({totalPatients})
                </CardTitle>
                <div className="flex items-center gap-2">
                  <Search className="w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Search patients..."
                    value={patientSearch}
                    onChange={(e) => setPatientSearch(e.target.value)}
                    className="w-64"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {patients.length > 0 ? (
                <div className="space-y-3">
                  {patients.map((rel: any) => {
                    const patientStats = analysisCountsData?.[rel.patient_id] || { count: 0, lastActivity: null };
                    return (
                      <div key={rel.id} className="border rounded-lg p-4 hover:bg-accent/50 transition-colors">
                        <div className="flex items-center justify-between">
                          <div className="space-y-1 flex-1">
                            <div className="flex items-center gap-3">
                              <h4 className="font-medium">{rel.patient?.full_name || 'Unknown'}</h4>
                              {rel.consent_given && (
                                <Badge variant="outline" className="text-xs">Consent Given</Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-4 text-sm text-muted-foreground">
                              <span>{rel.patient?.email}</span>
                              {rel.patient?.phone && <span>{rel.patient.phone}</span>}
                            </div>
                            <div className="flex items-center gap-4 text-xs text-muted-foreground">
                              <span>Joined: {format(new Date(rel.created_at), 'PP')}</span>
                              {patientStats.lastActivity && (
                                <span>Last Activity: {format(new Date(patientStats.lastActivity), 'PP')}</span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <div className="text-center">
                              <div className="text-2xl font-bold">{patientStats.count}</div>
                              <div className="text-xs text-muted-foreground">Analyses</div>
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setSelectedPatient({ id: rel.patient_id, name: rel.patient?.full_name || 'Unknown' })}
                            >
                              <Activity className="w-4 h-4 mr-2" />
                              View History
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => navigate(`/admin/users/${rel.patient_id}`)}
                            >
                              View Profile
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  {patientSearch ? 'No patients found matching your search.' : 'No active patients found.'}
                </div>
              )}

              {patients.length > 0 && (
                <DataPagination
                  currentPage={currentPage}
                  totalItems={totalPatients}
                  pageSize={pageSize}
                  onPageChange={(page) => setCurrentPage(page)}
                  onPageSizeChange={(size) => {
                    setPageSize(size);
                    setCurrentPage(1);
                  }}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="activity">
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Latest patient analyses and consultations</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {recentActivity?.map((activity) => (
                  <div key={activity.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div>
                      <p className="font-medium">Facial Analysis</p>
                      <p className="text-sm text-muted-foreground">
                        Patient ID: {activity.patient_id} • {new Date(activity.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <Badge variant="outline">Completed</Badge>
                  </div>
                ))}
                {!recentActivity?.length && (
                  <p className="text-center text-muted-foreground py-8">No recent activity</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="clinic">
          <Card>
            <CardHeader>
              <CardTitle>Clinic Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium text-muted-foreground">Clinic Name</label>
                <p className="text-lg">{doctor.clinic?.clinic_name || doctor.clinic_name || 'Not provided'}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Clinic Address</label>
                <p className="text-lg">{doctor.clinic?.address || doctor.clinic_address || 'Not provided'}</p>
              </div>
              {doctor.clinic?.phone && (
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Clinic Phone</label>
                  <p className="text-lg">{doctor.clinic.phone}</p>
                </div>
              )}
              {doctor.clinic?.email && (
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Clinic Email</label>
                  <p className="text-lg">{doctor.clinic.email}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {selectedPatient && (
        <PatientAnalysisModal
          open={!!selectedPatient}
          onOpenChange={(open) => !open && setSelectedPatient(null)}
          patientId={selectedPatient.id}
          patientName={selectedPatient.name}
        />
      )}

      {doctor && (
        <DoctorLicenseEditor
          open={licenseEditorOpen}
          onOpenChange={setLicenseEditorOpen}
          doctorId={doctor.user_id}
          currentLicense={{
            max_branches: doctor.max_branches,
            max_kiosks: doctor.max_kiosks,
            license_tier: doctor.license_tier,
            license_expires_at: doctor.license_expires_at,
            license_notes: doctor.license_notes,
          }}
          onSuccess={handleEditorSuccess}
        />
      )}

      {doctor && (
        <DoctorProfileEditor
          open={profileEditorOpen}
          onOpenChange={setProfileEditorOpen}
          doctor={doctor}
          onSuccess={handleEditorSuccess}
        />
      )}

      {/* Reset Password Dialog */}
      {doctor && (
        <ResetUserPasswordDialog
          open={resetPasswordOpen}
          onOpenChange={setResetPasswordOpen}
          user={{
            user_id: doctor.user_id,
            full_name: doctor.profiles?.full_name || 'Unnamed Doctor',
            email: doctor.profiles?.email || '',
          }}
          userType="Doctor"
        />
      )}

      {/* Deactivate / Reactivate Confirmation */}
      <AlertDialog open={deactivateConfirmOpen} onOpenChange={setDeactivateConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {(doctor as any)?.profiles?.is_suspended ? 'Reactivate Doctor?' : 'Deactivate Doctor?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {(doctor as any)?.profiles?.is_suspended
                ? `This will reactivate ${doctor?.profiles?.full_name}'s account. They will be able to log in and access the system again.`
                : `This will deactivate ${doctor?.profiles?.full_name}'s account. They will no longer be able to log in. Their data and patient records are preserved and can be reactivated at any time.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleToggleSuspend}
              className={(doctor as any)?.profiles?.is_suspended ? '' : 'bg-destructive text-destructive-foreground hover:bg-destructive/90'}
            >
              {(doctor as any)?.profiles?.is_suspended ? 'Reactivate' : 'Deactivate'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default DoctorDetail;