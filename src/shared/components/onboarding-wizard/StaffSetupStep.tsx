import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Plus, Users, Loader2, UserPlus, UserCheck, SkipForward, Search } from 'lucide-react';
import { toast } from 'sonner';
import { CredentialsModal } from '@/components/modals/CredentialsModal';
import { SectionInfoTooltip } from '@/components/ui/SectionInfoTooltip';
import { NewStaffData } from './types';
import { fetchOrCreatePrimaryBranch } from './ensurePrimaryBranch';
import { staffRoleLabel, ALL_STAFF_ROLES, STAFF_ROLE_LABELS } from '@/config/roleConfig';


export interface StaffSetupStepProps {
  clinicId: string;
  onSaved?: () => void;
  onSkip?: () => void;
}

export function StaffSetupStep({ clinicId, onSaved, onSkip }: StaffSetupStepProps) {
  const [isExistingOpen, setIsExistingOpen] = useState(false);
  const [existingSearch, setExistingSearch] = useState('');
  const [existingResults, setExistingResults] = useState<any[]>([]);
  const [existingPick, setExistingPick] = useState<any | null>(null);
  const [existingRole, setExistingRole] = useState('');
  const [existingBranch, setExistingBranch] = useState('');
  const [existingBusy, setExistingBusy] = useState(false);

  const searchExisting = async () => {
    const term = existingSearch.trim();
    if (term.length < 3) { toast.error('Type at least 3 characters'); return; }
    setExistingBusy(true);
    const like = `%${term}%`;
    const [{ data: bs }, { data: pr }] = await Promise.all([
      supabase.from('branch_staff').select('user_id, full_name, email, phone, staff_role')
        .or(`email.ilike.${like},full_name.ilike.${like},phone.ilike.${like}`).limit(20),
      supabase.from('profiles').select('id, full_name, email, phone')
        .or(`email.ilike.${like},full_name.ilike.${like},phone.ilike.${like}`).neq('user_role', 'patient').limit(20),
    ]);
    const map = new Map<string, any>();
    (bs ?? []).forEach((r: any) => r.user_id && map.set(r.user_id, { ...r }));
    (pr ?? []).forEach((r: any) => !map.has(r.id) && map.set(r.id, { user_id: r.id, full_name: r.full_name, email: r.email, phone: r.phone }));
    setExistingResults(Array.from(map.values()));
    setExistingBusy(false);
  };

  const linkExisting = async () => {
    if (!existingPick || !existingRole || !existingBranch) { toast.error('Pick a person, role and branch'); return; }
    setExistingBusy(true);
    const { data: dupe } = await supabase.from('branch_staff').select('id')
      .eq('clinic_id', clinicId).eq('user_id', existingPick.user_id).maybeSingle();
    if (dupe) { setExistingBusy(false); toast.error('Already a staff member of this clinic'); return; }
    const { data: auth } = await supabase.auth.getUser();
    const { error } = await (supabase.from('branch_staff') as any).insert({
      clinic_id: clinicId, branch_id: existingBranch, user_id: existingPick.user_id,
      email: existingPick.email, full_name: existingPick.full_name, phone: existingPick.phone ?? null,
      staff_role: existingRole, created_by: auth.user?.id,
    });
    setExistingBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`${existingPick.full_name} added to this clinic`);
    queryClient.invalidateQueries({ queryKey: ['wizard-staff', clinicId] });
    setIsExistingOpen(false); setExistingPick(null); setExistingResults([]); setExistingSearch(''); setExistingRole(''); setExistingBranch('');
    onSaved?.();
  };

  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [showCredentials, setShowCredentials] = useState(false);
  const [createdStaff, setCreatedStaff] = useState<{ email: string; password: string; name: string } | null>(null);
  const [formData, setFormData] = useState<NewStaffData>({
    full_name: '',
    email: '',
    phone: '',
    staff_role: '',
    branch_id: '',
    notes: '',
  });

  const { data: staff = [], isLoading } = useQuery({
    queryKey: ['wizard-staff', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('branch_staff')
        .select(`
          *,
          branch:clinic_branches(branch_name)
        `)
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: branches = [] } = useQuery({
    queryKey: ['wizard-branches-select', clinicId],
    queryFn: async () => {
      const list = await fetchOrCreatePrimaryBranch(clinicId);
      queryClient.invalidateQueries({ queryKey: ['admin-clinics'] });
      return list;
    },
  });


  // Use config-driven staff roles (consistent across UI and edge functions)
  const staffRoles = ALL_STAFF_ROLES.map((code) => ({
    value_code: code,
    value_label: STAFF_ROLE_LABELS[code],
  })).sort((a, b) => a.value_label.localeCompare(b.value_label));

  const createMutation = useMutation({
    mutationFn: async (data: NewStaffData) => {
      const { data: session } = await supabase.auth.getSession();
      if (!session?.session?.access_token) throw new Error('Not authenticated');

      const roleToSend = data.staff_role?.toLowerCase()?.trim() || data.staff_role;

      const response = await supabase.functions.invoke('register-branch-staff', {
        body: {
          clinic_id: clinicId,
          branch_id: data.branch_id,
          email: data.email,
          full_name: data.full_name,
          staff_role: roleToSend,
          phone: data.phone || null,
          notes: data.notes || null,
        },
        headers: {
          Authorization: `Bearer ${session.session.access_token}`,
        },
      });

      if (response.error) {
        let errorMessage = response.error.message;
        try {
          const errBody = await response.error.context?.json?.();
          if (errBody?.error) errorMessage = errBody.error;
        } catch {}
        throw new Error(errorMessage);
      }
      if (response.data?.error) throw new Error(response.data.error);
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['wizard-staff', clinicId] });
      setCreatedStaff({
        email: formData.email,
        password: data.temporary_password,
        name: formData.full_name,
      });
      setShowCredentials(true);
      resetForm();
      onSaved?.();
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to create staff member');
    },
  });

  const resetForm = () => {
    setFormData({
      full_name: '',
      email: '',
      phone: '',
      staff_role: '',
      branch_id: '',
      notes: '',
    });
    setIsDialogOpen(false);
  };

  const [isCheckingEmail, setIsCheckingEmail] = useState(false);

  const handleSubmit = async () => {
    if (!formData.full_name.trim()) {
      toast.error('Full name is required');
      return;
    }
    const cleanEmail = formData.email.trim().toLowerCase();
    if (!cleanEmail) {
      toast.error('Email is required');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      toast.error('Please enter a valid email address');
      return;
    }
    if (!formData.staff_role) {
      toast.error('Role is required');
      return;
    }
    if (!formData.branch_id) {
      toast.error('Branch is required');
      return;
    }

    // Pre-check email availability across all user roles
    setIsCheckingEmail(true);
    try {
      const { data: checkRes, error: checkErr } = await (supabase.rpc as any)('check_email_available', {
        p_email: cleanEmail,
      });
      if (checkErr) throw checkErr;
      if (checkRes && !checkRes.available) {
        toast.error(checkRes.reason || 'An account with this email address already exists. Every individual must have their own unique email ID.');
        return;
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to verify email availability');
      return;
    } finally {
      setIsCheckingEmail(false);
    }

    createMutation.mutate({ ...formData, email: cleanEmail });
  };

  const getRoleBadgeColor = (role: string) => {
    const colors: Record<string, string> = {
      manager: 'bg-indigo-100 text-indigo-800',
      branch_admin: 'bg-indigo-100 text-indigo-800',
      receptionist: 'bg-blue-100 text-blue-800',
      front_desk: 'bg-blue-100 text-blue-800',
      doctor: 'bg-emerald-100 text-emerald-800',
      therapist: 'bg-teal-100 text-teal-800',
      nurse: 'bg-green-100 text-green-800',
      technician: 'bg-purple-100 text-purple-800',
      pharmacist: 'bg-amber-100 text-amber-800',
      accountant: 'bg-orange-100 text-orange-800',
      billing_staff: 'bg-orange-100 text-orange-800',
      counsellor: 'bg-pink-100 text-pink-800',
      marketing: 'bg-indigo-100 text-indigo-800',
      customer_support: 'bg-teal-100 text-teal-800',
      paramedic: 'bg-rose-100 text-rose-800',
    };
    return colors[role] || 'bg-gray-100 text-gray-800';
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <button type="button" disabled={branches.length === 0} onClick={() => setIsDialogOpen(true)}
          className="rounded-2xl border border-border bg-card p-4 text-left transition hover:border-primary disabled:opacity-50">
          <UserPlus className="h-5 w-5 text-primary mb-2" />
          <p className="font-medium">Create new</p>
          <p className="text-body-xs text-muted-foreground">New login for a staff member</p>
        </button>
        <button type="button" disabled={branches.length === 0} onClick={() => setIsExistingOpen(true)}
          className="rounded-2xl border border-border bg-card p-4 text-left transition hover:border-primary disabled:opacity-50">
          <UserCheck className="h-5 w-5 text-primary mb-2" />
          <p className="font-medium">Add existing</p>
          <p className="text-body-xs text-muted-foreground">Someone already on Medikno</p>
        </button>
        <button type="button" onClick={() => onSkip?.()} disabled={!onSkip}
          className="rounded-2xl border border-dashed border-border bg-muted/40 p-4 text-left transition hover:border-primary disabled:opacity-50">
          <SkipForward className="h-5 w-5 text-muted-foreground mb-2" />
          <p className="font-medium">Skip for now</p>
          <p className="text-body-xs text-muted-foreground">Add staff later from Staff settings</p>
        </button>
      </div>

      <Dialog open={isExistingOpen} onOpenChange={setIsExistingOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add existing staff</DialogTitle>
            <DialogDescription>Search by name, email or phone. They keep their current login.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex gap-2">
              <Input className="h-10" value={existingSearch} onChange={(e) => setExistingSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && searchExisting()} placeholder="Name, email or phone" />
              <Button onClick={searchExisting} disabled={existingBusy}>
                {existingBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              </Button>
            </div>
            <div className="max-h-56 overflow-y-auto space-y-1">
              {existingResults.map((r) => (
                <button key={r.user_id} type="button" onClick={() => { setExistingPick(r); }}
                  className={`w-full rounded-md border p-2 text-left text-body-sm ${existingPick?.user_id === r.user_id ? 'border-primary bg-accent' : 'border-border'}`}>
                  <span className="font-medium">{r.full_name || '—'}</span>
                  <span className="block text-body-xs text-muted-foreground">{r.email}{r.phone ? ` · ${r.phone}` : ''}</span>
                </button>
              ))}
              {existingResults.length === 0 && <p className="text-body-xs text-muted-foreground">No results yet.</p>}
            </div>
            {existingPick && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Role</Label>
                  <Select value={existingRole} onValueChange={setExistingRole}>
                    <SelectTrigger className="h-10"><SelectValue placeholder="Role" /></SelectTrigger>
                    <SelectContent>{staffRoles.map((r) => <SelectItem key={r.value_code} value={r.value_code}>{r.value_label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Branch</Label>
                  <Select value={existingBranch} onValueChange={setExistingBranch}>
                    <SelectTrigger className="h-10"><SelectValue placeholder="Branch" /></SelectTrigger>
                    <SelectContent>{branches.map((b: any) => <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsExistingOpen(false)}>Cancel</Button>
            <Button onClick={linkExisting} disabled={!existingPick || existingBusy}>Add to clinic</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-lg">Staff Members</CardTitle>
                <SectionInfoTooltip
                  title="Staff & Clinical Team Members"
                  description="Register front desk receptionists, nurses, aestheticians, cosmetologists, and clinic managers."
                  guidelines={[
                    'Assign appropriate roles to control app access and procedure execution permissions',
                    'Staff are linked to a primary branch for scheduling and roster management',
                    'Nurses and aestheticians registered here can be selected for procedure execution'
                  ]}
                  example="Receptionist (Appointments & Billing), Laser Aesthetician (Procedures)"
                />
              </div>
              <CardDescription>
                Add receptionists, nurses, and other staff. This step is optional.
              </CardDescription>
            </div>
            <Button onClick={() => setIsDialogOpen(true)} disabled={branches.length === 0}>
              <Plus className="h-4 w-4 mr-2" />
              Add Staff
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {branches.length === 0 ? (
            <div className="text-center py-8">
              <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="font-medium mb-2">No Branches Available</h3>
              <p className="text-sm text-muted-foreground">
                Please add a branch first before adding staff members.
              </p>
            </div>
          ) : isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : staff.length === 0 ? (
            <div className="text-center py-8">
              <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="font-medium mb-2">No Staff Members</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Add staff members to help run your clinic
              </p>
              <Button onClick={() => setIsDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add First Staff Member
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {staff.map((member: any) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between p-4 rounded-lg border"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <span className="text-sm font-medium text-primary">
                        {member.full_name?.charAt(0)?.toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{member.full_name}</span>
                        <Badge className={getRoleBadgeColor(member.staff_role)}>
                          {staffRoleLabel(member.staff_role)}
                        </Badge>
                        <Badge variant={member.is_active ? 'default' : 'secondary'}>
                          {member.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <span>{member.email}</span>
                        <span>•</span>
                        <span>{member.branch?.branch_name}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Staff Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Staff Member</DialogTitle>
            <DialogDescription>
              Create a new staff account with login credentials
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="full_name">Full Name *</Label>
                <Input
                  id="full_name"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  placeholder="John Doe"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="john@clinic.com"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground px-2 py-2 border rounded-md bg-muted/40 shrink-0">+91</span>
                  <Input
                    id="phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={(formData.phone || '').replace(/^\+91/, '').replace(/\D/g, '').slice(0, 10)}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                    placeholder="9876543210"
                  />
                </div>
                {formData.phone && formData.phone.replace(/^\+91/, '').replace(/\D/g, '').length !== 10 && (
                  <p className="text-[11px] text-destructive">Phone number must be exactly 10 digits</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="staff_role">Role *</Label>
                <Select
                  value={formData.staff_role}
                  onValueChange={(value) => setFormData({ ...formData, staff_role: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    {staffRoles.map((role) => (
                      <SelectItem key={role.value_code} value={role.value_code}>
                        {role.value_label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="branch_id">Branch *</Label>
              <Select
                value={formData.branch_id}
                onValueChange={(value) => setFormData({ ...formData, branch_id: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select branch" />
                </SelectTrigger>
                <SelectContent>
                  {branches.map((branch: any) => (
                    <SelectItem key={branch.id} value={branch.id}>
                      {branch.branch_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Additional notes about this staff member"
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={resetForm}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={createMutation.isPending || isCheckingEmail}>
              {(createMutation.isPending || isCheckingEmail) && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {isCheckingEmail ? 'Verifying email...' : 'Create Staff'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Credentials Modal */}
      {createdStaff && (
        <CredentialsModal
          open={showCredentials}
          onClose={() => {
            setShowCredentials(false);
            setCreatedStaff(null);
          }}
          email={createdStaff.email}
          password={createdStaff.password}
          userType="staff"
          userName={createdStaff.name}
        />
      )}
    </div>
  );
}
