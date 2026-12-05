import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { Copy, Check } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ALL_STAFF_ROLES, STAFF_ROLE_LABELS, StaffRole } from '@/config/roleConfig';
import { extractFunctionError } from '@/lib/supabaseFunctionError';

interface AddStaffDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const AddStaffDialog: React.FC<AddStaffDialogProps> = ({ open, onOpenChange }) => {
  const queryClient = useQueryClient();
  const [showPassword, setShowPassword] = useState(false);
  const [generatedPassword, setGeneratedPassword] = useState('');
  const [copiedPassword, setCopiedPassword] = useState(false);
  const [selectedClinicFilter, setSelectedClinicFilter] = useState<string>('all');
  const [formData, setFormData] = useState({
    branch_id: '',
    email: '',
    full_name: '',
    phone: '',
    staff_role: 'front_desk' as StaffRole,
    notes: '',
  });

  // Fetch all clinics for the filter
  const { data: clinics } = useQuery({
    queryKey: ['all-clinics-for-staff'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinics')
        .select('id, clinic_name, clinic_code')
        .eq('is_active', true)
        .order('clinic_name', { ascending: true });
      
      if (error) throw error;
      return data;
    },
  });

  // Fetch all branches with doctor info
  const { data: branches } = useQuery({
    queryKey: ['all-branches'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('id, branch_name, branch_code, doctor_id, clinic_id, profiles!clinic_branches_doctor_id_fkey(full_name)')
        .eq('is_active', true)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data;
    },
  });

  // Filter branches by selected clinic
  const filteredBranches = branches?.filter(b => 
    selectedClinicFilter === 'all' || b.clinic_id === selectedClinicFilter
  );

  const createStaffMutation = useMutation({
    mutationFn: async (staffData: typeof formData) => {
      const normalizedEmail = staffData.email.trim().toLowerCase();
      if (!normalizedEmail) throw new Error('Email is required');

      // 1. Client-side pre-check via RPC check_email_available
      const { data: checkRes, error: checkErr } = await (supabase.rpc as any)('check_email_available', {
        p_email: normalizedEmail,
      });

      if (!checkErr && checkRes && !checkRes.available) {
        throw new Error(checkRes.reason || 'An account with this email address already exists. Every individual must have their own unique email ID.');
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

      const branch = branches?.find(b => b.id === staffData.branch_id);
      if (!branch) throw new Error('Branch not found');

      const { data, error } = await supabase.functions.invoke('register-branch-staff', {
        body: {
          ...staffData,
          email: normalizedEmail,
          doctor_id: branch.doctor_id,
        },
      });

      if (error) {
        const errorMsg = await extractFunctionError(error);
        throw new Error(errorMsg);
      }
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin-staff'] });
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-user-stats'] });
      setGeneratedPassword(data.temporary_password);
      setShowPassword(true);
      toast.success('Staff member created successfully');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to create staff');
    },
  });

  const handleClose = () => {
    setFormData({
      branch_id: '',
      email: '',
      full_name: '',
      phone: '',
      staff_role: 'front_desk',
      notes: '',
    });
    setSelectedClinicFilter('all');
    setShowPassword(false);
    setGeneratedPassword('');
    setCopiedPassword(false);
    onOpenChange(false);
  };

  const handleCopyPassword = async () => {
    await navigator.clipboard.writeText(generatedPassword);
    setCopiedPassword(true);
    toast.success('Password copied to clipboard');
    setTimeout(() => setCopiedPassword(false), 2000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createStaffMutation.mutate(formData);
  };

  // Password display dialog
  if (showPassword) {
    return (
      <Dialog open={showPassword} onOpenChange={handleClose}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Staff Member Created</DialogTitle>
            <DialogDescription>
              Share this temporary password with {formData.full_name}. They should change it after first login.
            </DialogDescription>
          </DialogHeader>
          
          <Alert className="bg-muted">
            <AlertDescription className="space-y-3">
              <div className="space-y-1">
                <p className="text-sm font-medium">Email:</p>
                <p className="font-mono text-sm">{formData.email}</p>
              </div>
              
              <div className="space-y-1">
                <p className="text-sm font-medium">Temporary Password:</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 rounded bg-background px-3 py-2 text-sm font-mono">
                    {generatedPassword}
                  </code>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleCopyPassword}
                  >
                    {copiedPassword ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
            </AlertDescription>
          </Alert>
          
          <div className="flex justify-end">
            <Button onClick={handleClose}>Done</Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add New Staff Member</DialogTitle>
          <DialogDescription>
            Create a new staff account. A temporary password will be generated.
          </DialogDescription>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Filter by Clinic</Label>
              <Select
                value={selectedClinicFilter}
                onValueChange={(value) => {
                  setSelectedClinicFilter(value);
                  setFormData({ ...formData, branch_id: '' }); // Reset branch when clinic changes
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="All clinics" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Clinics</SelectItem>
                  {clinics?.map((clinic) => (
                    <SelectItem key={clinic.id} value={clinic.id}>
                      {clinic.clinic_name} ({clinic.clinic_code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Branch *</Label>
              <Select
                value={formData.branch_id}
                onValueChange={(value) => setFormData({ ...formData, branch_id: value })}
                required
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select branch" />
                </SelectTrigger>
                <SelectContent>
                  {filteredBranches?.map((branch) => (
                    <SelectItem key={branch.id} value={branch.id}>
                      {branch.branch_name} ({branch.branch_code}) - Dr. {branch.profiles?.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Full Name *</Label>
              <Input
                value={formData.full_name}
                onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                placeholder="Staff member name"
                required
              />
            </div>
            
            <div className="space-y-2">
              <Label>Email *</Label>
              <Input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="email@example.com"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Phone</Label>
              <Input
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="Contact number"
              />
            </div>
            
            <div className="space-y-2">
              <Label>Role *</Label>
              <Select
                value={formData.staff_role}
                onValueChange={(value: StaffRole) => 
                  setFormData({ ...formData, staff_role: value })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[...ALL_STAFF_ROLES].sort((a, b) => STAFF_ROLE_LABELS[a].localeCompare(STAFF_ROLE_LABELS[b])).map((role) => (
                    <SelectItem key={role} value={role}>
                      {STAFF_ROLE_LABELS[role]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          
          <div className="space-y-2">
            <Label>Notes</Label>
            <Textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Additional notes..."
              rows={3}
            />
          </div>
          
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={createStaffMutation.isPending}>
              {createStaffMutation.isPending ? 'Creating...' : 'Create Staff'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
