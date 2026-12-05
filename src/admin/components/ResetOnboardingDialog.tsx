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
import { RotateCcw, Loader2 } from 'lucide-react';

interface ResetOnboardingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clinicId: string;
  clinicName: string;
  onSuccess: () => void;
}

export const ResetOnboardingDialog: React.FC<ResetOnboardingDialogProps> = ({
  open,
  onOpenChange,
  clinicId,
  clinicName,
  onSuccess,
}) => {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async () => {
      // Use atomic reset RPC to clear sessions, events, and clinic settings safely
      const { error } = await supabase.rpc('reset_clinic_onboarding', {
        p_clinic_id: clinicId,
      });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-clinics'] });
      queryClient.invalidateQueries({ queryKey: ['clinic-setup-session'] });
      queryClient.invalidateQueries({ queryKey: ['clinic-setup-status', clinicId] });
      queryClient.invalidateQueries({ queryKey: ['admin-clinic-doctors'] });
      queryClient.invalidateQueries({ queryKey: ['setup-role-access-count'] });
      queryClient.invalidateQueries({ queryKey: ['wizard-staff', clinicId] });
      queryClient.invalidateQueries({ queryKey: ['all-branches'] });
      queryClient.removeQueries({ queryKey: ['clinic-setup-status', clinicId] });
      queryClient.removeQueries({ queryKey: ['clinic-setup-session', clinicId] });
      toast.success(`Onboarding session reset for ${clinicName}. You can start setup fresh.`);
      onOpenChange(false);
      onSuccess();
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to reset onboarding session');
    },
  });

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <RotateCcw className="h-5 w-5 text-amber-500" />
            Reset Onboarding Session
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3">
              <p>
                You are about to reset the onboarding session for <strong>{clinicName}</strong>.
              </p>
              <div className="text-amber-700 bg-amber-50 dark:bg-amber-950/30 p-3 rounded-md text-sm border border-amber-200">
                ⚠️ This will clear wizard setup progress logs and reset clinic settings to blank, allowing you to re-run the clinic creation wizard from Step 1.
              </div>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              mutation.mutate();
            }}
            disabled={mutation.isPending}
            className="bg-amber-600 hover:bg-amber-700 text-white"
          >
            {mutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Resetting...
              </>
            ) : (
              'Reset Setup'
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
