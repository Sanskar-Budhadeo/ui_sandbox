import { useContext } from 'react';
import { CalendarClinicContext } from './CalendarClinicContext';
import { useClinic } from '@/hooks/useClinic';
import React, { useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Lock, Unlock, AlertCircle } from 'lucide-react';
import { SchedulerAppointment } from './types';

interface LockAppointmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointment: SchedulerAppointment | null;
  action: 'lock' | 'unlock';
  onSuccess: () => void;
}

export const LockAppointmentDialog: React.FC<LockAppointmentDialogProps> = ({
  open,
  onOpenChange,
  appointment,
  action,
  onSuccess,
}) => {
  const calendarClinicId = useContext(CalendarClinicContext);
  const { clinic } = useClinic();
  const activeClinicId = calendarClinicId ?? clinic?.id;
  const [scope, setScope] = useState<'single' | 'group'>('single');
  const [reason, setReason] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const isLocking = action === 'lock';
  const Icon = isLocking ? Lock : Unlock;

  const handleAction = async () => {
    if (!appointment) return;

    setLoading(true);
    try {
      if (!activeClinicId) throw new Error('Select a clinic');
      const { data: owned, error: ownerError } = await supabase.from('appointments').select('id, patient_id, appointment_date').eq('id', appointment.id).eq('clinic_id', activeClinicId).single();
      if (ownerError || !owned) throw new Error('Appointment unavailable in selected clinic');
      const { data: { user } } = await supabase.auth.getUser();

      if (scope === 'single') {
        // Lock/unlock single appointment
        const { error } = await supabase
          .from('appointments')
          .update({
            is_locked: isLocking,
            locked_at: isLocking ? new Date().toISOString() : null,
            locked_by: isLocking ? user?.id : null,
            lock_reason: isLocking ? reason || null : null,
          })
          .eq('id', appointment.id).eq('clinic_id', activeClinicId).select('id').single();

        if (error) throw error;
      } else {
        // Lock/unlock group (all appointments for same patient on same day)
        const appointmentDate = new Date(appointment.startTime);
        const startOfDay = new Date(appointmentDate);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(appointmentDate);
        endOfDay.setHours(23, 59, 59, 999);

        const { error } = await supabase
          .from('appointments')
          .update({
            is_locked: isLocking,
            locked_at: isLocking ? new Date().toISOString() : null,
            locked_by: isLocking ? user?.id : null,
            lock_reason: isLocking ? reason || null : null,
          })
          .eq('patient_id', owned.patient_id).eq('clinic_id', activeClinicId)
          .gte('appointment_date', startOfDay.toISOString())
          .lte('appointment_date', endOfDay.toISOString());

        if (error) throw error;
      }

      toast.success(`Appointment${scope === 'group' ? 's' : ''} ${isLocking ? 'locked' : 'unlocked'} successfully`);
      onOpenChange(false);
      onSuccess();
      
      // Reset form
      setScope('single');
      setReason('');
    } catch (error) {
      console.error(`Error ${action}ing appointment:`, error);
      toast.error(`Failed to ${action} appointment`);
    } finally {
      setLoading(false);
    }
  };

  if (!appointment) return null;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <Icon className="h-5 w-5" />
            {isLocking ? 'Lock' : 'Unlock'} Appointment
          </AlertDialogTitle>
          <AlertDialogDescription>
            {isLocking
              ? 'Locked appointments cannot be modified or rescheduled until unlocked.'
              : 'Unlock this appointment to allow modifications.'}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-4 py-4">
          {/* Scope Selection */}
          <div className="space-y-2">
            <Label>Apply to</Label>
            <RadioGroup value={scope} onValueChange={(v) => setScope(v as 'single' | 'group')}>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="single" id="single" />
                <Label htmlFor="single" className="cursor-pointer">
                  This appointment only
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="group" id="group" />
                <Label htmlFor="group" className="cursor-pointer">
                  All appointments in this group/visit
                </Label>
              </div>
            </RadioGroup>
          </div>

          {/* Reason (for locking) */}
          {isLocking && (
            <div className="space-y-2">
              <Label htmlFor="lock-reason">Reason (Optional)</Label>
              <Textarea
                id="lock-reason"
                placeholder="Why is this appointment being locked?"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
              />
            </div>
          )}

          {/* Info Box */}
          <div className="flex items-start gap-2 p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <AlertCircle className="h-4 w-4 text-blue-600 mt-0.5" />
            <p className="text-sm text-blue-800">
              {isLocking
                ? 'A lock icon will be displayed on the appointment card. Password verification will be required to unlock.'
                : 'After unlocking, the appointment can be modified or rescheduled normally.'}
            </p>
          </div>
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleAction}
            disabled={loading}
          >
            {loading ? (isLocking ? 'Locking...' : 'Unlocking...') : (isLocking ? 'Lock' : 'Unlock')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
