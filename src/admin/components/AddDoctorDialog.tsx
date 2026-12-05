import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { CredentialsModal } from '@/components/modals/CredentialsModal';
import { extractFunctionError } from '@/lib/supabaseFunctionError';

interface AddDoctorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  preselectedClinicId?: string;
}

export const AddDoctorDialog: React.FC<AddDoctorDialogProps> = ({ 
  open, 
  onOpenChange,
  preselectedClinicId 
}) => {
  const queryClient = useQueryClient();
  const [showCredentials, setShowCredentials] = useState(false);
  const [credentials, setCredentials] = useState({ email: '', password: '', name: '' });
  const [formData, setFormData] = useState({
    clinic_id: preselectedClinicId || '',
    full_name: '',
    email: '',
    phone: '',
    medical_license_number: '',
    specialization: '',
  });

  // Fetch all active clinics
  const { data: clinics } = useQuery({
    queryKey: ['all-clinics-for-doctor'],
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

  const createDoctorMutation = useMutation({
    mutationFn: async (doctorData: typeof formData) => {
      const normalizedEmail = doctorData.email.trim().toLowerCase();
      if (!normalizedEmail) throw new Error('Email is required');

      // 1. Pre-check email availability via RPC check_email_available
      const { data: checkRes, error: checkErr } = await (supabase.rpc as any)('check_email_available', {
        p_email: normalizedEmail,
      });

      if (!checkErr && checkRes && !checkRes.available) {
        throw new Error(checkRes.reason || 'An account with this email already exists. Every individual must have their own unique email ID.');
      }

      // Convert comma-separated specialization to array
      const specializationArray = doctorData.specialization
        .split(',')
        .map(s => s.trim())
        .filter(s => s.length > 0);

      const { data, error } = await supabase.functions.invoke('register-clinic-doctor', {
        body: {
          clinic_id: doctorData.clinic_id,
          email: normalizedEmail,
          full_name: doctorData.full_name,
          phone: doctorData.phone || null,
          medical_license_number: doctorData.medical_license_number,
          specialization: specializationArray,
        },
      });

      if (error) {
        const errorMsg = await extractFunctionError(error);
        throw new Error(errorMsg);
      }
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin-doctors'] });
      queryClient.invalidateQueries({ queryKey: ['admin-doctor-stats'] });
      setCredentials({
        email: formData.email,
        password: data.temporary_password,
        name: formData.full_name,
      });
      setShowCredentials(true);
      toast.success('Doctor account created successfully');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to create doctor account');
    },
  });

  const handleClose = () => {
    setFormData({
      clinic_id: preselectedClinicId || '',
      full_name: '',
      email: '',
      phone: '',
      medical_license_number: '',
      specialization: '',
    });
    setShowCredentials(false);
    setCredentials({ email: '', password: '', name: '' });
    onOpenChange(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.clinic_id) {
      toast.error('Please select a clinic');
      return;
    }
    if (!formData.medical_license_number) {
      toast.error('Medical license number is required');
      return;
    }
    createDoctorMutation.mutate(formData);
  };

  // Credentials modal
  if (showCredentials) {
    return (
      <CredentialsModal
        open={showCredentials}
        onClose={handleClose}
        email={credentials.email}
        password={credentials.password}
        userType="doctor"
        userName={credentials.name}
      />
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add New Doctor</DialogTitle>
          <DialogDescription>
            Create a new doctor account and assign them to a clinic. A temporary password will be generated.
          </DialogDescription>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Clinic *</Label>
            <Select
              value={formData.clinic_id}
              onValueChange={(value) => setFormData({ ...formData, clinic_id: value })}
              disabled={!!preselectedClinicId}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select clinic" />
              </SelectTrigger>
              <SelectContent>
                {clinics?.map((clinic) => (
                  <SelectItem key={clinic.id} value={clinic.id}>
                    {clinic.clinic_name} ({clinic.clinic_code})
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
                placeholder="Dr. John Smith"
                required
              />
            </div>
            
            <div className="space-y-2">
              <Label>Email *</Label>
              <Input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="doctor@example.com"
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
              <Label>Medical License Number *</Label>
              <Input
                value={formData.medical_license_number}
                onChange={(e) => setFormData({ ...formData, medical_license_number: e.target.value })}
                placeholder="License number"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Specialization</Label>
            <Input
              value={formData.specialization}
              onChange={(e) => setFormData({ ...formData, specialization: e.target.value })}
              placeholder="Dermatology, Cosmetic Surgery (comma-separated)"
            />
            <p className="text-xs text-muted-foreground">
              Enter specializations separated by commas
            </p>
          </div>
          
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={createDoctorMutation.isPending}>
              {createDoctorMutation.isPending ? 'Creating...' : 'Create Doctor'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
