import React, { useEffect, useState } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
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
import { format } from 'date-fns';
import { Clock, User, MapPin, ArrowRight } from 'lucide-react';

interface RescheduleConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointment: {
    patientName: string;
    serviceName: string;
    startTime: Date;
    providerName: string;
    resourceName?: string;
  } | null;
  newTime: Date | null;
  newResourceName?: string;
  onConfirm: (notifyPatient: boolean) => void;
  notifyDefault?: boolean;
  notificationUnavailable?: boolean;
  isLoading?: boolean;
}

export const RescheduleConfirmDialog: React.FC<RescheduleConfirmDialogProps> = ({
  open,
  onOpenChange,
  appointment,
  newTime,
  newResourceName,
  onConfirm,
  notifyDefault = true,
  notificationUnavailable = false,
  isLoading
}) => {
  const [notifyPatient, setNotifyPatient] = useState(notifyDefault);
  useEffect(() => { if (open) setNotifyPatient(notifyDefault); }, [open, notifyDefault]);
  if (!appointment || !newTime) return null;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Reschedule Appointment?</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-4 pt-2">
              <div className="font-medium text-foreground">
                {appointment.patientName} - {appointment.serviceName}
              </div>
              
              <div className="grid grid-cols-[1fr_auto_1fr] gap-3 items-center">
                {/* From */}
                <div className="bg-muted p-3 rounded-lg space-y-1.5">
                  <div className="text-xs font-medium text-muted-foreground uppercase">From</div>
                  <div className="flex items-center gap-2 text-sm">
                    <Clock size={14} className="text-muted-foreground" />
                    <span>{format(appointment.startTime, 'h:mm a')}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <User size={14} className="text-muted-foreground" />
                    <span className="truncate">{appointment.providerName}</span>
                  </div>
                  {appointment.resourceName && (
                    <div className="flex items-center gap-2 text-sm">
                      <MapPin size={14} className="text-muted-foreground" />
                      <span className="truncate">{appointment.resourceName}</span>
                    </div>
                  )}
                </div>
                
                <ArrowRight size={20} className="text-muted-foreground" />
                
                {/* To */}
                <div className="bg-primary/10 p-3 rounded-lg space-y-1.5 border border-primary/20">
                  <div className="text-xs font-medium text-primary uppercase">To</div>
                  <div className="flex items-center gap-2 text-sm">
                    <Clock size={14} className="text-primary" />
                    <span className="font-medium">{format(newTime, 'h:mm a')}</span>
                  </div>
                  {newResourceName && newResourceName !== appointment.providerName && (
                    <div className="flex items-center gap-2 text-sm">
                      <User size={14} className="text-primary" />
                      <span className="truncate font-medium">{newResourceName}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex items-center gap-2">
          <Checkbox id="notify-reschedule" checked={notifyPatient} onCheckedChange={v => setNotifyPatient(v === true)} disabled={isLoading || notificationUnavailable} />
          <Label htmlFor="notify-reschedule">Send updated WhatsApp notification to patient</Label>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={e => { e.preventDefault(); onConfirm(notifyPatient); }} disabled={isLoading}>
            {isLoading ? 'Rescheduling...' : 'Confirm Reschedule'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
