import { useState, useEffect } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { DataPagination } from '@/components/ui/data-pagination';
import { Users, Search, Eye, Ban, CheckCircle, RotateCcw, UserCheck, Stethoscope, UserCog, KeyRound, Download, X, Pencil, Trash2, Loader2 } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { ResetUserPasswordDialog } from '../components/ResetUserPasswordDialog';
import { EditUserModal } from '../components/EditUserModal';
import { DeleteUserDialog } from '../components/DeleteUserDialog';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import { toast } from 'sonner';

const UserManagement = () => {
  const { isSuperAdmin, isDeploymentOfficer } = useAdminAuth();
  const { searchInput, setSearchInput, debouncedValue: searchQuery } = useDebouncedSearch(300);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [filterType, setFilterType] = useState<'all' | 'patients' | 'doctors' | 'staff'>('all');
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false);
  const [selectedUserForReset, setSelectedUserForReset] = useState<{ user_id: string; full_name: string; email: string } | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedUserForEdit, setSelectedUserForEdit] = useState<any>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedUserForDelete, setSelectedUserForDelete] = useState<any>(null);

  // Reset to page 1 when search query or filter changes
  useEffect(() => {
    setCurrentPage(1);
    setSelectedIds([]);
  }, [searchQuery, filterType]);

  const { data: usersData, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['admin-users', searchQuery, currentPage, pageSize, filterType],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const from = (currentPage - 1) * pageSize;
      const to = from + pageSize - 1;

      // When filtering by staff or patients, retrieve staff IDs from branch_staff
      let staffIds: string[] = [];
      if (filterType === 'staff' || filterType === 'patients') {
        const { data: staffList } = await supabase.from('branch_staff').select('user_id');
        staffIds = Array.from(new Set((staffList || []).map((s: any) => s.user_id).filter(Boolean)));
      }

      const countMode = (searchQuery.trim() || filterType !== 'all') ? 'exact' : 'planned';

      let query = supabase
        .from('profiles')
        .select(`
          id,
          email,
          full_name,
          phone,
          user_role,
          is_suspended,
          profile_completed,
          created_at,
          updated_at
        `, { count: countMode as any })
        .order('created_at', { ascending: false })
        .range(from, to);

      // Apply filter type
      if (filterType === 'patients') {
        query = query.or('user_role.eq.individual_user,user_role.is.null');
        if (staffIds.length > 0) {
          query = query.not('id', 'in', `(${staffIds.join(',')})`);
        }
      } else if (filterType === 'doctors') {
        query = query.eq('user_role', 'doctor');
      } else if (filterType === 'staff') {
        if (staffIds.length === 0) {
          return { users: [], total: 0 };
        }
        query = query.in('id', staffIds);
      }

      if (searchQuery.trim()) {
        query = query.or(`email.ilike.%${searchQuery}%,full_name.ilike.%${searchQuery}%`);
      }

      const { data, error, count } = await query;
      if (error) throw error;

      // Enhance users with staff_role if they are branch staff
      const pageUserIds = (data || []).map((u) => u.id);
      const staffRoleMap = new Map<string, string>();
      if (pageUserIds.length > 0) {
        const { data: staffRoles } = await supabase
          .from('branch_staff')
          .select('user_id, staff_role')
          .in('user_id', pageUserIds);
        if (staffRoles) {
          staffRoles.forEach((s) => {
            if (s.user_id && s.staff_role) {
              staffRoleMap.set(s.user_id, s.staff_role);
            }
          });
        }
      }

      const enrichedUsers = (data || []).map((u) => ({
        ...u,
        staff_role: staffRoleMap.get(u.id) || null,
        is_staff: staffRoleMap.has(u.id) || (u.user_role as any) === 'staff',
      }));

      return { users: enrichedUsers, total: count || 0 };
    }
  });

  const handleToggleSuspendUser = async (userId: string, suspend: boolean) => {
    try {
      const { error: rpcErr } = await (supabase.rpc as any)('admin_toggle_user_suspension', {
        p_user_id: userId,
        p_suspend: suspend,
      });

      if (rpcErr) {
        console.warn('RPC admin_toggle_user_suspension failed, falling back to direct updates:', rpcErr);
        const { error: updErr } = await supabase
          .from('profiles')
          .update({ is_suspended: suspend, updated_at: new Date().toISOString() })
          .eq('id', userId);

        await supabase
          .from('doctor_profiles')
          .update({ is_verified: !suspend, updated_at: new Date().toISOString() })
          .eq('user_id', userId);

        await supabase
          .from('branch_staff')
          .update({ is_active: !suspend, updated_at: new Date().toISOString() })
          .eq('user_id', userId);

        if (updErr && updErr.code !== '42703') throw updErr;
      }
      toast.success(suspend ? 'User suspended successfully' : 'User reactivated successfully');
      refetch();
    } catch (err: any) {
      console.error('Error toggling suspend:', err);
      toast.error(err.message || 'Failed to update user status');
    }
  };

  const users = usersData?.users || [];
  const totalUsers = usersData?.total || 0;

  const { data: userStats } = useQuery({
    queryKey: ['admin-user-stats'],
    queryFn: async () => {
      const { data: s } = await (supabase as any).rpc('get_admin_user_stats');
      const stats = (s || {}) as Record<string, number>;
      const total = stats.total || 0;
      const active = stats.completed || 0;
      const doctors = stats.doctors || 0;
      const staffCount = stats.staff || 0;
      const patients = Math.max(0, total - doctors - staffCount);

      return {
        total,
        active,
        doctors,
        staff: staffCount,
        patients
      };
    }
  });

  const toggleRow = (id: string, checked: boolean) =>
    setSelectedIds((prev) => (checked ? [...prev, id] : prev.filter((v) => v !== id)));

  const allOnPageSelected = users.length > 0 && users.every((u) => selectedIds.includes(u.id));

  const toggleAllOnPage = (checked: boolean) =>
    setSelectedIds((prev) =>
      checked
        ? Array.from(new Set([...prev, ...users.map((u) => u.id)]))
        : prev.filter((id) => !users.some((u) => u.id === id))
    );

  const exportSelectedCsv = () => {
    const rows = users.filter((u) => selectedIds.includes(u.id));
    const headers = ['Name', 'Email', 'Role', 'Status', 'Joined'];
    const escape = (value: unknown) => {
      const str = String(value ?? '');
      return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };
    const csv = [
      headers.join(','),
      ...rows.map((u) =>
        [
          u.full_name || 'Unnamed User',
          u.email || '',
          (u as any).is_staff ? `Staff (${(u as any).staff_role || 'Staff'})` : (u.user_role || 'individual_user'),
          u.profile_completed ? 'Active' : 'Incomplete',
          new Date(u.created_at).toLocaleDateString(),
        ]
          .map(escape)
          .join(',')
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `medikno-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getUserRoleBadge = (user: any) => {
    if (user.is_staff || user.user_role === 'staff' || user.staff_role) {
      const formattedRole = user.staff_role
        ? user.staff_role.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())
        : 'Staff';
      return (
        <Badge variant="outline" className="text-purple-700 bg-purple-50 border-purple-300 font-medium">
          Staff{user.staff_role ? ` • ${formattedRole}` : ''}
        </Badge>
      );
    }
    switch (user.user_role) {
      case 'doctor':
        return <Badge variant="default" className="bg-blue-600 hover:bg-blue-700">Doctor</Badge>;
      case 'admin':
        return <Badge variant="destructive">Admin</Badge>;
      default:
        return <Badge variant="secondary">User</Badge>;
    }
  };

  const getStatusBadge = (profileCompleted: boolean, isSuspended?: boolean) => {
    if (isSuspended) {
      return (
        <Badge variant="destructive">Suspended</Badge>
      );
    }
    return profileCompleted ? (
      <Badge variant="outline" className="text-green-600 border-green-300">Active</Badge>
    ) : (
      <Badge variant="outline" className="text-yellow-600 border-yellow-300">Incomplete</Badge>
    );
  };

  return (
    <div className="space-y-6">

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 lg:gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Users</p>
                <p className="text-2xl font-bold">{userStats?.total || 0}</p>
              </div>
              <Users className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Active Patients</p>
                <p className="text-2xl font-bold">{userStats?.patients || 0}</p>
              </div>
              <UserCheck className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Doctors</p>
                <p className="text-2xl font-bold">{userStats?.doctors || 0}</p>
              </div>
              <Stethoscope className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Staff</p>
                <p className="text-2xl font-bold">{userStats?.staff || 0}</p>
              </div>
              <UserCog className="h-8 w-8 text-purple-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Active Users</p>
                <p className="text-2xl font-bold">{userStats?.active || 0}</p>
              </div>
              <Users className="h-8 w-8 text-amber-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filters */}
      <Card>
        <CardHeader>
          <CardTitle>User Directory</CardTitle>
          <CardDescription>Manage and monitor user accounts</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4 mb-6">
            <Tabs value={filterType} onValueChange={(v) => setFilterType(v as any)}>
              <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-4 lg:grid-cols-4">
                <TabsTrigger value="all">All Users ({userStats?.total || 0})</TabsTrigger>
                <TabsTrigger value="patients">Patients ({userStats?.patients || 0})</TabsTrigger>
                <TabsTrigger value="doctors">Doctors ({userStats?.doctors || 0})</TabsTrigger>
                <TabsTrigger value="staff">Staff ({userStats?.staff || 0})</TabsTrigger>
              </TabsList>
            </Tabs>
            
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search users by email or name..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="pl-10 pr-10"
              />
              {isFetching && (
                <Loader2 className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
              )}
            </div>
          </div>

          {selectedIds.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/50 px-4 py-2">
              <span className="text-sm font-medium">{selectedIds.length} selected</span>
              <Button size="sm" variant="outline" onClick={exportSelectedCsv}>
                <Download className="h-4 w-4 mr-1.5" /> Export CSV
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>
                <X className="h-4 w-4 mr-1.5" /> Clear
              </Button>
            </div>
          )}

          {/* Users Table */}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox
                    checked={allOnPageSelected}
                    onCheckedChange={(v) => toggleAllOnPage(Boolean(v))}
                    aria-label="Select all users on this page"
                  />
                </TableHead>
                <TableHead>User</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && users.length === 0 ? (
                [...Array(5)].map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={6} className="h-14">
                      <div className="animate-pulse h-6 bg-muted rounded w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    No users found
                  </TableCell>
                </TableRow>
              ) : users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>
                    <Checkbox
                      checked={selectedIds.includes(user.id)}
                      onCheckedChange={(v) => toggleRow(user.id, Boolean(v))}
                      aria-label={`Select ${user.full_name || user.email || 'user'}`}
                    />
                  </TableCell>
                  <TableCell>
                    <div>
                      <div className="font-medium">{user.full_name || 'Unnamed User'}</div>
                      <div className="text-sm text-muted-foreground">{user.email}</div>
                    </div>
                  </TableCell>
                  <TableCell>{getUserRoleBadge(user)}</TableCell>
                  <TableCell>{getStatusBadge(user.profile_completed, (user as any).is_suspended)}</TableCell>
                  <TableCell>
                    {new Date(user.created_at).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-1">
                      <Button variant="ghost" size="sm" asChild title="View Details">
                        <Link to={`/admin/users/${user.id}`}>
                          <Eye className="h-4 w-4" />
                        </Link>
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        title={(user as any).is_suspended ? 'Reactivate User' : 'Suspend User'}
                        onClick={() => handleToggleSuspendUser(user.id, !(user as any).is_suspended)}
                        className={(user as any).is_suspended ? 'text-emerald-600 hover:text-emerald-700' : 'text-amber-600 hover:text-amber-700'}
                      >
                        {(user as any).is_suspended ? <CheckCircle className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        title="Edit User"
                        onClick={() => {
                          setSelectedUserForEdit(user);
                          setEditModalOpen(true);
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        title="Delete User"
                        className="text-destructive hover:text-destructive"
                        onClick={() => {
                          setSelectedUserForDelete(user);
                          setDeleteDialogOpen(true);
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                      {(isSuperAdmin || isDeploymentOfficer) && (
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Reset Password"
                          onClick={() => {
                            setSelectedUserForReset({
                              user_id: user.id,
                              full_name: user.full_name || 'Unnamed User',
                              email: user.email || '',
                            });
                            setResetPasswordOpen(true);
                          }}
                        >
                          <KeyRound className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {!users?.length && (
            <div className="text-center py-8 text-muted-foreground">
              No users found matching your search criteria.
            </div>
          )}

          {users?.length > 0 && (
            <DataPagination
              currentPage={currentPage}
              totalItems={totalUsers}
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

      {/* Reset Password Dialog */}
      <ResetUserPasswordDialog
        open={resetPasswordOpen}
        onOpenChange={setResetPasswordOpen}
        user={selectedUserForReset}
        userType="User"
      />

      {/* Edit User Modal */}
      <EditUserModal
        open={editModalOpen}
        onOpenChange={setEditModalOpen}
        user={selectedUserForEdit}
        onSuccess={() => refetch()}
      />

      {/* Delete User Dialog */}
      <DeleteUserDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        user={selectedUserForDelete}
        onSuccess={() => refetch()}
      />
    </div>
  );
};

export default UserManagement;