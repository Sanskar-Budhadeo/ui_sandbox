import { useState, useEffect } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { DataPagination } from '@/components/ui/data-pagination';
import { Plus, Search, ShieldCheck, Users, UserCog, Eye, KeyRound, Loader2 } from 'lucide-react';
import { AdminUserEditor } from '@/admin/components/AdminUserEditor';
import { AdminUserDeleteDialog } from '@/admin/components/AdminUserDeleteDialog';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import type { AdminUser } from '@/types/admin';
import { format } from 'date-fns';
import { ResetUserPasswordDialog } from '@/admin/components/ResetUserPasswordDialog';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';

export const AdminUserManagement = () => {
  const { user } = useAdminAuth();
  const { searchInput, setSearchInput, debouncedValue: searchQuery } = useDebouncedSearch(300);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [selectedAdmin, setSelectedAdmin] = useState<AdminUser | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [adminToDelete, setAdminToDelete] = useState<AdminUser | null>(null);
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false);
  const [selectedAdminForReset, setSelectedAdminForReset] = useState<{ user_id: string; full_name: string; email: string } | null>(null);

  // Reset to page 1 when search query changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const { data: adminUsersData, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['admin-users', searchQuery, currentPage, pageSize],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const from = (currentPage - 1) * pageSize;
      const to = from + pageSize - 1;

      // First fetch all admin users with profiles
      const { data: allData, error: allError } = await supabase
        .from('admin_users')
        .select(`
          *,
          profiles!admin_users_user_id_fkey(email, full_name),
          creator:profiles!admin_users_created_by_fkey(email, full_name)
        `)
        .order('created_at', { ascending: false });

      if (allError) throw allError;

      let filteredData = allData as AdminUser[];

      // Apply search filter
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        filteredData = filteredData.filter(admin => {
          const email = admin.profiles?.email?.toLowerCase() || '';
          const name = admin.profiles?.full_name?.toLowerCase() || '';
          return email.includes(query) || name.includes(query);
        });
      }

      // Apply pagination
      const paginatedData = filteredData.slice(from, to + 1);

      return { adminUsers: paginatedData, total: filteredData.length };
    },
  });

  const adminUsers = adminUsersData?.adminUsers || [];
  const totalAdmins = adminUsersData?.total || 0;

  const filteredAdmins = adminUsers;

  const { data: stats } = useQuery({
    queryKey: ['admin-user-stats'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('admin_users')
        .select('role');
      
      if (error) throw error;
      
      return {
        total: data?.length || 0,
        superAdmins: data?.filter(a => a.role === 'super_admin').length || 0,
        admins: data?.filter(a => a.role === 'admin').length || 0,
        analysts: data?.filter(a => a.role === 'analyst').length || 0,
      };
    },
  });

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case 'super_admin':
        return { variant: 'destructive' as const, label: 'Super Admin' };
      case 'admin':
        return { variant: 'default' as const, label: 'Admin' };
      case 'analyst':
        return { variant: 'secondary' as const, label: 'Analyst' };
      default:
        return { variant: 'secondary' as const, label: role };
    }
  };

  const handleEdit = (admin: AdminUser) => {
    setSelectedAdmin(admin);
    setIsEditorOpen(true);
  };

  const handleAdd = () => {
    setSelectedAdmin(null);
    setIsEditorOpen(true);
  };

  const handleDelete = (admin: AdminUser) => {
    setAdminToDelete(admin);
    setIsDeleteDialogOpen(true);
  };

  const handleEditorClose = () => {
    setIsEditorOpen(false);
    setSelectedAdmin(null);
    refetch();
  };

  const handleDeleteComplete = () => {
    setIsDeleteDialogOpen(false);
    setAdminToDelete(null);
    refetch();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Admin User Management</h1>
          <p className="text-muted-foreground mt-1">
            Manage admin access and roles
          </p>
        </div>
        <Button onClick={handleAdd}>
          <Plus className="h-4 w-4 mr-2" />
          Add Admin User
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Admins</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.total || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Super Admins</CardTitle>
            <ShieldCheck className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.superAdmins || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Admins</CardTitle>
            <UserCog className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.admins || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Analysts</CardTitle>
            <Eye className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.analysts || 0}</div>
          </CardContent>
        </Card>
      </div>

      {/* Search and Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by email or name..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="pl-9 pr-9"
              />
              {isFetching && (
                <Loader2 className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {!isLoading && filteredAdmins.length === 0 ? (
            <div className="text-center py-12">
              <ShieldCheck className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No admin users found</h3>
              <p className="text-muted-foreground mb-4">
                {searchQuery ? 'Try a different search query' : 'Add your first admin user to get started'}
              </p>
              {!searchQuery && (
                <Button onClick={handleAdd}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Admin User
                </Button>
              )}
            </div>
          ) : (
            <div className="rounded-md border">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="text-left p-4 font-medium">User</th>
                    <th className="text-left p-4 font-medium">Role</th>
                    <th className="text-left p-4 font-medium">Created</th>
                    <th className="text-right p-4 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading && filteredAdmins.length === 0 ? (
                    [1, 2, 3, 4, 5].map((i) => (
                      <tr key={i} className="border-b">
                        <td colSpan={4} className="p-4">
                          <div className="animate-pulse h-6 bg-muted rounded w-full" />
                        </td>
                      </tr>
                    ))
                  ) : filteredAdmins.map((admin) => {
                    const roleBadge = getRoleBadgeVariant(admin.role);
                    const isCurrentUser = admin.user_id === user?.id;
                    
                    return (
                      <tr key={admin.id} className="border-b last:border-0 hover:bg-muted/50">
                        <td className="p-4">
                          <div>
                            <div className="font-medium">
                              {admin.profiles?.full_name || 'No name'}
                              {isCurrentUser && (
                                <Badge variant="outline" className="ml-2">You</Badge>
                              )}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {admin.profiles?.email}
                            </div>
                          </div>
                        </td>
                        <td className="p-4">
                          <Badge variant={roleBadge.variant}>
                            {roleBadge.label}
                          </Badge>
                        </td>
                        <td className="p-4">
                          <div className="text-sm">
                            {format(new Date(admin.created_at), 'PPP')}
                          </div>
                        </td>
                        <td className="p-4 text-right space-x-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleEdit(admin)}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            title="Reset Password"
                            disabled={isCurrentUser}
                            onClick={() => {
                              setSelectedAdminForReset({
                                user_id: admin.user_id,
                                full_name: admin.profiles?.full_name || 'No name',
                                email: admin.profiles?.email || '',
                              });
                              setResetPasswordOpen(true);
                            }}
                          >
                            <KeyRound className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => handleDelete(admin)}
                            disabled={isCurrentUser || (admin.role === 'super_admin' && (stats?.superAdmins || 0) === 1)}
                          >
                            Remove
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {filteredAdmins.length > 0 && (
            <DataPagination
              currentPage={currentPage}
              totalItems={totalAdmins}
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

      <AdminUserEditor
        open={isEditorOpen}
        onOpenChange={setIsEditorOpen}
        onClose={handleEditorClose}
        adminUser={selectedAdmin}
        currentUserId={user?.id}
      />

      <AdminUserDeleteDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        adminUser={adminToDelete}
        currentUserId={user?.id}
        totalSuperAdmins={stats?.superAdmins || 0}
        onComplete={handleDeleteComplete}
      />

      {/* Reset Password Dialog */}
      <ResetUserPasswordDialog
        open={resetPasswordOpen}
        onOpenChange={setResetPasswordOpen}
        user={selectedAdminForReset}
        userType="Admin"
      />
    </div>
  );
};
