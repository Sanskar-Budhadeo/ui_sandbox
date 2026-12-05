import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Copy, Check, AlertTriangle, ShieldCheck, Eye, EyeOff, KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import { extractFunctionError } from '@/lib/supabaseFunctionError';

interface ResetUserPasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: {
    user_id: string;
    full_name: string;
    email: string;
  } | null;
  userType?: string; // "Doctor" | "Patient" | "Admin" | "User" | "Clinic Member"
}

export const ResetUserPasswordDialog = React.forwardRef<HTMLDivElement, ResetUserPasswordDialogProps>(({
  open,
  onOpenChange,
  user,
  userType = 'Clinic Member',
}, _ref) => {
  const [resetMode, setResetMode] = useState<'auto' | 'custom'>('auto');
  const [customPassword, setCustomPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCustomPassword, setShowCustomPassword] = useState(false);
  const [generatedPassword, setGeneratedPassword] = useState('');
  const [showResult, setShowResult] = useState(false);
  const [copiedPassword, setCopiedPassword] = useState(false);

  const resetPasswordMutation = useMutation({
    mutationFn: async ({ userId, newPassword }: { userId: string; newPassword?: string }) => {
      const payload: { user_id: string; new_password?: string } = { user_id: userId };
      if (newPassword && newPassword.trim()) {
        payload.new_password = newPassword.trim();
      }
      const { data, error } = await supabase.functions.invoke('reset-user-password', {
        body: payload,
      });

      if (error) {
        const errorMsg = await extractFunctionError(error);
        throw new Error(errorMsg);
      }
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: (data) => {
      setGeneratedPassword(data.temporary_password || customPassword);
      setShowResult(true);
      toast.success(data.message || 'Password changed successfully');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to change password');
    },
  });

  const handleClose = () => {
    setShowResult(false);
    setGeneratedPassword('');
    setCustomPassword('');
    setConfirmPassword('');
    setShowCustomPassword(false);
    setCopiedPassword(false);
    setResetMode('auto');
    onOpenChange(false);
  };

  const handleCopyPassword = async () => {
    await navigator.clipboard.writeText(generatedPassword);
    setCopiedPassword(true);
    toast.success('Password copied to clipboard');
    setTimeout(() => setCopiedPassword(false), 2000);
  };

  const handleConfirmReset = () => {
    if (!user) return;
    if (resetMode === 'custom') {
      if (!customPassword || customPassword.length < 8) {
        toast.error('Password must be at least 8 characters long');
        return;
      }
      if (customPassword !== confirmPassword) {
        toast.error('Passwords do not match');
        return;
      }
      resetPasswordMutation.mutate({ userId: user.user_id, newPassword: customPassword });
    } else {
      resetPasswordMutation.mutate({ userId: user.user_id });
    }
  };

  // Show password result dialog
  if (showResult && generatedPassword) {
    return (
      <Dialog open={showResult} onOpenChange={handleClose}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-emerald-600">
              <ShieldCheck className="h-5 w-5" />
              Password Successfully Updated
            </DialogTitle>
            <DialogDescription>
              {resetMode === 'custom'
                ? `Password has been set for ${user?.full_name}. Please securely share it with the clinic member.`
                : `A secure temporary password was generated for ${user?.full_name}. They should change it upon login.`}
            </DialogDescription>
          </DialogHeader>

          <Alert className="bg-muted">
            <AlertDescription className="space-y-3">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground uppercase font-semibold">User Email:</p>
                <p className="font-mono text-sm">{user?.email}</p>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-muted-foreground uppercase font-semibold">
                  {resetMode === 'custom' ? 'Configured Password:' : 'New Temporary Password:'}
                </p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 rounded bg-background px-3 py-2 text-sm font-mono border">
                    {generatedPassword}
                  </code>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleCopyPassword}
                    title="Copy Password"
                  >
                    {copiedPassword ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
            </AlertDescription>
          </Alert>

          <p className="text-xs text-muted-foreground">
            This action has been securely recorded in the clinic security audit log.
          </p>

          <div className="flex justify-end">
            <Button onClick={handleClose}>Done</Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // Show confirmation / change form dialog
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-primary" />
            Change {userType} Password
          </DialogTitle>
          <DialogDescription>
            Change or reset the login password for <strong>{user?.full_name}</strong>.
          </DialogDescription>
        </DialogHeader>

        <Alert className="border-amber-200 bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          <AlertDescription className="text-xs leading-relaxed">
            Changing this password will immediately invalidate any previous password. To protect clinic integrity, this operation is logged with your officer ID.
          </AlertDescription>
        </Alert>

        <div className="space-y-4 py-1">
          <div className="rounded-lg border bg-muted/40 p-3 space-y-1">
            <p className="text-xs text-muted-foreground uppercase font-semibold">Target Account</p>
            <p className="text-sm font-medium">{user?.full_name}</p>
            <p className="font-mono text-xs text-muted-foreground">{user?.email}</p>
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase text-muted-foreground">Password Method</Label>
            <RadioGroup value={resetMode} onValueChange={(v: 'auto' | 'custom') => setResetMode(v)} className="grid grid-cols-2 gap-2">
              <label
                htmlFor="mode-auto"
                className={`flex items-center gap-2 rounded-lg border p-3 cursor-pointer text-xs font-medium transition-colors ${
                  resetMode === 'auto' ? 'border-primary bg-primary/5 text-primary' : 'hover:bg-muted/50'
                }`}
              >
                <RadioGroupItem value="auto" id="mode-auto" />
                <span>Auto-generate (Temporary)</span>
              </label>

              <label
                htmlFor="mode-custom"
                className={`flex items-center gap-2 rounded-lg border p-3 cursor-pointer text-xs font-medium transition-colors ${
                  resetMode === 'custom' ? 'border-primary bg-primary/5 text-primary' : 'hover:bg-muted/50'
                }`}
              >
                <RadioGroupItem value="custom" id="mode-custom" />
                <span>Set Custom Password</span>
              </label>
            </RadioGroup>
          </div>

          {resetMode === 'custom' && (
            <div className="space-y-3 rounded-lg border p-3 bg-muted/20">
              <div className="space-y-1">
                <Label htmlFor="custom-pw" className="text-xs font-medium">New Password (min 8 chars)</Label>
                <div className="relative">
                  <Input
                    id="custom-pw"
                    type={showCustomPassword ? 'text' : 'password'}
                    placeholder="Enter new secure password"
                    value={customPassword}
                    onChange={(e) => setCustomPassword(e.target.value)}
                    className="pr-10 text-sm font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCustomPassword(!showCustomPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    title={showCustomPassword ? 'Hide password' : 'Show password'}
                  >
                    {showCustomPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="confirm-pw" className="text-xs font-medium">Confirm Password</Label>
                <Input
                  id="confirm-pw"
                  type={showCustomPassword ? 'text' : 'password'}
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="text-sm font-mono"
                />
                {customPassword && confirmPassword && customPassword !== confirmPassword && (
                  <p className="text-[11px] text-destructive">Passwords do not match</p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={handleClose} disabled={resetPasswordMutation.isPending}>
            Cancel
          </Button>
          <Button
            onClick={handleConfirmReset}
            disabled={
              resetPasswordMutation.isPending ||
              (resetMode === 'custom' && (!customPassword || customPassword.length < 8 || customPassword !== confirmPassword))
            }
          >
            {resetPasswordMutation.isPending ? 'Updating...' : resetMode === 'custom' ? 'Change Password' : 'Generate & Reset'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
});

ResetUserPasswordDialog.displayName = 'ResetUserPasswordDialog';
