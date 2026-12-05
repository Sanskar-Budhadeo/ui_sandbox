import { doctorClinicId } from '@/lib/doctorClinic';
import React, { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';

interface EditKioskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kiosk: any;
}

export const EditKioskDialog: React.FC<EditKioskDialogProps> = ({ open, onOpenChange, kiosk }) => {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    branch_id: '',
    device_name: '',
    staff_id: '',
    is_active: true,
  });

  // Fetch branches for selected doctor
  const { data: branches } = useQuery({
    queryKey: ['doctor-branches', kiosk?.doctor_id],
    queryFn: async () => {
      if (!kiosk?.doctor_id) return [];
      
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('id, branch_name, branch_code')
        .eq('clinic_id', await doctorClinicId(kiosk.doctor_id))
        .eq('is_active', true)
        .order('branch_name');
      
      if (error) throw error;
      return data;
    },
    enabled: !!kiosk?.doctor_id && open,
  });

  // Fetch receptionist staff from the selected branch
  const { data: staffMembers } = useQuery({
    queryKey: ['branch-staff', formData.branch_id],
    queryFn: async () => {
      if (!formData.branch_id) return [];
      
      const { data, error } = await supabase
        .from('branch_staff')
        .select('id, full_name, email, staff_role')
        .eq('branch_id', formData.branch_id)
        .eq('is_active', true)
        .eq('staff_role', 'receptionist')
        .order('full_name');
      
      if (error) throw error;
      return data;
    },
    enabled: !!formData.branch_id && open,
  });

  useEffect(() => {
    if (kiosk) {
      setFormData({
        branch_id: kiosk.branch_id || '',
        device_name: kiosk.device_name || '',
        staff_id: kiosk.staff_id || '',
        is_active: kiosk.is_active ?? true,
      });
    }
  }, [kiosk]);

  const updateKioskMutation = useMutation({
    mutationFn: async (kioskData: typeof formData) => {
      const { error } = await supabase
        .from('kiosk_devices')
        .update(kioskData as any)
        .eq('id', kiosk.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-kiosks'] });
      toast.success('Kiosk updated successfully');
      onOpenChange(false);
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to update kiosk');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateKioskMutation.mutate(formData);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit Kiosk Device</DialogTitle>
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
                    {branch.branch_name} ({branch.branch_code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Device Name *</Label>
            <Input
              value={formData.device_name}
              onChange={(e) => setFormData({ ...formData, device_name: e.target.value })}
              placeholder="e.g., Reception Kiosk 1"
              required
            />
          </div>

          <div className="space-y-2">
            <Label>Assigned Staff (Receptionist)</Label>
            <Select
              value={formData.staff_id || undefined}
              onValueChange={(value) => setFormData({ ...formData, staff_id: value === "none" ? null : value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select receptionist (optional)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {staffMembers?.map((staff) => (
                  <SelectItem key={staff.id} value={staff.id}>
                    {staff.full_name} ({staff.email})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Assign a receptionist to automatically log them in when this kiosk is accessed
            </p>
          </div>

          <div className="flex items-center justify-between space-x-2 p-4 bg-muted rounded-lg">
            <div className="space-y-0.5">
              <Label>Active Status</Label>
              <p className="text-sm text-muted-foreground">
                Inactive kiosks cannot be used for patient sessions
              </p>
            </div>
            <Switch
              checked={formData.is_active}
              onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
            />
          </div>

          {kiosk?.device_code && (
            <div className="p-4 bg-muted rounded-lg space-y-2">
              <Label>Device Code (Read-only)</Label>
              <p className="font-mono text-sm">{kiosk.device_code}</p>
            </div>
          )}
          
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateKioskMutation.isPending}>
              {updateKioskMutation.isPending ? 'Updating...' : 'Update Kiosk'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
