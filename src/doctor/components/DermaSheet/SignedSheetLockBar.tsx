import React, { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Lock, ShieldCheck, Loader2, Unlock } from 'lucide-react';
import { toast } from 'sonner';

interface SignedSheetLockBarProps {
  /** Doctor (auth user id) who signed the sheet */
  signedBy?: string | null;
  signedAt?: string | null;
  /** Treating doctor of the sheet (auth user id) */
  treatingDoctorId?: string | null;
  signedByName?: string | null;
  onUnlocked: () => void;
}

/**
 * Banner shown on a finalised (signed / completed) case sheet.
 * The sheet is read-only and names the doctor who signed it.
 * Editing requires the treating doctor to re-confirm their portal password.
 */
export const SignedSheetLockBar: React.FC<SignedSheetLockBarProps> = ({
  signedBy,
  signedAt,
  treatingDoctorId,
  signedByName,
  onUnlocked,
}) => {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [verifying, setVerifying] = useState(false);

  const handleVerify = async () => {
    if (!password.trim()) {
      toast.error('Enter your password to unlock the case sheet');
      return;
    }
    try {
      setVerifying(true);
      const { data: userData } = await supabase.auth.getUser();
      const user = userData?.user;
      if (!user?.email) {
        toast.error('Your session has expired — please sign in again');
        return;
      }

      const allowed =
        (!treatingDoctorId && !signedBy) ||
        user.id === treatingDoctorId ||
        user.id === signedBy;
      if (!allowed) {
        toast.error('Only the treating doctor can reopen this signed case sheet');
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({ email: user.email, password });
      if (error) {
        toast.error('Password not correct — the case sheet stays locked');
        return;
      }
      setPassword('');
      setOpen(false);
      onUnlocked();
      toast.success('Case sheet unlocked for editing');
    } catch (error: any) {
      toast.error(error?.message || 'Could not verify your password');
    } finally {
      setVerifying(false);
    }
  };

  const signedOn = signedAt
    ? new Date(signedAt).toLocaleString([], {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b border-emerald-500/25 bg-emerald-500/10 px-4 py-2 text-xs">
        <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
        <span className="font-semibold text-foreground">Signed case sheet — read only</span>
        {signedByName && (
          <span className="text-muted-foreground">
            Signed by <span className="font-medium text-foreground">{signedByName}</span>
            {signedOn ? ` on ${signedOn}` : ''}
          </span>
        )}
        {!signedByName && signedOn && (
          <span className="text-muted-foreground">Signed on {signedOn}</span>
        )}
        <Button
          size="sm"
          variant="outline"
          className="ml-auto min-h-[40px] lg:min-h-[30px] gap-1.5 text-xs bg-background border-emerald-500/35 hover:border-emerald-500"
          onClick={() => setOpen(true)}
        >
          <Lock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" /> Unlock to edit
        </Button>
      </div>

      <Dialog
        open={open}
        onOpenChange={(v) => {
          setOpen(v);
          if (!v) setPassword('');
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Unlock className="h-4 w-4 text-emerald-600" /> Unlock signed case sheet
            </DialogTitle>
            <DialogDescription>
              This case sheet is already signed{signedByName ? ` by ${signedByName}` : ''}. Confirm your
              password to make changes — the sheet is re-signed in your name when you save.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="unlock-password" className="text-xs">
              Doctor password / PIN
            </Label>
            <Input
              id="unlock-password"
              type="password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleVerify();
              }}
              placeholder="Enter your password"
              className="h-11"
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={verifying}>
              Cancel
            </Button>
            <Button
              onClick={() => void handleVerify()}
              disabled={verifying}
              className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {verifying ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Unlock className="h-4 w-4" />
              )}
              {verifying ? 'Verifying…' : 'Unlock'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
