import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Copy, Check, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';

interface ResetPasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staffMember: {
    user_id: string;
    full_name: string;
    email: string;
  } | null;
}

export const ResetPasswordDialog: React.FC<ResetPasswordDialogProps> = ({ 
  open, 
  onOpenChange, 
  staffMember 
}) => {
  const queryClient = useQueryClient();
  const [generatedPassword, setGeneratedPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [copiedPassword, setCopiedPassword] = useState(false);

  const resetPasswordMutation = useMutation({
    mutationFn: async (staffUserId: string) => {
      const { data, error } = await supabase.functions.invoke('reset-staff-password', {
        body: { staff_user_id: staffUserId },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin-staff'] });
      setGeneratedPassword(data.temporary_password);
      setShowPassword(true);
      toast.success('Password reset successfully');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to reset password');
    },
  });

  const handleClose = () => {
    setShowPassword(false);
    setGeneratedPassword('');
    setCopiedPassword(false);
    onOpenChange(false);
  };

  const handleCopyPassword = async () => {
    await navigator.clipboard.writeText(generatedPassword);
    setCopiedPassword(true);
    toast.success('Password copied to clipboard');
    setTimeout(() => setCopiedPassword(false), 2000);
  };

  const handleConfirmReset = () => {
    if (staffMember) {
      resetPasswordMutation.mutate(staffMember.user_id);
    }
  };

  // Show password result
  if (showPassword && generatedPassword) {
    return (
      <Dialog open={showPassword} onOpenChange={handleClose}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Password Reset Complete</DialogTitle>
            <DialogDescription>
              Share this new temporary password with {staffMember?.full_name}. They should change it after logging in.
            </DialogDescription>
          </DialogHeader>
          
          <Alert className="bg-muted">
            <AlertDescription className="space-y-3">
              <div className="space-y-1">
                <p className="text-sm font-medium">Email:</p>
                <p className="font-mono text-sm">{staffMember?.email}</p>
              </div>
              
              <div className="space-y-1">
                <p className="text-sm font-medium">New Temporary Password:</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 rounded bg-background px-3 py-2 text-sm font-mono">
                    {generatedPassword}
                  </code>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleCopyPassword}
                  >
                    {copiedPassword ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
            </AlertDescription>
          </Alert>
          
          <div className="flex justify-end">
            <Button onClick={handleClose}>Done</Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // Show confirmation dialog
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Reset Password</DialogTitle>
          <DialogDescription>
            Reset the password for <strong>{staffMember?.full_name}</strong>?
          </DialogDescription>
        </DialogHeader>
        
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            This will generate a new temporary password and invalidate their current one. 
            Make sure to share the new password with them immediately.
          </AlertDescription>
        </Alert>
        
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">Staff Email:</p>
          <p className="font-mono text-sm">{staffMember?.email}</p>
        </div>
        
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button 
            onClick={handleConfirmReset} 
            disabled={resetPasswordMutation.isPending}
          >
            {resetPasswordMutation.isPending ? 'Resetting...' : 'Reset Password'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};