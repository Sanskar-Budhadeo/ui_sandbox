import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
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
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

interface DeleteUserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: {
    id: string;
    full_name?: string | null;
    email?: string | null;
    user_role?: string | null;
  } | null;
  onSuccess?: () => void;
}

export function DeleteUserDialog({ open, onOpenChange, user, onSuccess }: DeleteUserDialogProps) {
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    if (!user) return;
    setLoading(true);

    try {
      // 1. Try atomic admin_delete_user RPC first
      const { error: rpcErr } = await (supabase.rpc as any)('admin_delete_user', {
        p_user_id: user.id,
      });

      if (rpcErr) {
        console.warn('RPC admin_delete_user error, performing direct cascade cleanup:', rpcErr);
        // Fallback cleanup
        await supabase.from('doctor_patient_relationships').delete().or(`doctor_id.eq.${user.id},patient_id.eq.${user.id}`);
        await supabase.from('clinic_patient_relationships').delete().eq('patient_id', user.id);
        await supabase.from('doctor_branch_schedules').delete().eq('doctor_id', user.id);
        await supabase.from('doctor_kiosks').delete().eq('doctor_id', user.id);
        await supabase.from('doctor_profiles').delete().eq('user_id', user.id);
        await supabase.from('branch_staff').delete().eq('user_id', user.id);
        await supabase.from('clinic_admins').delete().eq('user_id', user.id);
        await supabase.from('user_roles').delete().eq('user_id', user.id);
        const { error: delErr } = await supabase.from('profiles').delete().eq('id', user.id);
        if (delErr) throw delErr;
      }

      toast.success(`User "${user.full_name || user.email || 'User'}" deleted successfully`);
      onOpenChange(false);
      onSuccess?.();
    } catch (err: any) {
      console.error('Failed to delete user:', err);
      toast.error(err.message || 'Failed to delete user');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Are you sure you want to delete this user?</AlertDialogTitle>
          <AlertDialogDescription>
            This will permanently remove the account for{' '}
            <strong className="text-foreground">{user?.full_name || user?.email || 'this user'}</strong>
            {user?.user_role && ` (${user.user_role})`}. This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              handleDelete();
            }}
            disabled={loading}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Delete User
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
