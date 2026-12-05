import { useState, useEffect } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { Users, Plus, Edit, Shield, Loader2, KeyRound } from 'lucide-react';
import { LoginCredentialsDialog } from '@/clinic-admin/components/user-management/LoginCredentialsDialog';
import { ALL_STAFF_ROLES, STAFF_ROLE_LABELS, STAFF_ROLE_BADGE_COLORS, StaffRole, staffRoleLabel } from '@/config/roleConfig';
import { CredentialsModal } from '@/components/modals/CredentialsModal';
import { extractFunctionError } from '@/lib/supabaseFunctionError';

interface Staff {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  staff_role: string;
  is_active: boolean;
  branch_id: string;
  branch?: { branch_name: string };
}

interface Branch {
  id: string;
  branch_name: string;
}

interface ClinicStaffTabProps {
  clinicId: string;
}

export function ClinicStaffTab({ clinicId }: ClinicStaffTabProps) {
  const { clinic } = useClinic();
  const queryClient = useQueryClient();
  const [staff, setStaff] = useState<Staff[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null);
  const [credentialStaff, setCredentialStaff] = useState<Staff | null>(null);
  const [editForm, setEditForm] = useState({ full_name: '', phone: '', staff_role: '', branch_id: '' });
  const [isEditSubmitting, setIsEditSubmitting] = useState(false);

  const [newStaff, setNewStaff] = useState({
    full_name: '',
    email: '',
    phone: '',
    staff_role: 'receptionist',
    branch_id: ''
  });

  const [createdCredentials, setCreatedCredentials] = useState<{
    email: string;
    password: string;
    name: string;
  } | null>(null);

  useEffect(() => {
    if (clinicId) {
      fetchStaffData();
    }
  }, [clinicId]);

  const fetchStaffData = async () => {
    if (!clinicId) return;
    setLoading(true);

    try {
      // Get all branches for this clinic
      const { data: branchData } = await supabase
        .from('clinic_branches')
        .select('id, branch_name')
        .eq('clinic_id', clinicId)
        .eq('is_active', true);

      setBranches(branchData || []);

      // Get all staff for this clinic
      const { data: staffData } = await supabase
        .from('branch_staff')
        .select('*, branch:clinic_branches(branch_name)')
        .eq('clinic_id', clinicId)
        .order('full_name');

      setStaff(staffData || []);
    } catch (error) {
      console.error('Error fetching staff:', error);
      toast.error('Failed to load staff data');
    } finally {
      setLoading(false);
    }
  };

  const handleAddStaff = async () => {
    if (!clinicId || !newStaff.full_name || !newStaff.email || !newStaff.branch_id) {
      toast.error('Please fill all required fields');
      return;
    }

    const normalizedEmail = newStaff.email.trim().toLowerCase();

    setIsSubmitting(true);

    try {
      // 1. Client-side pre-check via RPC check_email_available
      const { data: checkRes, error: checkErr } = await (supabase.rpc as any)('check_email_available', {
        p_email: normalizedEmail,
      });

      if (!checkErr && checkRes && !checkRes.available) {
        throw new Error(checkRes.reason || 'An account with this email already exists. Every individual must have their own unique email ID.');
      }

      // 2. Direct check on branch_staff table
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

      setShowAddStaff(false);
      setNewStaff({
        full_name: '',
        email: '',
        phone: '',
        staff_role: 'receptionist',
        branch_id: ''
      });
      fetchStaffData();
      toast.success('Staff member created successfully');
    } catch (error: any) {
      toast.error(error.message || 'Failed to add staff');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (staffId: string, isActive: boolean) => {
    try {
      const { error } = await supabase
        .from('branch_staff')
        .update({ is_active: isActive })
        .eq('id', staffId);

      if (error) throw error;
      toast.success(isActive ? 'Staff activated' : 'Staff deactivated');
      fetchStaffData();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update staff');
    }
  };

  const handleEditStaff = (member: Staff) => {
    setEditingStaff(member);
    setEditForm({
      full_name: member.full_name,
      phone: member.phone || '',
      staff_role: member.staff_role,
      branch_id: member.branch_id,
    });
  };

  const handleSaveEdit = async () => {
    if (!editingStaff || !editForm.full_name || !editForm.branch_id) {
      toast.error('Please fill all required fields');
      return;
    }
    setIsEditSubmitting(true);
    try {
      const { error } = await supabase
        .from('branch_staff')
        .update({
          full_name: editForm.full_name,
          phone: editForm.phone || null,
          staff_role: editForm.staff_role as any,
          branch_id: editForm.branch_id,
        })
        .eq('id', editingStaff.id);
      if (error) throw error;
      if (editingStaff.user_id) {
        await supabase.from('profiles').update({ full_name: editForm.full_name, phone: editForm.phone || null }).eq('id', editingStaff.user_id);
      }
      const branchName = branches.find(b => b.id === editForm.branch_id)?.branch_name;
      setStaff(prev => prev.map(s => s.id === editingStaff.id ? { ...s, ...editForm, phone: editForm.phone || null, branch: branchName ? { branch_name: branchName } : s.branch } : s));
      toast.success('Staff member updated');
      setEditingStaff(null);
      queryClient.invalidateQueries({ queryKey: ['branch-staff'] });
      queryClient.invalidateQueries({ queryKey: ['clinic-sellable-staff'] });
      queryClient.invalidateQueries({ queryKey: ['clinic-bootstrap'] });
      fetchStaffData();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update staff');
    } finally {
      setIsEditSubmitting(false);
    }
  };

  const getRoleBadgeColor = (role: string) => {
    return STAFF_ROLE_BADGE_COLORS[role as StaffRole] || 'bg-gray-100 text-gray-700';
  };
  
  const getRoleDisplayLabel = (role: string) => {
    return staffRoleLabel(role);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Users className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Staff</p>
                <p className="text-2xl font-bold">{staff.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <Shield className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Active</p>
                <p className="text-2xl font-bold">{staff.filter(s => s.is_active).length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 rounded-lg">
                <Users className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Admins</p>
                <p className="text-2xl font-bold">{staff.filter(s => s.staff_role === 'branch_admin').length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-100 rounded-lg">
                <Users className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Receptionists</p>
                <p className="text-2xl font-bold">{staff.filter(s => s.staff_role === 'receptionist').length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Staff List */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Staff Members</CardTitle>
              <CardDescription>Manage clinic staff accounts</CardDescription>
            </div>
            <Button onClick={() => setShowAddStaff(true)} disabled={branches.length === 0}>
              <Plus className="h-4 w-4 mr-2" />
              Add Staff
            </Button>
          </div>
          {branches.length === 0 && (
            <p className="text-sm text-amber-600 mt-2">
              Please create at least one branch before adding staff members.
            </p>
          )}
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Branch</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {staff.map(member => (
                <TableRow key={member.id}>
                  <TableCell className="font-medium">{member.full_name}</TableCell>
                  <TableCell>{member.email}</TableCell>
                  <TableCell>{member.phone || '-'}</TableCell>
                  <TableCell>
                    <Badge className={getRoleBadgeColor(member.staff_role)}>
                      {getRoleDisplayLabel(member.staff_role)}
                    </Badge>
                  </TableCell>
                  <TableCell>{member.branch?.branch_name || '-'}</TableCell>
                  <TableCell>
                    <Switch
                      checked={member.is_active}
                      onCheckedChange={(checked) => handleToggleActive(member.id, checked)}
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" title="Reset login credentials" aria-label={`Reset credentials for ${member.full_name}`} onClick={() => setCredentialStaff(member)}>
                      <KeyRound className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleEditStaff(member)}>
                      <Edit className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {staff.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    No staff members found. Add your first staff member.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Add Staff Dialog */}
      {credentialStaff && <LoginCredentialsDialog open onOpenChange={(open) => { if (!open) setCredentialStaff(null); }}
        targetUserId={credentialStaff.user_id} targetEmail={credentialStaff.email} targetName={credentialStaff.full_name} clinicId={clinicId} />}
      <Dialog open={showAddStaff} onOpenChange={setShowAddStaff}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Staff Member</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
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
              <p className="text-xs text-muted-foreground mt-1">
                An account will be created with this email
              </p>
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
                onValueChange={(v) => setNewStaff({ ...newStaff, staff_role: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ALL_STAFF_ROLES.map(role => (
                    <SelectItem key={role} value={role}>
                      {STAFF_ROLE_LABELS[role]}
                    </SelectItem>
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
                <SelectTrigger>
                  <SelectValue placeholder="Select branch" />
                </SelectTrigger>
                <SelectContent>
                  {branches.map(branch => (
                    <SelectItem key={branch.id} value={branch.id}>
                      {branch.branch_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2 pt-2">
              <Button variant="outline" onClick={() => setShowAddStaff(false)} className="flex-1">
                Cancel
              </Button>
              <Button onClick={handleAddStaff} className="flex-1" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Creating...
                  </>
                ) : (
                  'Add Staff Member'
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Credentials Modal */}
      {createdCredentials && (
        <CredentialsModal
          open={!!createdCredentials}
          onClose={() => setCreatedCredentials(null)}
          email={createdCredentials.email}
          password={createdCredentials.password}
          userType="staff"
          userName={createdCredentials.name}
        />
      )}

      {/* Edit Staff Dialog */}
      <Dialog open={!!editingStaff} onOpenChange={(open) => !open && setEditingStaff(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Staff Member</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Full Name *</Label>
              <Input
                value={editForm.full_name}
                onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
              />
            </div>
            <div>
              <Label>Phone</Label>
              <Input
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
              />
            </div>
            <div>
              <Label>Role *</Label>
              <Select
                value={editForm.staff_role}
                onValueChange={(v) => setEditForm({ ...editForm, staff_role: v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ALL_STAFF_ROLES.map(role => (
                    <SelectItem key={role} value={role}>
                      {STAFF_ROLE_LABELS[role]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Branch *</Label>
              <Select
                value={editForm.branch_id}
                onValueChange={(v) => setEditForm({ ...editForm, branch_id: v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {branches.map(branch => (
                    <SelectItem key={branch.id} value={branch.id}>
                      {branch.branch_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditingStaff(null)} className="flex-1">
                Cancel
              </Button>
              <Button onClick={handleSaveEdit} className="flex-1" disabled={isEditSubmitting}>
                {isEditSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  'Save Changes'
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
