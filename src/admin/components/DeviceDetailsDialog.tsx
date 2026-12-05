import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Lock, Unlock, Shield, AlertTriangle, Monitor, Calendar, MapPin } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface DeviceDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  device: any;
  isSuperAdmin: boolean;
}

export const DeviceDetailsDialog: React.FC<DeviceDetailsDialogProps> = ({
  open,
  onOpenChange,
  device,
  isSuperAdmin
}) => {
  const queryClient = useQueryClient();
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [unlockReason, setUnlockReason] = useState('');
  const [showUnlockForm, setShowUnlockForm] = useState(false);

  if (!device) return null;

  const isLocked = device.is_device_locked && device.device_uuid;
  const hasDeviceInfo = device.device_uuid && device.device_model;
  const isBound = !!device.device_uuid; // Device is bound if it has a UUID

  const handleUnlockDevice = async () => {
    if (!unlockReason.trim()) {
      toast.error('Please provide a reason for unlocking');
      return;
    }

    setIsUnlocking(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      // Update device to unlock
      const { error: updateError } = await supabase
        .from('kiosk_devices')
        .update({
          device_uuid: null,
          device_model: null,
          device_platform: null,
          is_device_locked: false,
          device_locked_at: null,
          device_lock_notes: unlockReason
        })
        .eq('id', device.id);

      if (updateError) throw updateError;

      // Log to audit trail
      await supabase
        .from('kiosk_device_audit_log')
        .insert({
          kiosk_device_id: device.id,
          action: 'unlocked',
          old_device_uuid: device.device_uuid,
          performed_by: user?.id,
          reason: unlockReason
        });

      toast.success('Device unlocked successfully');
      queryClient.invalidateQueries({ queryKey: ['admin-kiosks'] });
      onOpenChange(false);
      setShowUnlockForm(false);
      setUnlockReason('');
    } catch (error: any) {
      console.error('Error unlocking device:', error);
      toast.error(error.message || 'Failed to unlock device');
    } finally {
      setIsUnlocking(false);
    }
  };

  const getDeviceStatusColor = () => {
    if (!hasDeviceInfo) return 'text-muted-foreground';
    return isLocked ? 'text-destructive' : 'text-success';
  };

  const getDeviceStatusIcon = () => {
    if (!hasDeviceInfo) return Monitor;
    return isLocked ? Lock : Unlock;
  };

  const StatusIcon = getDeviceStatusIcon();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg bg-muted ${getDeviceStatusColor()}`}>
              <StatusIcon className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle>{device.device_name}</DialogTitle>
              <DialogDescription>
                Device Code: <span className="font-mono font-medium">{device.device_code}</span>
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          {/* Device Lock Status */}
          <div className="space-y-2">
            <Label className="text-sm font-semibold">Device Lock Status</Label>
            <div className="flex items-center gap-2">
              {hasDeviceInfo ? (
                <>
                  <Badge variant={isLocked ? 'destructive' : 'default'}>
                    {isLocked ? 'Locked' : 'Registered'}
                  </Badge>
                  {isLocked && device.device_locked_at && (
                    <span className="text-xs text-muted-foreground">
                      Since {new Date(device.device_locked_at).toLocaleString()}
                    </span>
                  )}
                </>
              ) : (
                <Badge variant="secondary">Not Bound</Badge>
              )}
            </div>
            {hasDeviceInfo && (
              <Alert>
                <Shield className="h-4 w-4" />
                <AlertDescription className="text-xs">
                  {isLocked 
                    ? 'This kiosk is locked to a specific tablet and can only be accessed from that device.'
                    : 'This kiosk has device information but is not currently locked. It will bind to the next tablet that logs in.'}
                </AlertDescription>
              </Alert>
            )}
          </div>

          <Separator />

          {/* Device Information */}
          {hasDeviceInfo && (
            <>
              <div className="space-y-3">
                <Label className="text-sm font-semibold">Device Information</Label>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground mb-1">Device UUID</p>
                    <p className="font-mono text-xs break-all">{device.device_uuid}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground mb-1">Model</p>
                    <p className="font-medium">{device.device_model || 'Unknown'}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground mb-1">Platform</p>
                    <p className="font-medium">{device.device_platform || 'Unknown'}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground mb-1">Last Login</p>
                    <p className="font-medium">
                      {device.last_login 
                        ? new Date(device.last_login).toLocaleString()
                        : 'Never'}
                    </p>
                  </div>
                </div>
              </div>

              <Separator />
            </>
          )}

          {/* Branch & Location Info */}
          <div className="space-y-3">
            <Label className="text-sm font-semibold">Assignment Information</Label>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground mb-1">Branch</p>
                <p className="font-medium">{device.branch?.branch_name || 'Unassigned'}</p>
                {device.branch?.branch_code && (
                  <p className="text-xs text-muted-foreground">{device.branch.branch_code}</p>
                )}
              </div>
              <div>
                <p className="text-muted-foreground mb-1">Doctor</p>
                <p className="font-medium">{device.doctor?.full_name || 'N/A'}</p>
                {device.doctor?.email && (
                  <p className="text-xs text-muted-foreground">{device.doctor.email}</p>
                )}
              </div>
              {device.location && (
                <div className="col-span-2">
                  <p className="text-muted-foreground mb-1 flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    Location
                  </p>
                  <p className="font-medium">{device.location}</p>
                </div>
              )}
            </div>
          </div>

          {device.device_lock_notes && (
            <>
              <Separator />
              <div className="space-y-2">
                <Label className="text-sm font-semibold">Notes</Label>
                <p className="text-sm text-muted-foreground">{device.device_lock_notes}</p>
              </div>
            </>
          )}

          {/* Emergency Unlock Section - Only for Super Admins */}
          {isSuperAdmin && isBound && (
            <>
              <Separator />
              <div className="space-y-3">
                {!showUnlockForm ? (
                  <Button
                    variant="destructive"
                    onClick={() => setShowUnlockForm(true)}
                    className="w-full"
                  >
                    <AlertTriangle className="h-4 w-4 mr-2" />
                    {isLocked ? 'Emergency Unlock Device' : 'Unbind Device'}
                  </Button>
                ) : (
                  <div className="space-y-3 p-4 border border-destructive rounded-lg bg-destructive/5">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="h-5 w-5 text-destructive mt-0.5" />
                      <div className="flex-1">
                        <Label className="text-sm font-semibold text-destructive">
                          Emergency Unlock
                        </Label>
                        <p className="text-xs text-muted-foreground mt-1">
                          This will unbind the device and allow it to be used on any tablet.
                          Please provide a reason for this action.
                        </p>
                      </div>
                    </div>
                    <Textarea
                      placeholder="Reason for unlocking (required)..."
                      value={unlockReason}
                      onChange={(e) => setUnlockReason(e.target.value)}
                      className="min-h-20"
                    />
                    <div className="flex gap-2">
                      <Button
                        variant="destructive"
                        onClick={handleUnlockDevice}
                        disabled={isUnlocking || !unlockReason.trim()}
                        className="flex-1"
                      >
                        {isUnlocking ? 'Unlocking...' : 'Confirm Unlock'}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          setShowUnlockForm(false);
                          setUnlockReason('');
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};