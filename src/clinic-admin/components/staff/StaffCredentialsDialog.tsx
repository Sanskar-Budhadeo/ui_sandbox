import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { Eye, EyeOff, Loader2, KeyRound, AlertTriangle } from 'lucide-react';

interface Branch { id: string; branch_name: string }

interface Props {
  open: boolean;
  onClose: () => void;
  staff: {
    id: string;
    user_id: string | null;
    full_name: string;
    email: string;
    phone: string | null;
  } | null;
  clinicId: string;
  branches: Branch[];
  defaultBranchId?: string;
  onSaved?: () => void;
}

export function StaffCredentialsDialog({ open, onClose, staff, clinicId, branches, defaultBranchId, onSaved }: Props) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [selected, setSelected] = useState<string[]>(defaultBranchId ? [defaultBranchId] : []);
  const [submitting, setSubmitting] = useState(false);

  if (!staff) return null;
  const isEdit = !!staff.user_id;
  const userId = staff.email || staff.phone || '';

  const toggleBranch = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const handleSubmit = async () => {
    if (!userId) {
      toast.error('Set an email or phone on this staff member first');
      return;
    }
    if (password.length < 8) return toast.error('Password must be at least 8 characters');
    if (password !== confirm) return toast.error('Passwords do not match');
    if (selected.length === 0) return toast.error('Select at least one location');
    if (!staff.user_id) {
      toast.error('This staff has no linked account yet. Create one from Add Staff first.');
      return;
    }
    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke('clinic-admin-reset-credentials', {
        body: {
          target_user_id: staff.user_id,
          clinic_id: clinicId,
          mode: 'set_password',
          new_password: password,
          branch_ids: selected,
          notes: isEdit ? 'Edited login credentials' : 'Created login credentials',
        },
      });
      if (error) throw new Error(error.message);
      if ((data as any)?.error) throw new Error((data as any).error);
      toast.success(isEdit ? 'Credentials updated' : 'Login credentials created');
      onSaved?.();
      onClose();
      setPassword('');
      setConfirm('');
    } catch (e: any) {
      toast.error(e.message || 'Failed to save credentials');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-primary" />
            {isEdit ? 'Edit' : 'Add'} Login Credentials
          </DialogTitle>
          <DialogDescription>
            {staff.full_name} will sign in using the user ID below.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label>User ID</Label>
            <Input value={userId} readOnly className="bg-muted" />
            {!userId && (
              <p className="mt-1 text-xs text-destructive flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" /> Add an email or phone on this staff member first.
              </p>
            )}
          </div>

          <div>
            <Label>Password</Label>
            <div className="relative">
              <Input
                type={show ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
              />
              <button
                type="button"
                onClick={() => setShow(!show)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <Label>Confirm password</Label>
            <Input
              type={show ? 'text' : 'password'}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </div>

          <div>
            <Label>Assign to locations</Label>
            <div className="mt-2 space-y-2 rounded-md border border-border p-3 max-h-40 overflow-y-auto">
              {branches.map((b) => (
                <label key={b.id} className="flex items-center gap-2 text-sm cursor-pointer">
                  <Checkbox
                    checked={selected.includes(b.id)}
                    onCheckedChange={() => toggleBranch(b.id)}
                  />
                  {b.branch_name}
                </label>
              ))}
              {branches.length === 0 && (
                <p className="text-xs text-muted-foreground">No branches available.</p>
              )}
            </div>
          </div>

          <Button className="w-full" onClick={handleSubmit} disabled={submitting}>
            {submitting ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving...</>
            ) : (
              'Login'
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
