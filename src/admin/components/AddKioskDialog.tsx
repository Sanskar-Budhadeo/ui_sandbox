import { doctorClinicId } from '@/lib/doctorClinic';
import React, { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { Device } from '@capacitor/device';

interface AddKioskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface DeviceInfo {
  uuid: string;
  model: string;
  platform: string;
}

export const AddKioskDialog: React.FC<AddKioskDialogProps> = ({ open, onOpenChange }) => {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    doctor_id: '',
    branch_id: '',
    staff_id: '',
    device_name: '',
    device_password: '',
    device_uuid: '',
    device_model: '',
    device_platform: '',
  });
  const [generatedCode, setGeneratedCode] = useState<string>('');
  const [deviceInfo, setDeviceInfo] = useState<DeviceInfo | null>(null);

  // Get device info on mount
  useEffect(() => {
    if (open) {
      const getDeviceInfo = async () => {
        try {
          const info = await Device.getId();
          const deviceData = await Device.getInfo();
          
          const detectedDevice: DeviceInfo = {
            uuid: info.identifier,
            model: deviceData.model,
            platform: deviceData.platform
          };
          
          setDeviceInfo(detectedDevice);
          
          // Auto-populate device info
          setFormData(prev => ({
            ...prev,
            device_name: `${deviceData.model} - Kiosk`,
            device_uuid: detectedDevice.uuid,
            device_model: detectedDevice.model,
            device_platform: detectedDevice.platform
          }));
          
          toast.info(`Device detected: ${deviceData.model}`);
        } catch (error) {
          console.error('Error detecting device:', error);
          // Fallback for web
          const webUuid = `web-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
          setFormData(prev => ({
            ...prev,
            device_uuid: webUuid,
            device_model: 'Web Browser',
            device_platform: 'web'
          }));
        }
      };
      
      getDeviceInfo();
    }
  }, [open]);

  // Fetch all doctors
  const { data: doctors } = useQuery({
    queryKey: ['all-doctors'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('doctor_profiles')
        .select('id, user_id, profiles!user_id(full_name, email)')
        .eq('is_verified', true)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data;
    },
  });

  // Fetch branches for selected doctor
  const { data: branches } = useQuery({
    queryKey: ['doctor-branches', formData.doctor_id],
    queryFn: async () => {
      if (!formData.doctor_id) return [];
      
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('id, branch_name, branch_code')
        .eq('clinic_id', await doctorClinicId(formData.doctor_id))
        .eq('is_active', true)
        .order('branch_name');
      
      if (error) throw error;
      return data;
    },
    enabled: !!formData.doctor_id,
  });

  // Fetch staff for selected branch
  const { data: staff } = useQuery({
    queryKey: ['branch-staff', formData.branch_id],
    queryFn: async () => {
      if (!formData.branch_id) return [];
      
      const { data, error } = await supabase
        .from('branch_staff')
        .select('id, user_id, full_name, email, staff_role')
        .eq('branch_id', formData.branch_id)
        .eq('is_active', true)
        .eq('staff_role', 'receptionist')
        .order('full_name');
      
      if (error) throw error;
      return data;
    },
    enabled: !!formData.branch_id,
  });

  const registerKioskMutation = useMutation({
    mutationFn: async (kioskData: typeof formData) => {
      // Map form fields to match edge function expectations
      const requestBody = {
        doctor_id: kioskData.doctor_id,
        device_name: kioskData.device_name,
        branch_id: kioskData.branch_id,
        staff_id: kioskData.staff_id || null,
        password: kioskData.device_password,  // Map device_password to password
        device_uuid: kioskData.device_uuid,
        device_model: kioskData.device_model,
        device_platform: kioskData.device_platform,
      };
      
      const { data, error } = await supabase.functions.invoke('register-kiosk-device', {
        body: requestBody,
      });
      
      if (error) {
        let errorMsg = error.message;
        try {
          if ('context' in error) {
            const errorJson = await (error as any).context.json();
            if (errorJson?.error) {
              errorMsg = errorJson.error;
            }
          }
        } catch {}
        throw new Error(errorMsg);
      }
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin-kiosks'] });
      setGeneratedCode(data.device_code);
      toast.success('Kiosk device registered successfully');
      
      // Don't close immediately so user can see the generated code
      setTimeout(() => {
        handleClose();
      }, 5000);
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to register kiosk device');
    },
  });

  const handleClose = () => {
    setFormData({
      doctor_id: '',
      branch_id: '',
      staff_id: '',
      device_name: '',
      device_password: '',
      device_uuid: '',
      device_model: '',
      device_platform: '',
    });
    setGeneratedCode('');
    setDeviceInfo(null);
    onOpenChange(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    registerKioskMutation.mutate(formData);
  };

  if (generatedCode) {
    return (
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Kiosk Device Registered Successfully!</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="p-4 bg-muted rounded-lg space-y-2">
              <Label>Device Code (Save this!)</Label>
              <p className="text-2xl font-mono font-bold text-center py-4 bg-background rounded">
                {generatedCode}
              </p>
              <p className="text-sm text-muted-foreground">
                Use this code to log in to the kiosk device. This code will not be shown again.
              </p>
            </div>

            <div className="p-4 bg-muted rounded-lg space-y-2">
              <Label>Device Password</Label>
              <p className="font-mono text-sm break-all">
                {formData.device_password}
              </p>
            </div>

            <Button onClick={handleClose} className="w-full">
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Register New Kiosk Device</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Device Detection Info */}
          {deviceInfo && (
            <div className="p-3 bg-muted rounded-lg">
              <div className="flex items-center gap-2 text-sm">
                <Smartphone className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">Device Detected:</span>
                <span className="text-muted-foreground">{deviceInfo.model}</span>
                <Badge variant="outline" className="font-mono text-xs">
                  {deviceInfo.uuid.substring(0, 12)}...
                </Badge>
              </div>
            </div>
          )}
          
          <div className="space-y-2">
            <Label>Doctor *</Label>
            <Select
              value={formData.doctor_id}
              onValueChange={(value) => setFormData({ ...formData, doctor_id: value, branch_id: '' })}
              required
            >
              <SelectTrigger>
                <SelectValue placeholder="Select doctor" />
              </SelectTrigger>
              <SelectContent>
                {doctors?.map((doctor) => (
                  <SelectItem key={doctor.user_id} value={doctor.user_id}>
                    {doctor.profiles?.full_name || doctor.profiles?.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Branch *</Label>
            <Select
              value={formData.branch_id}
              onValueChange={(value) => setFormData({ ...formData, branch_id: value, staff_id: '' })}
              required
              disabled={!formData.doctor_id}
            >
              <SelectTrigger>
                <SelectValue placeholder={formData.doctor_id ? "Select branch" : "Select doctor first"} />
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
            <Label>Assigned Staff (Receptionist)</Label>
            <Select
              value={formData.staff_id}
              onValueChange={(value) => setFormData({ ...formData, staff_id: value })}
              disabled={!formData.branch_id}
            >
              <SelectTrigger>
                <SelectValue placeholder={formData.branch_id ? "Select staff (optional)" : "Select branch first"} />
              </SelectTrigger>
              <SelectContent>
                {staff?.map((s) => (
                  <SelectItem key={s.user_id} value={s.user_id}>
                    {s.full_name} ({s.email})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Optional: Assign a receptionist to this kiosk device
            </p>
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
            <Label>Device Password *</Label>
            <Input
              type="password"
              value={formData.device_password}
              onChange={(e) => setFormData({ ...formData, device_password: e.target.value })}
              placeholder="Enter a secure password"
              required
              minLength={8}
            />
            <p className="text-xs text-muted-foreground">
              Minimum 8 characters. This password will be used to log in to the kiosk device.
            </p>
          </div>
          
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={registerKioskMutation.isPending}>
              {registerKioskMutation.isPending ? 'Registering...' : 'Register Kiosk'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};