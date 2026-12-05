import React, { useState, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { ClinicLogoUpload } from '@/shared/components/clinic/ClinicLogoUpload';

interface AddClinicDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddClinicDialog({ open, onOpenChange }: AddClinicDialogProps) {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    clinic_name: '',
    address: '',
    phone: '',
    email: '',
    clinic_logo_url: null as string | null,
    owner_id: '',
  });

  // Fetch unassigned doctors (doctors without a clinic or verified doctors)
  const { data: availableDoctors } = useQuery({
    queryKey: ['available-doctors-for-clinic'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('doctor_profiles')
        .select(`
          user_id,
          is_verified,
          profile:profiles!doctor_profiles_user_id_fkey(
            full_name,
            email
          )
        `)
        .eq('is_verified', true)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data;
    },
    enabled: open,
  });

  const createClinicMutation = useMutation({
    mutationFn: async () => {
      // Generate clinic code using the database function
      const { data: codeData, error: codeError } = await supabase.rpc('generate_clinic_code');
      if (codeError) throw codeError;

      const clinicCode = codeData;

      // Create clinic
      const { data: clinic, error: clinicError } = await supabase
        .from('clinics')
        .insert({
          clinic_name: formData.clinic_name,
          clinic_code: clinicCode,
          address: formData.address || null,
          phone: formData.phone || null,
          email: formData.email || null,
          clinic_logo_url: formData.clinic_logo_url,
          is_active: true,
        })
        .select()
        .single();

      if (clinicError) throw clinicError;

      // If owner selected, update their doctor_profile
      if (formData.owner_id) {
        const { error: ownerError } = await supabase
          .from('doctor_profiles')
          .update({
            clinic_id: clinic.id,
            is_clinic_owner: true,
            clinic_name: formData.clinic_name,
            clinic_address: formData.address || null,
            clinic_logo_url: formData.clinic_logo_url,
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', formData.owner_id);

        if (ownerError) throw ownerError;

        // Add to clinic_admins table
        const { error: adminError } = await supabase
          .from('clinic_admins')
          .insert({
            clinic_id: clinic.id,
            user_id: formData.owner_id,
            admin_role: 'owner',
          });

        if (adminError) throw adminError;
      }

      // Automatically create the initial Main Branch so staff/kiosks/schedules have a default branch
      try {
        await supabase
          .from('clinic_branches')
          .insert({
            clinic_id: clinic.id,
            branch_name: 'Main Branch',
            branch_code: 'MAIN',
            address: formData.address || null,
            phone: formData.phone || null,
            email: formData.email || null,
            is_active: true,
            doctor_id: formData.owner_id || null,
          });
      } catch (branchErr) {
        console.warn('[AddClinicDialog] Non-fatal error creating default branch:', branchErr);
      }

      return clinic;
    },
    onSuccess: (clinic) => {
      isSubmittingRef.current = false;
      queryClient.invalidateQueries({ queryKey: ['admin-clinics'] });
      queryClient.invalidateQueries({ queryKey: ['available-doctors-for-clinic'] });
      toast.success(`Clinic "${clinic.clinic_name}" created with code: ${clinic.clinic_code}`);
      handleClose();
    },
    onError: (error: any) => {
      isSubmittingRef.current = false;
      toast.error(error.message || 'Failed to create clinic');
    },
  });

  const handleClose = () => {
    setFormData({
      clinic_name: '',
      address: '',
      phone: '',
      email: '',
      clinic_logo_url: null,
      owner_id: '',
    });
    onOpenChange(false);
  };

  const isSubmittingRef = useRef(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current) return;
    if (!formData.clinic_name.trim()) {
      toast.error('Clinic name is required');
      return;
    }
    isSubmittingRef.current = true;
    createClinicMutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Create New Clinic</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            <ClinicLogoUpload
              logoUrl={formData.clinic_logo_url}
              onLogoUrlChange={(url) => setFormData({ ...formData, clinic_logo_url: url })}
            />
            
            <div className="space-y-2">
              <Label>Clinic Name *</Label>
              <Input
                value={formData.clinic_name}
                onChange={(e) => setFormData({ ...formData, clinic_name: e.target.value })}
                placeholder="Enter clinic name"
                required
              />
            </div>

            <div className="space-y-2">
              <Label>Address</Label>
              <Textarea
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="Enter clinic address"
                rows={2}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="Phone number"
                />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="clinic@example.com"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Assign Owner (Optional)</Label>
              <Select
                value={formData.owner_id}
                onValueChange={(value) => setFormData({ ...formData, owner_id: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a doctor as owner" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">No owner (assign later)</SelectItem>
                  {availableDoctors?.map((doctor: any) => (
                    <SelectItem key={doctor.user_id} value={doctor.user_id}>
                      {doctor.profile?.full_name || doctor.profile?.email || 'Unknown'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                You can assign an existing verified doctor as the clinic owner
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={createClinicMutation.isPending}>
              {createClinicMutation.isPending ? 'Creating...' : 'Create Clinic'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
