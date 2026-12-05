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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { ShieldOff, Loader2, AlertTriangle, ShieldCheck } from 'lucide-react';

interface DeleteClinicDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clinicId: string;
  clinicName: string;
  clinicCode: string;
  onSuccess: () => void;
}

/**
 * Soft-delete (deactivate) a clinic.
 *
 * Nothing is erased: the clinic row is flipped to is_active = false so it stays
 * visible in the clinic list as "Inactive" and can be reactivated at any time.
 * The copy below describes exactly that scope — no permanent-erase wording.
 */
export const DeleteClinicDialog: React.FC<DeleteClinicDialogProps> = ({
  open,
  onOpenChange,
  clinicId,
  clinicName,
  clinicCode,
  onSuccess,
}) => {
  const queryClient = useQueryClient();
  const [confirmInput, setConfirmInput] = useState('');

  const isCodeMatched = confirmInput.trim().toUpperCase() === clinicCode.trim().toUpperCase();

  const mutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase
        .from('clinics')
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq('id', clinicId)
        .select('id, is_active')
        .maybeSingle();

      if (error) throw error;
      // Update accepted but no row returned/changed → almost always RLS.
      if (!data) {
        throw new Error(
          'The clinic could not be deactivated — your account does not have permission to change this clinic.',
        );
      }
      if (data.is_active) {
        throw new Error('The clinic is still active — the change was not saved.');
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-clinics'] });
      toast.success(
        `${clinicName} (${clinicCode}) is now Inactive. All records are kept and the clinic can be reactivated any time.`,
      );
      setConfirmInput('');
      onOpenChange(false);
      onSuccess();
    },
    onError: (error: any) => {
      toast.error(error?.message || 'Failed to deactivate clinic');
    },
  });

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-destructive">
            <ShieldOff className="h-5 w-5" />
            Deactivate Clinic
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-4">
              <p>
                You are about to deactivate <strong>{clinicName}</strong> (Code:{' '}
                <code className="font-mono bg-muted px-1 py-0.5 rounded">{clinicCode}</code>).
              </p>
              <div className="text-destructive bg-destructive/10 border border-destructive/20 p-3 rounded-md text-sm space-y-1">
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-4 w-4" />
                  What happens
                </div>
                <ul className="list-disc list-inside space-y-0.5">
                  <li>Staff and doctors of this clinic can no longer work in it.</li>
                  <li>Its branches stop accepting new appointments and billing.</li>
                  <li>The clinic stays in this list marked <strong>Inactive</strong>.</li>
                </ul>
              </div>

              <div className="bg-muted/50 p-3 rounded-md border text-xs space-y-1.5 text-muted-foreground">
                <p className="font-medium text-foreground flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Nothing is deleted:
                </p>
                <ul className="list-disc list-inside space-y-0.5">
                  <li>Patients, appointments, invoices, payments and reports are all kept.</li>
                  <li>Branches, staff records and doctor accounts stay intact.</li>
                  <li>You can switch the clinic back to Active at any time.</li>
                </ul>
              </div>

              <div className="space-y-2 pt-1">
                <Label className="text-xs font-medium">
                  Type <strong>{clinicCode}</strong> to confirm:
                </Label>
                <Input
                  value={confirmInput}
                  onChange={(e) => setConfirmInput(e.target.value)}
                  placeholder={`Type ${clinicCode}`}
                  className="font-mono uppercase"
                />
              </div>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="mt-4">
          <AlertDialogCancel onClick={() => setConfirmInput('')} disabled={mutation.isPending}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              mutation.mutate();
            }}
            disabled={!isCodeMatched || mutation.isPending}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
          >
            {mutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Deactivating...
              </>
            ) : (
              'Deactivate Clinic'
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
