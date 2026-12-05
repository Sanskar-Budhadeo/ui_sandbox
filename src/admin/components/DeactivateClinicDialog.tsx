import React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { PowerOff, Power, Loader2, ShieldCheck, AlertCircle } from 'lucide-react';

interface DeactivateClinicDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clinicId: string;
  clinicName: string;
  clinicCode: string;
  isActive: boolean;
  onSuccess?: () => void;
}

export const DeactivateClinicDialog: React.FC<DeactivateClinicDialogProps> = ({
  open,
  onOpenChange,
  clinicId,
  clinicName,
  clinicCode,
  isActive,
  onSuccess,
}) => {
  const queryClient = useQueryClient();
  const targetActive = !isActive;

  const mutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('set_clinic_active_status', {
          p_clinic_id: clinicId,
          p_is_active: targetActive,
        });
      if (error) throw error;
      if (!data) throw new Error('Clinic status was not changed');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-clinics'] });
      if (targetActive) {
        toast.success(`Clinic "${clinicName}" (${clinicCode}) has been activated successfully.`);
      } else {
        toast.success(`Clinic "${clinicName}" (${clinicCode}) has been deactivated.`);
      }
      onOpenChange(false);
      onSuccess?.();
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to update clinic status');
    },
  });

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className={`flex items-center gap-2 ${isActive ? 'text-amber-600 dark:text-amber-500' : 'text-emerald-600 dark:text-emerald-500'}`}>
            {isActive ? <PowerOff className="h-5 w-5" /> : <Power className="h-5 w-5" />}
            {isActive ? 'Deactivate Clinic' : 'Activate Clinic'}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3 pt-2 text-sm">
              <p className="text-foreground">
                You are about to {isActive ? 'deactivate' : 'activate'} <strong>{clinicName}</strong> (Code: <code className="font-mono bg-muted px-1.5 py-0.5 rounded text-xs">{clinicCode}</code>).
              </p>

              {isActive ? (
                <>
                  <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 p-3 rounded-md text-xs text-amber-800 dark:text-amber-300 space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      What happens when deactivated:
                    </div>
                    <ul className="list-disc list-inside space-y-0.5 ml-1">
                      <li>New patient bookings and kiosk logins will be paused.</li>
                      <li>Clinic staff and doctors will not be able to log in to this clinic.</li>
                      <li>No records are deleted — all data is fully preserved.</li>
                    </ul>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground bg-muted/50 p-2.5 rounded-md border">
                    <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>You can safely reactivate this clinic at any time with one click.</span>
                  </div>
                </>
              ) : (
                <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 p-3 rounded-md text-xs text-emerald-800 dark:text-emerald-300 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    Reactivating will:
                  </div>
                  <ul className="list-disc list-inside space-y-0.5 ml-1">
                    <li>Restore portal access for linked doctors and staff.</li>
                    <li>Re-enable kiosk check-ins and appointment bookings.</li>
                  </ul>
                </div>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="mt-2">
          <AlertDialogCancel disabled={mutation.isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              mutation.mutate();
            }}
            disabled={mutation.isPending}
            className={
              isActive
                ? 'bg-amber-600 hover:bg-amber-700 text-white'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }
          >
            {mutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                {isActive ? 'Deactivating...' : 'Activating...'}
              </>
            ) : (
              isActive ? 'Deactivate Clinic' : 'Activate Clinic'
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
