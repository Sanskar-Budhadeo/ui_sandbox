import React, { useState, useEffect } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { DataPagination } from '@/components/ui/data-pagination';
import { UserCheck, Search, Eye, CheckCircle, XCircle, Clock, Plus, KeyRound, Edit, Ban, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import { AddDoctorDialog } from '@/admin/components/AddDoctorDialog';
import { ResetUserPasswordDialog } from '@/admin/components/ResetUserPasswordDialog';
import { DoctorProfileEditor } from '@/admin/components/DoctorProfileEditor';

export interface DoctorManagementModuleProps {
  clinicId?: string;
  isSuperAdmin?: boolean;
  canResetPassword?: boolean;
  baseDetailPath?: string;
}

export function DoctorManagementModule({
  clinicId,
  isSuperAdmin = false,
  canResetPassword = false,
  baseDetailPath = '/admin/doctors'
}: DoctorManagementModuleProps) {
  const { searchInput, setSearchInput, debouncedValue: searchQuery } = useDebouncedSearch(300);
  const [currentPage, setCurrentPage] = useState(1);
  const [isAddDoctorOpen, setIsAddDoctorOpen] = useState(false);
  const [pageSize, setPageSize] = useState(25);
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false);
  const [selectedDoctorForReset, setSelectedDoctorForReset] = useState<{ user_id: string; full_name: string; email: string } | null>(null);
  const [selectedDoctorForEdit, setSelectedDoctorForEdit] = useState<any>(null);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const { data: doctorsData, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['doctors-management', clinicId, searchQuery, currentPage, pageSize],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const from = (currentPage - 1) * pageSize;
      const to = from + pageSize - 1;

      let query = supabase
        .from('doctor_profiles')
        .select(`
          id,
          user_id,
          clinic_id,
          medical_license_number,
          specialization,
          clinic_name,
          years_of_experience,
          is_verified,
          verification_status,
          created_at,
          profiles!user_id(
            full_name,
            email,
            phone
          )
        `, { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, to);

      if (clinicId) {
        query = query.eq('clinic_id', clinicId);
      }

      if (searchQuery.trim()) {
        const term = searchQuery.trim();
        // Doctor names/emails live on profiles, so resolve matching accounts first and
        // include them alongside license-number / clinic-name matches.
        const { data: matchingProfiles } = await supabase
          .from('profiles')
          .select('id')
          .or(`full_name.ilike.%${term}%,email.ilike.%${term}%,phone.ilike.%${term}%`)
          .limit(500);

        const filters = [
          `medical_license_number.ilike.%${term}%`,
          `clinic_name.ilike.%${term}%`,
        ];
        const ids = (matchingProfiles || []).map((p: any) => p.id);
        if (ids.length > 0) {
          filters.push(`user_id.in.(${ids.join(',')})`);
        }
        query = query.or(filters.join(','));
      }

      const { data, error, count } = await query;
      if (error) throw error;
      return { doctors: data || [], total: count || 0 };
    }
  });

  const doctors = doctorsData?.doctors || [];
  const totalDoctors = doctorsData?.total || 0;

  const { data: doctorStats } = useQuery({
    queryKey: ['doctor-management-stats', clinicId],
    queryFn: async () => {
      let totalQ = supabase.from('doctor_profiles').select('id', { count: 'exact', head: true });
      let verifiedQ = supabase.from('doctor_profiles').select('id', { count: 'exact', head: true }).eq('is_verified', true);
      let pendingQ = supabase.from('doctor_profiles').select('id', { count: 'exact', head: true }).eq('is_verified', false);

      if (clinicId) {
        totalQ = totalQ.eq('clinic_id', clinicId);
        verifiedQ = verifiedQ.eq('clinic_id', clinicId);
        pendingQ = pendingQ.eq('clinic_id', clinicId);
      }

      const [totalResult, verifiedResult, pendingResult] = await Promise.all([
        totalQ,
        verifiedQ,
        pendingQ
      ]);

      return {
        total: totalResult.count || 0,
        verified: verifiedResult.count || 0,
        pending: pendingResult.count || 0
      };
    }
  });

  const getVerificationBadge = (isVerified: boolean, verificationStatus?: string | null) => {
    // Prefer the 3-state verification_status field for accuracy;
    // fall back to the boolean for backwards compatibility.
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
        Pending
      </Badge>
    );
  };

  const handleToggleVerification = async (doctor: any) => {
    try {
      const nextStatus = !doctor.is_verified;
      const { error } = await supabase
        .from('doctor_profiles')
        .update({
          is_verified: nextStatus,
          verification_status: nextStatus ? 'verified' : 'pending'
        })
        .eq('id', doctor.id);

      if (error) throw error;
      toast.success(nextStatus ? 'Doctor verified successfully' : 'Doctor verification revoked');
      refetch();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update doctor verification status');
    }
  };

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Doctors</p>
                <p className="text-2xl font-bold">{doctorStats?.total || 0}</p>
              </div>
              <UserCheck className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Verified</p>
                <p className="text-2xl font-bold">{doctorStats?.verified || 0}</p>
              </div>
              <CheckCircle className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Pending Verification</p>
                <p className="text-2xl font-bold">{doctorStats?.pending || 0}</p>
              </div>
              <Clock className="h-8 w-8 text-yellow-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Doctor Directory</CardTitle>
          <CardDescription>Manage doctor verifications and clinical roster</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center space-x-2 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by doctor name, email, phone, license number or clinic..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="pl-10 pr-10"
              />
              {isFetching && (
                <Loader2 className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
              )}
            </div>
            <Button onClick={() => setIsAddDoctorOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Add Doctor
            </Button>
          </div>

          {/* Doctors Table */}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Doctor</TableHead>
                <TableHead>License Number</TableHead>
                <TableHead>Specialization</TableHead>
                <TableHead>Experience</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && doctors.length === 0 ? (
                [...Array(5)].map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={6} className="h-14">
                      <div className="animate-pulse h-6 bg-muted rounded w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : doctors.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    No doctors found
                  </TableCell>
                </TableRow>
              ) : doctors.map((doctor) => (
                <TableRow key={doctor.id}>
                  <TableCell>
                    <div>
                      <div className="font-medium">{doctor.profiles?.full_name || 'Unnamed Doctor'}</div>
                      <div className="text-sm text-muted-foreground">{doctor.profiles?.email}</div>
                      {doctor.clinic_name && (
                        <div className="text-sm text-muted-foreground">{doctor.clinic_name}</div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <code className="text-sm bg-muted px-2 py-1 rounded">
                      {doctor.medical_license_number}
                    </code>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {doctor.specialization?.slice(0, 2).map((spec, idx) => (
                        <Badge key={idx} variant="secondary" className="text-xs">
                          {spec}
                        </Badge>
                      ))}
                      {(doctor.specialization?.length || 0) > 2 && (
                        <Badge variant="outline" className="text-xs">
                          +{(doctor.specialization?.length || 0) - 2}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {doctor.years_of_experience ? `${doctor.years_of_experience} years` : 'Not specified'}
                  </TableCell>
                  <TableCell>{getVerificationBadge(doctor.is_verified, (doctor as any).verification_status)}</TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-1">
                      <Button variant="ghost" size="sm" asChild>
                        <Link to={`${baseDetailPath}/${doctor.id}`} title="View Doctor Details">
                          <Eye className="h-4 w-4" />
                        </Link>
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        title="Edit Doctor Profile"
                        onClick={() => setSelectedDoctorForEdit(doctor)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      {(isSuperAdmin || clinicId || canResetPassword) && (
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Reset Password"
                          onClick={() => {
                            setSelectedDoctorForReset({
                              user_id: doctor.user_id,
                              full_name: doctor.profiles?.full_name || 'Unnamed Doctor',
                              email: doctor.profiles?.email || '',
                            });
                            setResetPasswordOpen(true);
                          }}
                        >
                          <KeyRound className="h-4 w-4" />
                        </Button>
                      )}
                      {(isSuperAdmin || clinicId || canResetPassword) && (
                        <Button
                          variant="ghost"
                          size="sm"
                          title={doctor.is_verified ? "Revoke Verification / Deactivate" : "Verify Doctor"}
                          onClick={() => handleToggleVerification(doctor)}
                        >
                          {doctor.is_verified ? (
                            <Ban className="h-4 w-4 text-amber-600" />
                          ) : (
                            <CheckCircle className="h-4 w-4 text-emerald-600" />
                          )}
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {!doctors?.length && (
            <div className="text-center py-8 text-muted-foreground">
              No doctors found matching your search criteria.
            </div>
          )}

          {doctors?.length > 0 && (
            <DataPagination
              currentPage={currentPage}
              totalItems={totalDoctors}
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

      {/* Add Doctor Dialog */}
      <AddDoctorDialog
        open={isAddDoctorOpen}
        onOpenChange={setIsAddDoctorOpen}
        preselectedClinicId={clinicId}
      />

      {/* Edit Doctor Profile Dialog */}
      {selectedDoctorForEdit && (
        <DoctorProfileEditor
          open={!!selectedDoctorForEdit}
          onOpenChange={(open) => {
            if (!open) setSelectedDoctorForEdit(null);
          }}
          doctor={selectedDoctorForEdit}
          onSuccess={() => {
            refetch();
            setSelectedDoctorForEdit(null);
          }}
        />
      )}

      {/* Reset Password Dialog */}
      <ResetUserPasswordDialog
        open={resetPasswordOpen}
        onOpenChange={setResetPasswordOpen}
        user={selectedDoctorForReset}
        userType="Doctor"
      />
    </div>
  );
}

export default DoctorManagementModule;
