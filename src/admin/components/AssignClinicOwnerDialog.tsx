import React, { useState } from 'react';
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
import { Crown, ShieldOff, Loader2 } from 'lucide-react';
import { getDoctorVerificationReadiness } from '@/lib/doctorVerificationReadiness';

interface AssignClinicOwnerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clinicId: string;
  clinicName: string;
  doctor: {
    user_id: string;
    full_name: string;
    email: string;
    is_clinic_owner: boolean;
  };
  currentOwner: { user_id: string; full_name: string } | null;
  mode: 'assign' | 'remove';
  onSuccess: () => void;
}

export const AssignClinicOwnerDialog: React.FC<AssignClinicOwnerDialogProps> = ({
  open,
  onOpenChange,
  clinicId,
  clinicName,
  doctor,
  currentOwner,
  mode,
  onSuccess,
}) => {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async () => {
      if (mode === 'assign') {
        // Step 1: Remove current owner flag from all doctors in this clinic
        const { error: removeOwnerFlagError } = await supabase
          .from('doctor_profiles')
          .update({ is_clinic_owner: false, updated_at: new Date().toISOString() })
          .eq('clinic_id', clinicId)
          .eq('is_clinic_owner', true);

        if (removeOwnerFlagError) throw removeOwnerFlagError;

        // Step 2: Remove existing 'owner' entry from clinic_admins
        const { error: removeAdminError } = await supabase
          .from('clinic_admins')
          .delete()
          .eq('clinic_id', clinicId)
          .eq('admin_role', 'owner');

        if (removeAdminError) throw removeAdminError;

        // Step 3: Set new doctor as owner
        const { error: setOwnerError } = await supabase
          .from('doctor_profiles')
          .update({ is_clinic_owner: true, updated_at: new Date().toISOString() })
          .eq('user_id', doctor.user_id)
          .eq('clinic_id', clinicId);

        if (setOwnerError) throw setOwnerError;

        // Step 4: Add to clinic_admins as owner
        const { error: insertAdminError } = await supabase
          .from('clinic_admins')
          .insert({
            clinic_id: clinicId,
            user_id: doctor.user_id,
            admin_role: 'owner',
          });

        if (insertAdminError) throw insertAdminError;
      } else {
        // Remove owner mode
        // Step 1: Remove owner flag
        const { error: removeFlag } = await supabase
          .from('doctor_profiles')
          .update({ is_clinic_owner: false, updated_at: new Date().toISOString() })
          .eq('user_id', doctor.user_id)
          .eq('clinic_id', clinicId);

        if (removeFlag) throw removeFlag;

        // Step 2: Remove from clinic_admins
        const { error: removeAdmin } = await supabase
          .from('clinic_admins')
          .delete()
          .eq('clinic_id', clinicId)
          .eq('user_id', doctor.user_id)
          .eq('admin_role', 'owner');

        if (removeAdmin) throw removeAdmin;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-clinics'] });
      queryClient.invalidateQueries({ queryKey: ['admin-clinic-doctors'] });
      toast.success(
        mode === 'assign'
          ? `${doctor.full_name} is now the owner of ${clinicName}`
          : `Owner removed from ${clinicName}`
      );
      onOpenChange(false);
      onSuccess();
    },
    onError: (error: any) => {
      toast.error(error.message || `Failed to ${mode === 'assign' ? 'assign' : 'remove'} owner`);
    },
  });

  const readiness = getDoctorVerificationReadiness({
    full_name: doctor.full_name,
    email: doctor.email,
    phone: (doctor as any).phone,
    medical_license_number: (doctor as any).medical_license_number,
    specialization: (doctor as any).specialization,
  });

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            {mode === 'assign' ? (
              <>
                <Crown className="h-5 w-5 text-amber-500" />
                Assign Clinic Owner
              </>
            ) : (
              <>
                <ShieldOff className="h-5 w-5 text-destructive" />
                Remove Clinic Owner
              </>
            )}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3">
              {mode === 'assign' ? (
                <>
                  <p>
                    You are about to make <strong>{doctor.full_name}</strong> ({doctor.email}) the owner of <strong>{clinicName}</strong>.
                  </p>
                  {!readiness.ready && (
                    <div className="text-destructive bg-destructive/10 border border-destructive/20 p-3 rounded-md text-sm">
                      ⚠️ <strong>Unverified Doctor Profile:</strong> This doctor is missing {readiness.missing.join(', ')}. As per platform rules, an unverified doctor cannot be assigned as clinic owner.
                    </div>
                  )}
                  {currentOwner && currentOwner.user_id !== doctor.user_id && (
                    <p className="text-amber-600 bg-amber-50 dark:bg-amber-950/30 p-3 rounded-md text-sm">
                      ⚠️ The current owner <strong>{currentOwner.full_name}</strong> will be replaced. They will lose owner privileges but remain as a doctor in the clinic.
                    </p>
                  )}
                  <p className="text-sm">
                    The owner will have full administrative access to this clinic including managing doctors, staff, branches, and settings.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    You are about to remove <strong>{doctor.full_name}</strong> as the owner of <strong>{clinicName}</strong>.
                  </p>
                  <p className="text-amber-600 bg-amber-50 dark:bg-amber-950/30 p-3 rounded-md text-sm">
                    ⚠️ This clinic will have no owner. The doctor will remain in the clinic but lose admin privileges.
                  </p>
                </>
              )}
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
            className={mode === 'remove' ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90' : ''}
          >
            {mutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                {mode === 'assign' ? 'Assigning...' : 'Removing...'}
              </>
            ) : mode === 'assign' ? (
              'Assign as Owner'
            ) : (
              'Remove Owner'
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};