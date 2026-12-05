import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { 
  Users, Search, Building2, UserCog, Plus, Monitor, 
  KeyRound, Upload, Edit, Shield, Loader2 
} from 'lucide-react';
import { getRoleBadgeVariant, getRoleLabel } from '@/staff/utils/permissions';
import { DataPagination } from '@/components/ui/data-pagination';
import { toast } from 'sonner';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import { extractFunctionError } from '@/lib/supabaseFunctionError';
import { AddStaffDialog } from '@/admin/components/AddStaffDialog';
import { AddBranchDialog } from '@/admin/components/AddBranchDialog';
import { AddKioskDialog } from '@/admin/components/AddKioskDialog';
import { EditStaffDialog } from '@/admin/components/EditStaffDialog';
import { EditBranchDialog } from '@/admin/components/EditBranchDialog';
import { EditKioskDialog } from '@/admin/components/EditKioskDialog';
import { DeviceDetailsDialog } from '@/admin/components/DeviceDetailsDialog';
import StaffAvailabilityDialog, { type AvailabilityRow } from '@/clinic-admin/components/workforce/StaffAvailabilityDialog';
import { CalendarClock } from 'lucide-react';
import { DeviceAuditLogDialog } from '@/admin/components/DeviceAuditLogDialog';
import { ResetPasswordDialog } from '@/admin/components/ResetPasswordDialog';
import { CredentialsModal } from '@/components/modals/CredentialsModal';
import { BulkUploadDialog, ColumnMapping, ValidationResult } from '@/components/bulk-upload';
import { StaffPermissionsMatrix } from '@/clinic-admin/components/staff/StaffPermissionsMatrix';
import { StaffSalaryTab } from '@/clinic-admin/components/staff/StaffSalaryTab';
import { StaffDetailDrawer } from '@/clinic-admin/components/staff/StaffDetailDrawer';
import { StaffCredentialsDialog } from '@/clinic-admin/components/staff/StaffCredentialsDialog';
import { ALL_STAFF_ROLES, STAFF_ROLE_BADGE_COLORS, StaffRole, staffRoleLabel } from '@/config/roleConfig';

const BULK_COLUMNS: ColumnMapping[] = [
  { templateColumn: 'Full Name', required: true },
  { templateColumn: 'Email', required: true },
  { templateColumn: 'Phone', required: false },
  { templateColumn: 'Role', required: true, description: 'manager, branch_admin, receptionist, nurse, technician, etc.' },
  { templateColumn: 'Branch Name', required: true, description: 'Must match an existing branch' },
];

export interface StaffManagementModuleProps {
  clinicId?: string;
  isSuperAdmin?: boolean;
  selectedBranchId?: string;
}

export function StaffManagementModule({
  clinicId,
  isSuperAdmin = false,
  selectedBranchId: externalBranchId
}: StaffManagementModuleProps) {
  const queryClient = useQueryClient();
  // Common states
  const { searchInput, setSearchInput, debouncedValue: searchQuery } = useDebouncedSearch(300);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedBranchId, setSelectedBranchId] = useState<string>(externalBranchId || '');

  // Super-admin states
  const [isAddStaffOpen, setIsAddStaffOpen] = useState(false);
  const [isAddBranchOpen, setIsAddBranchOpen] = useState(false);
  const [isAddKioskOpen, setIsAddKioskOpen] = useState(false);
  const [editStaff, setEditStaff] = useState<any>(null);
  const [editBranch, setEditBranch] = useState<any>(null);
  const [editKiosk, setEditKiosk] = useState<any>(null);
  const [selectedDevice, setSelectedDevice] = useState<any>(null);
  const [isDeviceDetailsOpen, setIsDeviceDetailsOpen] = useState(false);
  const [deviceAuditLogId, setDeviceAuditLogId] = useState<string | null>(null);
  const [isAuditLogOpen, setIsAuditLogOpen] = useState(false);
  const [resetPasswordStaff, setResetPasswordStaff] = useState<any>(null);
  const [isResetPasswordOpen, setIsResetPasswordOpen] = useState(false);

  // Clinic-admin states
  const [showAddStaffClinic, setShowAddStaffClinic] = useState(false);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [selectedStaffForDetail, setSelectedStaffForDetail] = useState<any>(null);
  const [scheduleStaff, setScheduleStaff] = useState<any>(null);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);
  const [credentialsStaff, setCredentialsStaff] = useState<any>(null);
  const [showStaffCredentialsDialog, setShowStaffCredentialsDialog] = useState(false);
  const [createdCredentials, setCreatedCredentials] = useState<{ email: string; password: string; name: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newStaff, setNewStaff] = useState({
    full_name: '',
    email: '',
    phone: '',
    staff_role: 'front_desk' as StaffRole,
    branch_id: ''
  });

  useEffect(() => {
    if (externalBranchId !== undefined) {
      setSelectedBranchId(externalBranchId);
    }
  }, [externalBranchId]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedBranchId]);

  // Fetch branches
  const { data: branches = [] } = useQuery({
    queryKey: ['staff-management-branches', clinicId],
    queryFn: async () => {
      let query = supabase
        .from('clinic_branches')
        .select(`
          id,
          branch_name,
          branch_code,
          doctor:profiles!clinic_branches_doctor_id_fkey(full_name, email)
        `)
        .order('created_at', { ascending: false });

      if (clinicId) {
        query = query.eq('clinic_id', clinicId).eq('is_active', true);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    }
  });

  // Fetch staff query
  const { data: staffData = [], isLoading, isFetching, refetch: refetchStaff } = useQuery({
    queryKey: ['staff-management-list', clinicId, selectedBranchId, searchQuery],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      let query = supabase
        .from('branch_staff')
        .select(`
          *,
          branch:clinic_branches(id, branch_name, branch_code),
          doctor:profiles!branch_staff_doctor_id_fkey(full_name, email)
        `)
        .order('created_at', { ascending: false });

      if (clinicId) {
        query = query.eq('clinic_id', clinicId);
      }

      if (selectedBranchId) {
        query = query.eq('branch_id', selectedBranchId);
      }

      if (searchQuery.trim()) {
        query = query.or(`full_name.ilike.%${searchQuery}%,email.ilike.%${searchQuery}%`);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    }
  });

  // Fetch stats
  const { data: scheduleRows = [], isSuccess: scheduleOk, isFetching: scheduleFetching } = useQuery({
    queryKey: ['staff-availability-schedule', scheduleStaff?.id],
    enabled: !!scheduleStaff?.id,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('staff_availability')
        .select('staff_id, day_of_week, is_available, start_time, end_time')
        .eq('staff_id', scheduleStaff.id);
      if (error) throw error;
      return (data || []) as AvailabilityRow[];
    },
  });

  const { data: stats } = useQuery({
    queryKey: ['staff-management-stats', clinicId],
    queryFn: async () => {
      let query = supabase.from('branch_staff').select('staff_role, is_active');
      if (clinicId) {
        query = query.eq('clinic_id', clinicId);
      }
      const { data, error } = await query;
      if (error) throw error;

      const total = data.length;
      const active = data.filter(s => s.is_active).length;
      return { total, active };
    }
  });

  // Super Admin specific: fetch kiosks
  const { data: kiosksData = [] } = useQuery({
    queryKey: ['admin-kiosks-list'],
    enabled: isSuperAdmin,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('kiosk_devices')
        .select(`
          *,
          branch:clinic_branches(branch_name, branch_code),
          doctor:profiles!kiosk_devices_doctor_id_fkey(full_name, email)
        `)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    }
  });

  // Toggle active
  const handleToggleActive = async (staffId: string, isActive: boolean) => {
    try {
      const { error } = await supabase
        .from('branch_staff')
        .update({ is_active: isActive })
        .eq('id', staffId);

      if (error) throw error;
      toast.success(isActive ? 'Staff activated' : 'Staff deactivated');
      refetchStaff();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update staff status');
    }
  };

  // Add staff for Clinic Admin
  const handleAddStaffClinic = async () => {
    if (!clinicId || !newStaff.full_name || !newStaff.email || !newStaff.branch_id) {
      toast.error('Please fill all required fields');
      return;
    }

    const normalizedEmail = newStaff.email.trim().toLowerCase();

    setIsSubmitting(true);
    try {
      // 1. Pre-check email uniqueness
      const { data: checkRes, error: checkErr } = await (supabase.rpc as any)('check_email_available', {
        p_email: normalizedEmail,
      });

      if (!checkErr && checkRes && !checkRes.available) {
        throw new Error(checkRes.reason || 'An account with this email already exists. Every individual must have their own unique email ID.');
      }

      // 2. Direct branch_staff check
      const { data: existingStaff } = await supabase
        .from('branch_staff')
        .select('id')
        .ilike('email', normalizedEmail)
        .maybeSingle();

      if (existingStaff) {
        throw new Error('A staff member with this email address already exists. Every individual must have their own unique email ID.');
      }

      const { data: response, error } = await supabase.functions.invoke('register-branch-staff', {
        body: {
          branch_id: newStaff.branch_id,
          clinic_id: clinicId,
          email: normalizedEmail,
          full_name: newStaff.full_name,
          staff_role: newStaff.staff_role,
          phone: newStaff.phone || null,
        },
      });

      if (error) {
        const errorMsg = await extractFunctionError(error);
        throw new Error(errorMsg);
      }
      if (response?.error) throw new Error(response.error);

      setCreatedCredentials({
        email: normalizedEmail,
        password: response.temporary_password,
        name: newStaff.full_name,
      });

      setShowAddStaffClinic(false);
      setNewStaff({
        full_name: '',
        email: '',
        phone: '',
        staff_role: 'front_desk',
        branch_id: ''
      });
      refetchStaff();
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-user-stats'] });
      toast.success('Staff member created successfully');
    } catch (error: any) {
      toast.error(error.message || 'Failed to add staff');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Pagination calculation
  const totalItems = staffData.length;
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = startIndex + pageSize;
  const paginatedStaff = staffData.slice(startIndex, endIndex);

  // -------------------------------------------------------------
  // SUPER ADMIN VIEW
  // -------------------------------------------------------------
  if (isSuperAdmin) {
    return (
      <div className="w-full space-y-6">
        {/* Statistics */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Staff</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.total || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Staff</CardTitle>
              <UserCog className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.active || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Branches</CardTitle>
              <Building2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{branches.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Kiosks</CardTitle>
              <Monitor className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{kiosksData.length}</div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="staff" className="space-y-4">
          <TabsList>
            <TabsTrigger value="staff">Staff Members</TabsTrigger>
            <TabsTrigger value="branches">Branches</TabsTrigger>
            <TabsTrigger value="kiosks">Kiosks</TabsTrigger>
          </TabsList>

          <TabsContent value="staff" className="space-y-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Staff Directory</CardTitle>
                  <CardDescription>Manage all staff across branches</CardDescription>
                </div>
                <Button onClick={() => setIsAddStaffOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Staff
                </Button>
              </CardHeader>
              <CardContent>
                <div className="flex items-center space-x-2 mb-4">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search staff by name or email..."
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      className="pl-10 pr-10"
                    />
                    {isFetching && (
                      <Loader2 className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
                    )}
                  </div>
                </div>

                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Staff Member</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Branch</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading && paginatedStaff.length === 0 ? (
                      [1, 2, 3, 4, 5].map((i) => (
                        <TableRow key={i}>
                          <TableCell colSpan={5} className="h-14">
                            <Skeleton className="h-6 w-full" />
                          </TableCell>
                        </TableRow>
                      ))
                    ) : paginatedStaff.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                          No staff members found
                        </TableCell>
                      </TableRow>
                    ) : paginatedStaff.map((member) => (
                      <TableRow key={member.id}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{member.full_name}</div>
                            <div className="text-sm text-muted-foreground">{member.email}</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={getRoleBadgeVariant(member.staff_role as StaffRole)}>
                            {getRoleLabel(member.staff_role as StaffRole)}
                          </Badge>
                        </TableCell>
                        <TableCell>{member.branch?.branch_name || 'Unassigned'}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={member.is_active}
                              onCheckedChange={(checked) => handleToggleActive(member.id, checked)}
                            />
                            <span className="text-xs text-muted-foreground">
                              {member.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Button variant="ghost" size="sm" title="Edit Staff" onClick={() => setEditStaff(member)}>
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="sm"
                              title="Reset Password"
                              onClick={() => {
                                setResetPasswordStaff(member);
                                setIsResetPasswordOpen(true);
                              }}
                            >
                              <KeyRound className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                {totalItems > 0 && (
                  <div className="mt-4">
                    <DataPagination
                      currentPage={currentPage}
                      totalItems={totalItems}
                      pageSize={pageSize}
                      onPageChange={setCurrentPage}
                      onPageSizeChange={(size) => {
                        setPageSize(size);
                        setCurrentPage(1);
                      }}
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="branches" className="space-y-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Branches</CardTitle>
                  <CardDescription>Manage all physical branches</CardDescription>
                </div>
                <Button onClick={() => setIsAddBranchOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Branch
                </Button>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Branch Name</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead>Doctor</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {branches.map((b: any) => (
                      <TableRow key={b.id}>
                        <TableCell className="font-medium">{b.branch_name}</TableCell>
                        <TableCell><code>{b.branch_code}</code></TableCell>
                        <TableCell>{b.doctor?.full_name || 'None'}</TableCell>
                        <TableCell>
                          <Button variant="ghost" size="sm" onClick={() => setEditBranch(b)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="kiosks" className="space-y-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Kiosk Hardware</CardTitle>
                  <CardDescription>Kiosk device configurations and status</CardDescription>
                </div>
                <Button onClick={() => setIsAddKioskOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Kiosk
                </Button>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Device</TableHead>
                      <TableHead>Branch</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {kiosksData.map((k: any) => (
                      <TableRow key={k.id}>
                        <TableCell className="font-medium">{k.device_name}</TableCell>
                        <TableCell>{k.branch?.branch_name || 'None'}</TableCell>
                        <TableCell><Badge>{k.status || 'Active'}</Badge></TableCell>
                        <TableCell>
                          <Button variant="ghost" size="sm" onClick={() => setEditKiosk(k)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Super admin dialogs */}
        <AddStaffDialog open={isAddStaffOpen} onOpenChange={setIsAddStaffOpen} />
        <AddBranchDialog open={isAddBranchOpen} onOpenChange={setIsAddBranchOpen} />
        <AddKioskDialog open={isAddKioskOpen} onOpenChange={setIsAddKioskOpen} />
        {editStaff && <EditStaffDialog open={!!editStaff} onOpenChange={() => setEditStaff(null)} staff={editStaff} />}
        {editBranch && <EditBranchDialog open={!!editBranch} onOpenChange={() => setEditBranch(null)} branch={editBranch} />}
        {editKiosk && <EditKioskDialog open={!!editKiosk} onOpenChange={() => setEditKiosk(null)} kiosk={editKiosk} />}
        {resetPasswordStaff && (
          <ResetPasswordDialog
            open={isResetPasswordOpen}
            onOpenChange={setIsResetPasswordOpen}
            staffMember={resetPasswordStaff}
          />
        )}
      </div>
    );
  }

  // -------------------------------------------------------------
  // CLINIC ADMIN VIEW (Tenant-Scoped)
  // -------------------------------------------------------------
  return (
    <div className="w-full space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search staff..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9 pr-9"
            />
            {isFetching && (
              <Loader2 className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
            )}
          </div>
          {branches.length > 1 && (
            <Select value={selectedBranchId} onValueChange={setSelectedBranchId}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="All Branches" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Branches</SelectItem>
                {branches.map(b => (
                  <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setShowBulkUpload(true)}>
            <Upload className="h-4 w-4 mr-2" />
            Bulk Import
          </Button>
          <Button onClick={() => setShowAddStaffClinic(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Add Staff
          </Button>
        </div>
      </div>

      <Tabs defaultValue="directory" className="space-y-4">
        <TabsList>
          <TabsTrigger value="directory">Staff Directory ({totalItems})</TabsTrigger>
          <TabsTrigger value="permissions">Permissions Matrix</TabsTrigger>
          <TabsTrigger value="salary">Salary & Payroll</TabsTrigger>
        </TabsList>

        <TabsContent value="directory" className="space-y-4">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Staff Member</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Branch</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading && paginatedStaff.length === 0 ? (
                    [1, 2, 3, 4, 5].map((i) => (
                      <TableRow key={i}>
                        <TableCell colSpan={5} className="h-14">
                          <Skeleton className="h-6 w-full" />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : paginatedStaff.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                        No staff members found
                      </TableCell>
                    </TableRow>
                  ) : paginatedStaff.map((member) => (
                    <TableRow key={member.id}>
                      <TableCell>
                        <div 
                          className="cursor-pointer hover:underline"
                          onClick={() => {
                            setSelectedStaffForDetail(member);
                            setIsDetailDrawerOpen(true);
                          }}
                        >
                          <div className="font-medium">{member.full_name}</div>
                          <div className="text-xs text-muted-foreground">{member.email} {member.phone ? `• ${member.phone}` : ''}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={STAFF_ROLE_BADGE_COLORS[member.staff_role as StaffRole] || 'bg-gray-100 text-gray-700'}>
                          {staffRoleLabel(member.staff_role)}
                        </Badge>
                      </TableCell>
                      <TableCell>{member.branch?.branch_name || 'Unassigned'}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={member.is_active}
                            onCheckedChange={(checked) => handleToggleActive(member.id, checked)}
                          />
                          <span className="text-xs text-muted-foreground">
                            {member.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            title="View Credentials"
                            onClick={() => {
                              setCredentialsStaff(member);
                              setShowStaffCredentialsDialog(true);
                            }}
                          >
                            <KeyRound className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            title="Edit Details"
                            onClick={() => {
                              setSelectedStaffForDetail(member);
                              setIsDetailDrawerOpen(true);
                            }}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            title="Weekly schedule"
                            onClick={() => setScheduleStaff(member)}
                          >
                            <CalendarClock className="h-4 w-4" />
                            <span className="ml-1 hidden sm:inline">Schedule</span>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {totalItems > pageSize && (
            <DataPagination
              currentPage={currentPage}
              totalItems={totalItems}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setCurrentPage(1);
              }}
            />
          )}
        </TabsContent>

        <TabsContent value="permissions">
          <StaffPermissionsMatrix />
        </TabsContent>

        <TabsContent value="salary">
          <StaffSalaryTab clinicId={clinicId || ''} />
        </TabsContent>
      </Tabs>

      {/* Add Staff Dialog for Clinic */}
      <Dialog open={showAddStaffClinic} onOpenChange={setShowAddStaffClinic}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Staff Member</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Full Name *</Label>
              <Input
                value={newStaff.full_name}
                onChange={(e) => setNewStaff({ ...newStaff, full_name: e.target.value })}
                placeholder="Enter full name"
              />
            </div>
            <div>
              <Label>Email *</Label>
              <Input
                type="email"
                value={newStaff.email}
                onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })}
                placeholder="Enter email address"
              />
            </div>
            <div>
              <Label>Phone</Label>
              <Input
                value={newStaff.phone}
                onChange={(e) => setNewStaff({ ...newStaff, phone: e.target.value })}
                placeholder="Enter phone number"
              />
            </div>
            <div>
              <Label>Role *</Label>
              <Select
                value={newStaff.staff_role}
                onValueChange={(v) => setNewStaff({ ...newStaff, staff_role: v as StaffRole })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ALL_STAFF_ROLES.map(role => (
                    <SelectItem key={role} value={role}>{staffRoleLabel(role)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Branch *</Label>
              <Select
                value={newStaff.branch_id}
                onValueChange={(v) => setNewStaff({ ...newStaff, branch_id: v })}
              >
                <SelectTrigger><SelectValue placeholder="Select Branch" /></SelectTrigger>
                <SelectContent>
                  {branches.map((b: any) => (
                    <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button className="w-full mt-2" onClick={handleAddStaffClinic} disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}
              Create Staff Account
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Staff Detail Drawer */}
      {selectedStaffForDetail && (
        <StaffDetailDrawer
          staff={isDetailDrawerOpen ? selectedStaffForDetail : null}
          clinicId={clinicId || ''}
          onOpenChange={setIsDetailDrawerOpen}
        />
      )}

      {/* Staff Credentials Dialog */}
      {credentialsStaff && (
        <StaffCredentialsDialog
          open={showStaffCredentialsDialog}
          onClose={() => setShowStaffCredentialsDialog(false)}
          staff={credentialsStaff}
          clinicId={clinicId || ''}
          branches={(branches || []) as any}
          onSaved={refetchStaff}
        />
      )}

      {/* Created Credentials Modal */}
      {createdCredentials && (
        <CredentialsModal
          open={!!createdCredentials}
          onClose={() => setCreatedCredentials(null)}
          email={createdCredentials.email}
          password={createdCredentials.password}
          userName={createdCredentials.name}
          userType="staff"
        />
      )}

      {scheduleStaff && scheduleOk && !scheduleFetching && (
        <StaffAvailabilityDialog
          key={scheduleStaff.id}
          clinicId={clinicId || ''}
          branchId={scheduleStaff.branch_id || ''}
          staffId={scheduleStaff.id}
          staffName={scheduleStaff.full_name}
          rows={scheduleRows}
          onClose={() => setScheduleStaff(null)}
          onSaved={() => {
            queryClient.invalidateQueries({ queryKey: ['staff-availability-schedule', scheduleStaff.id] });
            queryClient.invalidateQueries({ queryKey: ['staff-availability'] });
            setScheduleStaff(null);
          }}
        />
      )}
    </div>
  );
}
