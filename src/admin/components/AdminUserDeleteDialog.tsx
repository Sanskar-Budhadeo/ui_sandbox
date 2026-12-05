import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { AlertCircle, Loader2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import type { AdminUser } from '@/types/admin';

interface AdminUserDeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  adminUser: AdminUser | null;
  currentUserId?: string;
  totalSuperAdmins: number;
  onComplete: () => void;
}

export const AdminUserDeleteDialog = ({
  open,
  onOpenChange,
  adminUser,
  currentUserId,
  totalSuperAdmins,
  onComplete,
}: AdminUserDeleteDialogProps) => {
  const [isDeleting, setIsDeleting] = useState(false);

  if (!adminUser) return null;

  const isCurrentUser = adminUser.user_id === currentUserId;
  const isLastSuperAdmin = adminUser.role === 'super_admin' && totalSuperAdmins === 1;
  const canDelete = !isCurrentUser && !isLastSuperAdmin;

  const handleDelete = async () => {
    if (!canDelete) return;

    setIsDeleting(true);
    try {
      const { error } = await supabase
        .from('admin_users')
        .delete()
        .eq('id', adminUser.id);

      if (error) throw error;

      toast.success('Admin access removed successfully');
      onComplete();
    } catch (error: any) {
      console.error('Error deleting admin:', error);
      toast.error(error.message || 'Failed to remove admin access');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove Admin Access</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to remove admin access for{' '}
            <span className="font-semibold">{adminUser.profiles?.email}</span>?
          </AlertDialogDescription>
        </AlertDialogHeader>

        {isCurrentUser && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              You cannot remove your own admin access. Ask another super admin to do this.
            </AlertDescription>
          </Alert>
        )}

        {isLastSuperAdmin && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              This is the last super admin. You must have at least one super admin in the system.
            </AlertDescription>
          </Alert>
        )}

        {canDelete && (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              This will revoke all admin privileges. The user will no longer be able to access the
              admin panel.
            </AlertDescription>
          </Alert>
        )}

        <AlertDialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isDeleting}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleDelete} disabled={!canDelete || isDeleting}>
            {isDeleting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Removing...
              </>
            ) : (
              'Remove Access'
            )}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
