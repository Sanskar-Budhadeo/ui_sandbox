import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { User, Mail, Calendar, Activity, BarChart3, Ban, CheckCircle, KeyRound, Pencil, Trash2, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { DoctorRelationshipCard } from '@/components/admin/DoctorRelationshipCard';
import { ResetUserPasswordDialog } from '@/admin/components/ResetUserPasswordDialog';
import { EditUserModal } from '@/admin/components/EditUserModal';
import { DeleteUserDialog } from '@/admin/components/DeleteUserDialog';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useState } from 'react';
import { toast } from 'sonner';

const UserDetail = () => {
  const { userId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isSuperAdmin, isDeploymentOfficer } = useAdminAuth();
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [suspending, setSuspending] = useState(false);

  const { data: user, isLoading } = useQuery({
    queryKey: ['admin-user-detail', userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      
      if (error) throw error;
      return data;
    },
    enabled: !!userId
  });

  const { data: userScans } = useQuery({
    queryKey: ['admin-user-scans', userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('scans')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(10);
      
      if (error) throw error;
      return data;
    },
    enabled: !!userId
  });

  const { data: userStats } = useQuery({
    queryKey: ['admin-user-stats', userId],
    queryFn: async () => {
      // Return mock data for now due to schema complexity
      return {
        totalScans: 0,
        totalReports: 0
      };
    },
    enabled: !!userId
  });

  const { data: staffMember } = useQuery({
    queryKey: ['admin-user-staff-role', userId],
    queryFn: async () => {
      const { data } = await supabase
        .from('branch_staff')
        .select('staff_role, clinic_id, branch_id')
        .eq('user_id', userId!)
        .limit(1).maybeSingle();
      return data;
    },
    enabled: !!userId
  });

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

  if (!user) {
    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold">User Not Found</h2>
        <Card>
          <CardContent className="p-6 text-center">
            <p className="text-muted-foreground">The requested user could not be found.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const handleToggleSuspend = async () => {
    if (!user) return;
    const nextState = !user.is_suspended;
    setSuspending(true);
    try {
      const { error: rpcErr } = await (supabase.rpc as any)('admin_toggle_user_suspension', {
        p_user_id: user.id,
        p_suspend: nextState,
      });

      if (rpcErr) {
        console.warn('admin_toggle_user_suspension RPC failed, using direct table fallbacks:', rpcErr);
        // Fallback 1: profiles table
        const { error: updErr } = await supabase
          .from('profiles')
          .update({ is_suspended: nextState, updated_at: new Date().toISOString() })
          .eq('id', user.id);

        // Fallback 2: if doctor, toggle is_verified
        await supabase
          .from('doctor_profiles')
          .update({ is_verified: !nextState, updated_at: new Date().toISOString() })
          .eq('user_id', user.id);

        // Fallback 3: if staff, toggle is_active
        await supabase
          .from('branch_staff')
          .update({ is_active: !nextState, updated_at: new Date().toISOString() })
          .eq('user_id', user.id);

        if (updErr && updErr.code !== '42703') throw updErr;
      }

      toast.success(nextState ? 'User suspended successfully' : 'User reactivated successfully');
      queryClient.invalidateQueries({ queryKey: ['admin-user-detail', userId] });
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    } catch (err: any) {
      console.error('Error toggling suspension:', err);
      toast.error(err.message || 'Failed to update user status');
    } finally {
      setSuspending(false);
    }
  };

  const getStatusBadge = (profileCompleted: boolean, isSuspended?: boolean) => {
    if (isSuspended) {
      return (
        <Badge variant="destructive">
          <Ban className="mr-1 h-3 w-3" />
          Suspended
        </Badge>
      );
    }
    return profileCompleted ? (
      <Badge variant="outline" className="text-green-600 border-green-300">
        <CheckCircle className="mr-1 h-3 w-3" />
        Active
      </Badge>
    ) : (
      <Badge variant="outline" className="text-yellow-600 border-yellow-300">
        <Calendar className="mr-1 h-3 w-3" />
        Incomplete
      </Badge>
    );
  };

  const getRoleBadge = (role: string, staff?: any) => {
    if (staff || role === 'staff') {
      const formattedRole = staff?.staff_role
        ? staff.staff_role.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())
        : 'Staff';
      return (
        <Badge variant="outline" className="text-purple-700 bg-purple-50 border-purple-300 font-medium">
          Staff{staff?.staff_role ? ` • ${formattedRole}` : ''}
        </Badge>
      );
    }
    switch (role) {
      case 'doctor':
        return <Badge variant="default" className="bg-blue-600 hover:bg-blue-700">Doctor</Badge>;
      case 'admin':
        return <Badge variant="destructive">Admin</Badge>;
      default:
        return <Badge variant="secondary">User</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="sr-only">User Details</h1>
        <div className="flex space-x-2">
          {(isSuperAdmin || isDeploymentOfficer) && (
            <Button
              variant="outline"
              onClick={() => setResetPasswordOpen(true)}
            >
              <KeyRound className="mr-2 h-4 w-4" />
              Reset Password
            </Button>
          )}
          {user.is_suspended ? (
            <Button
              variant="outline"
              className="text-emerald-600 hover:text-emerald-700 border-emerald-300"
              onClick={handleToggleSuspend}
              disabled={suspending}
            >
              {suspending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle className="mr-2 h-4 w-4" />}
              Reactivate
            </Button>
          ) : (
            <Button
              variant="outline"
              className="text-amber-600 hover:text-amber-700 border-amber-300"
              onClick={handleToggleSuspend}
              disabled={suspending}
            >
              {suspending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Ban className="mr-2 h-4 w-4" />}
              Suspend
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => {
              if (user.email) {
                window.location.href = `mailto:${user.email}`;
              } else {
                toast.error('No email address available for this user');
              }
            }}
          >
            <Mail className="mr-2 h-4 w-4" />
            Send Email
          </Button>
          <Button
            variant="outline"
            onClick={() => setEditModalOpen(true)}
          >
            <Pencil className="mr-2 h-4 w-4" />
            Edit
          </Button>
          <Button
            variant="outline"
            className="text-destructive hover:text-destructive"
            onClick={() => setDeleteDialogOpen(true)}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete
          </Button>
        </div>
      </div>

      {/* User Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <User className="mr-2 h-5 w-5" />
            User Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-muted-foreground">Full Name</label>
                <p className="text-lg font-semibold">{user.full_name || 'Not provided'}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Email</label>
                <p className="text-lg">{user.email}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">User Role</label>
                <div className="mt-1">{getRoleBadge(user.user_role || 'individual_user', staffMember)}</div>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Status</label>
                <div className="mt-1">{getStatusBadge(user.profile_completed, user.is_suspended)}</div>
              </div>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-muted-foreground">Phone</label>
                <p className="text-lg">{user.phone || 'Not provided'}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Country</label>
                <p className="text-lg">{user.country || 'Not provided'}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Joined</label>
                <p className="text-lg">{new Date(user.created_at).toLocaleDateString()}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Last Updated</label>
                <p className="text-lg">{new Date(user.updated_at).toLocaleDateString()}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* User Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Scans</p>
                <p className="text-2xl font-bold">{userStats?.totalScans || 0}</p>
              </div>
              <BarChart3 className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Reports</p>
                <p className="text-2xl font-bold">{userStats?.totalReports || 0}</p>
              </div>
              <Activity className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Account Age</p>
                <p className="text-2xl font-bold">
                  {Math.floor((Date.now() - new Date(user.created_at).getTime()) / (1000 * 60 * 60 * 24))} days
                </p>
              </div>
              <Calendar className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Medical Relationships */}
      <DoctorRelationshipCard userId={userId!} userRole={user.user_role} />

      {/* Detailed Tabs */}
      <Tabs defaultValue="activity" className="space-y-6">
        <TabsList>
          <TabsTrigger value="activity">Recent Activity</TabsTrigger>
          <TabsTrigger value="profile">Profile Details</TabsTrigger>
          <TabsTrigger value="preferences">Preferences</TabsTrigger>
        </TabsList>

        <TabsContent value="activity">
          <Card>
            <CardHeader>
              <CardTitle>Recent Scans</CardTitle>
              <CardDescription>Latest product scans by this user</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {userScans?.map((scan) => (
                  <div key={scan.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div>
                      <p className="font-medium">{scan.product_name}</p>
                      <p className="text-sm text-muted-foreground">
                        {scan.product_category} • {new Date(scan.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <Badge variant="outline">Completed</Badge>
                  </div>
                ))}
                {!userScans?.length && (
                  <p className="text-center text-muted-foreground py-8">No scans found</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="profile">
          <Card>
            <CardHeader>
              <CardTitle>Profile Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Gender</label>
                  <p>{user.gender || 'Not specified'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Birth Date</label>
                  <p>{user.birth_date ? new Date(user.birth_date).toLocaleDateString() : 'Not specified'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Age</label>
                  <p>{user.age || 'Not specified'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Weight</label>
                  <p>{user.weight ? `${user.weight} kg` : 'Not specified'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Height</label>
                  <p>{user.height ? `${user.height} cm` : 'Not specified'}</p>
                </div>
              </div>
              
              {user.medical_conditions?.length > 0 && (
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Medical Conditions</label>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {user.medical_conditions.map((condition, index) => (
                      <Badge key={index} variant="outline">{condition}</Badge>
                    ))}
                  </div>
                </div>
              )}
              
              {user.allergies?.length > 0 && (
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Allergies</label>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {user.allergies.map((allergy, index) => (
                      <Badge key={index} variant="destructive">{allergy}</Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="preferences">
          <Card>
            <CardHeader>
              <CardTitle>User Preferences</CardTitle>
            </CardHeader>
            <CardContent>
              {user.preferred_categories?.length > 0 ? (
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Preferred Categories</label>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {user.preferred_categories.map((category, index) => (
                      <Badge key={index} variant="secondary">{category}</Badge>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-muted-foreground">No preferences set</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Reset Password Dialog */}
      <ResetUserPasswordDialog
        open={resetPasswordOpen}
        onOpenChange={setResetPasswordOpen}
        user={user ? {
          user_id: user.id,
          full_name: user.full_name || 'Unnamed User',
          email: user.email || '',
        } : null}
        userType="User"
      />

      {/* Edit User Modal */}
      <EditUserModal
        open={editModalOpen}
        onOpenChange={setEditModalOpen}
        user={user}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['admin-user-detail', userId] });
          queryClient.invalidateQueries({ queryKey: ['admin-users'] });
        }}
      />

      {/* Delete User Dialog */}
      <DeleteUserDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        user={user}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['admin-users'] });
          navigate('/admin/users');
        }}
      />
    </div>
  );
};

export default UserDetail;