import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertCircle, Key, RefreshCw, Unlink } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';

interface EditKioskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  device: any;
  branches: any[];
  onSave: (deviceId: string, updates: any) => void;
  onResetPin: (deviceId: string, newPin: string) => void;
  onUnbindDevice: (deviceId: string) => void;
  isPending: boolean;
}

export const EditKioskDialog = ({
  open,
  onOpenChange,
  device,
  branches,
  onSave,
  onResetPin,
  onUnbindDevice,
  isPending,
}: EditKioskDialogProps) => {
  const [formData, setFormData] = useState({
    device_name: '',
    branch_id: '',
    staff_id: '',
    status: 'active',
  });
  const [showPinReset, setShowPinReset] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [generatedPin, setGeneratedPin] = useState<string | null>(null);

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
    if (device && open) {
      setFormData({
        device_name: device.device_name || '',
        branch_id: device.branch_id || '',
        staff_id: device.staff_id || '',
        status: device.status || 'active',
      });
      setShowPinReset(false);
      setNewPin('');
      setGeneratedPin(null);
    }
  }, [device, open]);

  const handleGeneratePin = () => {
    const pin = Math.floor(100000 + Math.random() * 900000).toString();
    setNewPin(pin);
  };

  const handleResetPin = () => {
    if (!/^\d{6}$/.test(newPin)) {
      return;
    }
    setGeneratedPin(newPin);
    onResetPin(device.id, newPin);
    setShowPinReset(false);
  };

  const handleSave = () => {
    onSave(device.id, formData);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Kiosk Device</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {generatedPin && (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                <div className="space-y-1">
                  <p className="font-semibold">New PIN Generated:</p>
                  <code className="text-lg bg-muted px-3 py-1 rounded">{generatedPin}</code>
                  <p className="text-xs mt-2">
                    Save this PIN! It won't be shown again.
                  </p>
                </div>
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label>Device Name</Label>
            <Input
              value={formData.device_name}
              onChange={(e) => setFormData({ ...formData, device_name: e.target.value })}
              placeholder="e.g., Reception Kiosk 1"
            />
          </div>

          <div className="space-y-2">
            <Label>Branch</Label>
            <Select
              value={formData.branch_id || undefined}
              onValueChange={(value) =>
                setFormData({ ...formData, branch_id: value === "none" ? null : value })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select branch" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Main Clinic (No Branch)</SelectItem>
                {branches?.map((branch) => (
                  <SelectItem key={branch.id} value={branch.id}>
                    {branch.branch_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Status</Label>
            <Select
              value={formData.status}
              onValueChange={(value) => setFormData({ ...formData, status: value })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
                <SelectItem value="maintenance">Maintenance</SelectItem>
              </SelectContent>
            </Select>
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

          <div className="border-t pt-4 space-y-2">
            {!showPinReset ? (
              <>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => setShowPinReset(true)}
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Reset PIN
                </Button>
                
                {device.device_uuid && (
                  <Alert className="bg-muted">
                    <AlertDescription>
                      <div className="space-y-2">
                        <p className="text-xs">
                          This kiosk is currently bound to device: <code className="text-xs bg-background px-1 py-0.5 rounded">{device.device_uuid.slice(0, 8)}...</code>
                        </p>
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full"
                          onClick={() => {
                            if (confirm('Are you sure you want to unbind this device? The kiosk will be accessible from any device after unbinding.')) {
                              onUnbindDevice(device.id);
                            }
                          }}
                          disabled={isPending}
                        >
                          <Unlink className="h-4 w-4 mr-2" />
                          Unbind Device
                        </Button>
                      </div>
                    </AlertDescription>
                  </Alert>
                )}
              </>
            ) : (
              <div className="space-y-3">
                <Label>New 6-Digit PIN</Label>
                <div className="flex gap-2">
                  <Input
                    type="text"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit PIN"
                    maxLength={6}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleGeneratePin}
                  >
                    <Key className="h-4 w-4" />
                  </Button>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setShowPinReset(false);
                      setNewPin('');
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleResetPin}
                    disabled={!/^\d{6}$/.test(newPin) || isPending}
                  >
                    Confirm Reset
                  </Button>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={isPending}>
              {isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
