import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/shared/hooks';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { 
  ShieldCheck, 
  Plus, 
  Trash2, 
  Info, 
  Loader2, 
  Crown, 
  UserCog,
  Briefcase,
  Calculator,
  Wrench
} from 'lucide-react';
import { CLINIC_ADMIN_ROLE_LABELS } from '@/config/roleConfig';
import type { ClinicAdminRole } from '@/config/roleConfig';

interface ClinicAdmin {
  id: string;
  user_id: string;
  admin_role: string;
  created_at: string;
  profile?: {
    full_name: string;
    email: string;
  };
}

interface AdminRolesStepProps {
  clinicId: string;
}

const ASSIGNABLE_ROLES: { value: ClinicAdminRole; label: string; description: string; icon: React.ComponentType<{ className?: string }> }[] = [
  {
    value: 'manager',
    label: 'Clinic Manager',
    description: 'Full clinic management access except ownership transfer',
    icon: UserCog,
  },
  {
    value: 'finance_admin',
    label: 'Finance Admin',
    description: 'Manage billing, invoices, payments, and financial reports',
    icon: Calculator,
  },
  {
    value: 'operations_admin',
    label: 'Operations Admin',
    description: 'Manage inventory, kiosks, and daily clinic operations',
    icon: Wrench,
  },
  {
    value: 'staff_admin',
    label: 'Staff Admin',
    description: 'Manage staff, doctors, schedules, and branch assignments',
    icon: Briefcase,
  },
];

const ROLE_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  owner: Crown,
  manager: UserCog,
  staff_admin: Briefcase,
  finance_admin: Calculator,
  operations_admin: Wrench,
};

export function AdminRolesStep({ clinicId }: AdminRolesStepProps) {
  const { user } = useAuth();
  const [admins, setAdmins] = useState<ClinicAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  // Form state
  const [email, setEmail] = useState('');
  const [selectedRole, setSelectedRole] = useState<ClinicAdminRole>('manager');

  const fetchAdmins = async () => {
    try {
      const { data, error } = await supabase
        .from('clinic_admins')
        .select('id, user_id, admin_role, created_at')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: true });

      if (error) throw error;

      // Fetch profiles for each admin
      if (data && data.length > 0) {
        const userIds = data.map(a => a.user_id);
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, full_name, email')
          .in('id', userIds);

        const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);

        setAdmins(data.map(admin => ({
          ...admin,
          profile: profileMap.get(admin.user_id) ? {
            full_name: profileMap.get(admin.user_id)!.full_name || '',
            email: profileMap.get(admin.user_id)!.email || '',
          } : undefined,
        })));
      } else {
        setAdmins([]);
      }
    } catch (error) {
      console.error('Error fetching admins:', error);
      toast.error('Failed to load admin roles');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdmins();
  }, [clinicId]);

  const handleAddAdmin = async () => {
    if (!email.trim()) {
      toast.error('Please enter an email address');
      return;
    }

    setIsAdding(true);
    try {
      // Find user by email
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .eq('email', email.trim().toLowerCase())
        .maybeSingle();

      if (profileError) throw profileError;

      if (!profile) {
        toast.error('No user found with that email. They must have an account first.');
        return;
      }

      // Check if already an admin
      const existing = admins.find(a => a.user_id === profile.id);
      if (existing) {
        toast.error(`This user is already a ${CLINIC_ADMIN_ROLE_LABELS[existing.admin_role as ClinicAdminRole] || existing.admin_role}`);
        return;
      }

      // Insert clinic admin
      const { error: insertError } = await supabase
        .from('clinic_admins')
        .insert({
          clinic_id: clinicId,
          user_id: profile.id,
          admin_role: selectedRole,
        });

      if (insertError) throw insertError;

      toast.success(`${profile.full_name || profile.email} added as ${CLINIC_ADMIN_ROLE_LABELS[selectedRole]}`);
      setEmail('');
      setSelectedRole('manager');
      setShowAddDialog(false);
      fetchAdmins();
    } catch (error: any) {
      console.error('Error adding admin:', error);
      toast.error(error.message || 'Failed to add admin');
    } finally {
      setIsAdding(false);
    }
  };

  const handleRemoveAdmin = async (adminId: string, adminRole: string) => {
    if (adminRole === 'owner') {
      toast.error('Cannot remove the clinic owner');
      return;
    }

    setRemovingId(adminId);
    try {
      const { error } = await supabase
        .from('clinic_admins')
        .delete()
        .eq('id', adminId);

      if (error) throw error;

      toast.success('Admin role removed');
      fetchAdmins();
    } catch (error: any) {
      console.error('Error removing admin:', error);
      toast.error(error.message || 'Failed to remove admin');
    } finally {
      setRemovingId(null);
    }
  };

  const handleUpdateRole = async (adminId: string, newRole: ClinicAdminRole, currentRole: string) => {
    if (currentRole === 'owner') {
      toast.error('Cannot change the owner role');
      return;
    }

    try {
      const { error } = await supabase
        .from('clinic_admins')
        .update({ admin_role: newRole })
        .eq('id', adminId);

      if (error) throw error;

      toast.success(`Role updated to ${CLINIC_ADMIN_ROLE_LABELS[newRole]}`);
      fetchAdmins();
    } catch (error: any) {
      console.error('Error updating role:', error);
      toast.error(error.message || 'Failed to update role');
    }
  };

  return (
    <div className="space-y-6">
      {/* Inline Help */}
      <div className="flex items-start gap-3 p-4 rounded-lg bg-muted/50 border">
        <Info className="h-5 w-5 text-muted-foreground mt-0.5 shrink-0" />
        <p className="text-sm text-muted-foreground">
          Assign admin roles to delegate clinic management. Only the clinic <span className="font-medium text-foreground">owner</span> can 
          add or remove admins. Users must have an existing account before they can be assigned a role.
        </p>
      </div>

      {/* Role Descriptions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            Available Admin Roles
          </CardTitle>
          <CardDescription>Each role has specific permissions within the clinic</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-2">
            {ASSIGNABLE_ROLES.map((role) => (
              <div key={role.value} className="flex items-start gap-3 p-3 rounded-lg border bg-muted/30">
                <role.icon className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium text-sm">{role.label}</p>
                  <p className="text-xs text-muted-foreground">{role.description}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Current Admins */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Clinic Admins</CardTitle>
              <CardDescription>
                {admins.length} admin{admins.length !== 1 ? 's' : ''} assigned
              </CardDescription>
            </div>
            <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="h-4 w-4 mr-1" />
                  Add Admin
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add Clinic Admin</DialogTitle>
                  <DialogDescription>
                    Assign an admin role to an existing user by their email address.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="admin_email">User Email</Label>
                    <Input
                      id="admin_email"
                      type="email"
                      placeholder="user@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Admin Role</Label>
                    <Select value={selectedRole} onValueChange={(v) => setSelectedRole(v as ClinicAdminRole)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ASSIGNABLE_ROLES.map((role) => (
                          <SelectItem key={role.value} value={role.value}>
                            <div className="flex items-center gap-2">
                              <span>{role.label}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      {ASSIGNABLE_ROLES.find(r => r.value === selectedRole)?.description}
                    </p>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setShowAddDialog(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleAddAdmin} disabled={isAdding}>
                    {isAdding ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Adding...
                      </>
                    ) : (
                      'Add Admin'
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : admins.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <ShieldCheck className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>No admins assigned yet</p>
              <p className="text-sm">Add admins to help manage your clinic</p>
            </div>
          ) : (
            <div className="space-y-3">
              {admins.map((admin) => {
                const RoleIcon = ROLE_ICON_MAP[admin.admin_role] || UserCog;
                const isOwner = admin.admin_role === 'owner';
                const isSelf = admin.user_id === user?.id;

                return (
                  <div
                    key={admin.id}
                    className="flex items-center justify-between p-3 rounded-lg border"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <RoleIcon className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">
                            {admin.profile?.full_name || 'Unknown User'}
                          </span>
                          {isSelf && (
                            <Badge variant="outline" className="text-xs">You</Badge>
                          )}
                          {isOwner && (
                            <Badge className="bg-amber-100 text-amber-800 text-xs">
                              <Crown className="h-3 w-3 mr-1" />
                              Owner
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {admin.profile?.email}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {isOwner ? (
                        <Badge variant="secondary">
                          {CLINIC_ADMIN_ROLE_LABELS[admin.admin_role as ClinicAdminRole] || admin.admin_role}
                        </Badge>
                      ) : (
                        <Select
                          value={admin.admin_role}
                          onValueChange={(v) => handleUpdateRole(admin.id, v as ClinicAdminRole, admin.admin_role)}
                        >
                          <SelectTrigger className="w-[160px] h-8">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {ASSIGNABLE_ROLES.map((role) => (
                              <SelectItem key={role.value} value={role.value}>
                                {role.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}

                      {!isOwner && !isSelf && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:text-destructive"
                          onClick={() => handleRemoveAdmin(admin.id, admin.admin_role)}
                          disabled={removingId === admin.id}
                        >
                          {removingId === admin.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
