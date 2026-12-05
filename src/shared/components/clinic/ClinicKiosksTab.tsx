import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Monitor, Plus, Copy, Key, Settings } from 'lucide-react';
import { toast } from 'sonner';
import { EditKioskDialog } from '@/components/doctor/kiosk/EditKioskDialog';
import { useAuth } from '@/shared/hooks';

export interface ClinicKiosksTabProps {
  clinicId: string;
}

export const ClinicKiosksTab = ({ clinicId }: ClinicKiosksTabProps) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState<any>(null);
  const [formData, setFormData] = useState({
    device_name: '',
    branch_id: '',
    login_pin: '',
  });

  // Fetch branches for this clinic
  const { data: branches } = useQuery({
    queryKey: ['clinic-branches-by-clinic', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('*')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('branch_name');
      
      if (error) throw error;
      return data;
    },
    enabled: !!clinicId,
  });

  // Get doctors for this clinic (for creating new kiosks)
  const { data: clinicDoctors } = useQuery({
    queryKey: ['clinic-doctors', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('doctor_profiles')
        .select('user_id')
        .eq('clinic_id', clinicId);
      
      if (error) throw error;
      return data;
    },
    enabled: !!clinicId,
  });

  // Fetch kiosk devices directly by clinic_id
  const { data: devices, isLoading } = useQuery({
    queryKey: ['clinic-kiosk-devices', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('kiosk_devices')
        .select(`
          *, 
          clinic_branches(branch_name),
          branch_staff(full_name, email)
        `)
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data;
    },
    enabled: !!clinicId,
  });

  // Create kiosk device mutation
  const createDeviceMutation = useMutation({
    mutationFn: async (deviceData: any) => {
      let doctorId = user?.id;
      
      const isUserInClinic = clinicDoctors?.some(d => d.user_id === user?.id);
      if (!isUserInClinic) {
        doctorId = clinicDoctors?.[0]?.user_id;
      }
      
      if (!doctorId) throw new Error('No doctors in clinic');

      const branchCode = branches?.find(b => b.id === deviceData.branch_id)?.branch_code || 'MAIN';
      const timestamp = Date.now().toString().slice(-4);
      const deviceCode = `KIOSK-${branchCode}-${timestamp}`;

      const { error } = await supabase
        .from('kiosk_devices')
        .insert({
          doctor_id: doctorId,
          clinic_id: clinicId,
          branch_id: deviceData.branch_id || null,
          device_name: deviceData.device_name,
          device_code: deviceCode,
          login_pin: deviceData.login_pin,
          status: 'active',
        });
      
      if (error) throw error;
      return { deviceCode, pin: deviceData.login_pin };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['clinic-kiosk-devices'] });
      toast.success(
        <div>
          <p className="font-semibold">Device Code: {data.deviceCode}</p>
          <p>PIN: {data.pin}</p>
          <p className="text-xs mt-2">Save these credentials!</p>
        </div>,
        { duration: 10000 }
      );
      handleCloseDialog();
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to create device');
    },
  });

  // Update device mutation
  const updateDeviceMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: any }) => {
      const { error } = await supabase
        .from('kiosk_devices')
        .update(updates)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clinic-kiosk-devices'] });
      toast.success('Device updated successfully');
      setEditDialogOpen(false);
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to update device');
    },
  });

  // Reset PIN mutation
  const resetPinMutation = useMutation({
    mutationFn: async ({ id, pin }: { id: string; pin: string }) => {
      const { error } = await supabase
        .from('kiosk_devices')
        .update({ login_pin: pin })
        .eq('id', id);
      if (error) throw error;
      return pin;
    },
    onSuccess: (pin) => {
      queryClient.invalidateQueries({ queryKey: ['clinic-kiosk-devices'] });
      toast.success('PIN reset successfully', { description: `New PIN: ${pin}`, duration: 10000 });
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to reset PIN');
    },
  });

  // Unbind device mutation
  const unbindDeviceMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('kiosk_devices')
        .update({
          device_uuid: null,
          device_model: null,
          device_platform: null,
          is_device_locked: false,
          device_locked_at: null,
        })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clinic-kiosk-devices'] });
      toast.success('Device unbound successfully');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to unbind device');
    },
  });

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setFormData({ device_name: '', branch_id: '', login_pin: '' });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(formData.login_pin)) {
      toast.error('PIN must be exactly 6 digits');
      return;
    }
    createDeviceMutation.mutate(formData);
  };

  const generateRandomPin = () => {
    const pin = Math.floor(100000 + Math.random() * 900000).toString();
    setFormData({ ...formData, login_pin: pin });
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard`);
  };

  const handleEdit = (device: any) => {
    setEditingDevice(device);
    setEditDialogOpen(true);
  };

  const getStatusBadge = (status: string) => {
    const colors = {
      active: 'bg-scoring-excellent/10 text-scoring-excellent',
      inactive: 'bg-muted text-muted-foreground',
      maintenance: 'bg-scoring-average/10 text-scoring-average',
    };
    return colors[status as keyof typeof colors] || colors.inactive;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Kiosk Devices</h3>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-4 w-4 mr-2" />
              Add Kiosk Device
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Kiosk Device</DialogTitle>
            </DialogHeader>
            
            <form onSubmit={handleSubmit} className="space-y-4">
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
                <Label>Branch (Optional)</Label>
                <Select
                  value={formData.branch_id}
                  onValueChange={(value) => setFormData({ ...formData, branch_id: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select branch" />
                  </SelectTrigger>
                  <SelectContent>
                    {branches?.map((branch) => (
                      <SelectItem key={branch.id} value={branch.id}>
                        {branch.branch_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label>6-Digit PIN *</Label>
                <div className="flex gap-2">
                  <Input
                    type="text"
                    value={formData.login_pin}
                    onChange={(e) => setFormData({ ...formData, login_pin: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                    placeholder="Enter 6-digit PIN"
                    maxLength={6}
                    required
                  />
                  <Button type="button" variant="outline" onClick={generateRandomPin}>
                    <Key className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              
              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={handleCloseDialog}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createDeviceMutation.isPending}>
                  {createDeviceMutation.isPending ? 'Creating...' : 'Create Device'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="pt-6">
          {isLoading ? (
            <div className="text-center py-8">Loading devices...</div>
          ) : devices && devices.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Device Name</TableHead>
                  <TableHead>Device Code</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead>Assigned Staff</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {devices.map((device: any) => (
                  <TableRow key={device.id}>
                    <TableCell className="font-medium">{device.device_name}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <code className="text-xs bg-muted px-2 py-1 rounded">
                          {device.device_code}
                        </code>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-6 w-6"
                          onClick={() => copyToClipboard(device.device_code, 'Device code')}
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell>
                      {device.clinic_branches?.branch_name || (
                        <span className="text-muted-foreground">Main Clinic</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {device.branch_staff ? (
                        <div className="text-sm">
                          <p className="font-medium">{device.branch_staff.full_name}</p>
                          <p className="text-xs text-muted-foreground">{device.branch_staff.email}</p>
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-sm">Not assigned</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusBadge(device.status)}>
                        {device.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEdit(device)}
                      >
                        <Settings className="h-4 w-4 mr-2" />
                        Edit
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12">
              <Monitor className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No kiosk devices yet</p>
              <p className="text-sm text-muted-foreground">Click "Add Kiosk Device" to create your first device</p>
            </div>
          )}
        </CardContent>
      </Card>

      {editingDevice && (
        <EditKioskDialog
          open={editDialogOpen}
          onOpenChange={setEditDialogOpen}
          device={editingDevice}
          branches={branches || []}
          onSave={(id, updates) => updateDeviceMutation.mutate({ id, updates })}
          onResetPin={(id, pin) => resetPinMutation.mutate({ id, pin })}
          onUnbindDevice={(id) => unbindDeviceMutation.mutate(id)}
          isPending={updateDeviceMutation.isPending || resetPinMutation.isPending || unbindDeviceMutation.isPending}
        />
      )}
    </div>
  );
};

export default ClinicKiosksTab;
