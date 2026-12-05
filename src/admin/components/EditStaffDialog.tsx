import React, { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { ALL_STAFF_ROLES, STAFF_ROLE_LABELS, StaffRole, normalizeStaffRole } from '@/config/roleConfig';

interface EditStaffDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staff: any;
}

export const EditStaffDialog: React.FC<EditStaffDialogProps> = ({ open, onOpenChange, staff }) => {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    branch_id: '',
    full_name: '',
    email: '',
    phone: '',
    staff_role: 'front_desk' as StaffRole,
    notes: '',
    is_active: true,
  });

  // Fetch all branches
  const { data: branches } = useQuery({
    queryKey: ['all-branches'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('id, branch_name, branch_code, doctor_id, profiles!clinic_branches_doctor_id_fkey(full_name)')
        .eq('is_active', true)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (staff) {
      setFormData({
        branch_id: staff.branch_id || '',
        full_name: staff.full_name || '',
        email: staff.email || '',
        phone: staff.phone || '',
        staff_role: normalizeStaffRole(staff.staff_role) || 'front_desk',
        notes: staff.notes || '',
        is_active: staff.is_active ?? true,
      });
    }
  }, [staff]);

  const updateStaffMutation = useMutation({
    mutationFn: async (staffData: typeof formData) => {
      const { error } = await supabase
        .from('branch_staff')
        .update(staffData)
        .eq('id', staff.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-staff'] });
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-user-stats'] });
      toast.success('Staff updated successfully');
      onOpenChange(false);
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to update staff');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateStaffMutation.mutate(formData);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit Staff Member</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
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
                {branches?.map((branch) => (
                  <SelectItem key={branch.id} value={branch.id}>
                    {branch.branch_name} ({branch.branch_code}) - Dr. {branch.profiles?.full_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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

          <div className="flex items-center justify-between space-x-2 p-4 bg-muted rounded-lg">
            <div className="space-y-0.5">
              <Label>Active Status</Label>
              <p className="text-sm text-muted-foreground">
                Inactive staff cannot log in to the system
              </p>
            </div>
            <Switch
              checked={formData.is_active}
              onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
            />
          </div>
          
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateStaffMutation.isPending}>
              {updateStaffMutation.isPending ? 'Updating...' : 'Update Staff'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
