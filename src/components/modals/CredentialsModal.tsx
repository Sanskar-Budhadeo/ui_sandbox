import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Copy, Check, KeyRound, Mail, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';

interface CredentialsModalProps {
  open: boolean;
  onClose: () => void;
  email: string;
  password: string;
  userType: 'doctor' | 'staff';
  userName?: string;
}

export function CredentialsModal({
  open,
  onClose,
  email,
  password,
  userType,
  userName,
}: CredentialsModalProps) {
  const [emailCopied, setEmailCopied] = useState(false);
  const [passwordCopied, setPasswordCopied] = useState(false);

  const copyToClipboard = async (text: string, type: 'email' | 'password') => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === 'email') {
        setEmailCopied(true);
        setTimeout(() => setEmailCopied(false), 2000);
      } else {
        setPasswordCopied(true);
        setTimeout(() => setPasswordCopied(false), 2000);
      }
      toast.success(`${type === 'email' ? 'Email' : 'Password'} copied to clipboard`);
    } catch {
      toast.error('Failed to copy to clipboard');
    }
  };

  const copyAll = async () => {
    try {
      const credentials = `Email: ${email}\nTemporary Password: ${password}`;
      await navigator.clipboard.writeText(credentials);
      toast.success('Credentials copied to clipboard');
    } catch {
      toast.error('Failed to copy credentials');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mx-auto mb-4 h-12 w-12 rounded-full bg-green-100 flex items-center justify-center">
            <Check className="h-6 w-6 text-green-600" />
          </div>
          <DialogTitle className="text-center">
            {userType === 'doctor' ? 'Doctor' : 'Staff'} Account Created
          </DialogTitle>
          <DialogDescription className="text-center">
            {userName && <span className="font-medium text-foreground">{userName}</span>}
            {userName && ' has been successfully registered. '}
            Share these credentials securely.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Mail className="h-4 w-4" />
              Email
            </Label>
            <div className="flex gap-2">
              <Input value={email} readOnly className="bg-muted" />
              <Button
                variant="outline"
                size="icon"
                onClick={() => copyToClipboard(email, 'email')}
              >
                {emailCopied ? (
                  <Check className="h-4 w-4 text-green-500" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <KeyRound className="h-4 w-4" />
              Temporary Password
            </Label>
            <div className="flex gap-2">
              <Input value={password} readOnly className="bg-muted font-mono" />
              <Button
                variant="outline"
                size="icon"
                onClick={() => copyToClipboard(password, 'password')}
              >
                {passwordCopied ? (
                  <Check className="h-4 w-4 text-green-500" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
            <div className="flex gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-amber-800">
                The user must change this password on their first login. Share these credentials through a secure channel.
              </p>
            </div>
          </div>
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button variant="outline" onClick={copyAll} className="w-full sm:w-auto">
            <Copy className="h-4 w-4 mr-2" />
            Copy All
          </Button>
          <Button onClick={onClose} className="w-full sm:w-auto">
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
