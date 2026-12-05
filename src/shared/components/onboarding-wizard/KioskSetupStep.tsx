import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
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
import { Plus, Monitor, Loader2, Copy, Check } from 'lucide-react';
import { toast } from 'sonner';
import { SectionInfoTooltip } from '@/components/ui/SectionInfoTooltip';
import { NewKioskData } from './types';
import { fetchOrCreatePrimaryBranch } from './ensurePrimaryBranch';


export interface KioskSetupStepProps {
  clinicId: string;
  onSaved?: () => void;
}

export function KioskSetupStep({ clinicId, onSaved }: KioskSetupStepProps) {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [showCredentials, setShowCredentials] = useState(false);
  const [createdDevice, setCreatedDevice] = useState<any>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [formData, setFormData] = useState<NewKioskData>({
    device_name: '',
    branch_id: '',
    location: '',
    password: '',
  });

  const { data: kiosks = [], isLoading } = useQuery({
    queryKey: ['wizard-kiosks', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('kiosk_devices')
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


  const createMutation = useMutation({
    mutationFn: async (data: NewKioskData) => {
      const { data: session } = await supabase.auth.getSession();
      if (!session?.session?.access_token) throw new Error('Not authenticated');

      const response = await supabase.functions.invoke('register-kiosk-device', {
        body: {
          device_name: data.device_name,
          branch_id: data.branch_id,
          clinic_id: clinicId,
          location: data.location || null,
          password: data.password,
        },
        headers: {
          Authorization: `Bearer ${session.session.access_token}`,
        },
      });

      if (response.error) {
        let errorMsg = response.error.message;
        try {
          if ('context' in response.error) {
            const errorJson = await (response.error as any).context.json();
            if (errorJson?.error) {
              errorMsg = errorJson.error;
            }
          }
        } catch {
          // fallback to error.message
        }
        throw new Error(errorMsg);
      }
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['wizard-kiosks', clinicId] });
      setCreatedDevice({
        ...data.device,
        device_code: data.device_code,
        password: formData.password,
      });
      setShowCredentials(true);
      resetForm();
      onSaved?.();
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to create kiosk device');
    },
  });

  const resetForm = () => {
    setFormData({
      device_name: '',
      branch_id: '',
      location: '',
      password: '',
    });
    setIsDialogOpen(false);
  };

  const handleSubmit = () => {
    if (!formData.device_name.trim()) {
      toast.error('Device name is required');
      return;
    }
    if (!formData.branch_id) {
      toast.error('Branch is required');
      return;
    }
    if (!formData.password || formData.password.length < 4) {
      toast.error('PIN must be at least 4 characters');
      return;
    }

    createMutation.mutate(formData);
  };

  const copyToClipboard = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
      toast.success('Copied to clipboard');
    } catch {
      toast.error('Failed to copy');
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-lg">Kiosk Devices</CardTitle>
                <SectionInfoTooltip
                  title="Self-Service & Doctor Kiosks"
                  description="Register physical iPad or Android tablets used for patient self-check-in, consent signing, and photo capture."
                  guidelines={[
                    'Each kiosk device is assigned to a physical room or reception area',
                    'Generates a unique terminal code and secure pairing key',
                    'Patients can check in, verify appointments, and sign procedure consent forms'
                  ]}
                  example="Reception Check-In Terminal 1, Room 2 Procedure Tablet"
                />
              </div>
              <CardDescription>
                Set up self-service check-in kiosks for your clinic. This step is optional.
              </CardDescription>
            </div>
            <Button onClick={() => setIsDialogOpen(true)} disabled={branches.length === 0}>
              <Plus className="h-4 w-4 mr-2" />
              Add Kiosk
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {branches.length === 0 ? (
            <div className="text-center py-8">
              <Monitor className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="font-medium mb-2">No Branches Available</h3>
              <p className="text-sm text-muted-foreground">
                Please add a branch first before creating kiosk devices.
              </p>
            </div>
          ) : isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : kiosks.length === 0 ? (
            <div className="text-center py-8">
              <Monitor className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="font-medium mb-2">No Kiosk Devices</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Add kiosk devices for patient self-service check-in
              </p>
              <Button onClick={() => setIsDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add First Kiosk
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {kiosks.map((kiosk: any) => (
                <div
                  key={kiosk.id}
                  className="flex items-center justify-between p-4 rounded-lg border"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Monitor className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{kiosk.device_name}</span>
                        <Badge variant={kiosk.status === 'active' ? 'default' : 'secondary'}>
                          {kiosk.status}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <span>{kiosk.branch?.branch_name}</span>
                        {kiosk.location && <span>• {kiosk.location}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <Badge variant="outline" className="font-mono">
                      {kiosk.device_code}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Kiosk Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Kiosk Device</DialogTitle>
            <DialogDescription>
              Create a new self-service kiosk for patient check-in
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="device_name">Device Name *</Label>
              <Input
                id="device_name"
                value={formData.device_name}
                onChange={(e) => setFormData({ ...formData, device_name: e.target.value })}
                placeholder="Reception Kiosk 1"
              />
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
              <Label htmlFor="location">Location</Label>
              <Input
                id="location"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                placeholder="Lobby entrance"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Device PIN *</Label>
              <Input
                id="password"
                type="password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="Enter 4-6 digit PIN"
              />
              <p className="text-xs text-muted-foreground">
                This PIN will be used to unlock the kiosk device
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={resetForm}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={createMutation.isPending}>
              {createMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Create Kiosk
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Credentials Dialog */}
      <Dialog open={showCredentials} onOpenChange={setShowCredentials}>
        <DialogContent>
          <DialogHeader>
            <div className="mx-auto mb-4 h-12 w-12 rounded-full bg-green-100 flex items-center justify-center">
              <Check className="h-6 w-6 text-green-600" />
            </div>
            <DialogTitle className="text-center">Kiosk Created Successfully</DialogTitle>
            <DialogDescription className="text-center">
              Save these credentials to configure the kiosk device
            </DialogDescription>
          </DialogHeader>
          {createdDevice && (
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Device Code</Label>
                <div className="flex gap-2">
                  <Input value={createdDevice.device_code} readOnly className="bg-muted font-mono" />
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => copyToClipboard(createdDevice.device_code, 'code')}
                  >
                    {copiedField === 'code' ? (
                      <Check className="h-4 w-4 text-green-500" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Device PIN</Label>
                <div className="flex gap-2">
                  <Input value={createdDevice.password} readOnly className="bg-muted font-mono" />
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => copyToClipboard(createdDevice.password, 'pin')}
                  >
                    {copiedField === 'pin' ? (
                      <Check className="h-4 w-4 text-green-500" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setShowCredentials(false)} className="w-full">
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
