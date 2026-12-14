import { useState } from 'react';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { KeyRound, Save } from 'lucide-react';
import { toast } from 'sonner';

const schema = z.object({
  password: z.string().min(8, 'At least 8 characters').max(72, 'Too long'),
  confirm: z.string(),
}).refine((d) => d.password === d.confirm, { message: 'Passwords do not match', path: ['confirm'] });

export function ChangePasswordCard() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);

  const onSave = async () => {
    const parsed = schema.safeParse({ password, confirm });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success('Password updated successfully');
    setPassword(''); setConfirm('');
  };

  return (
    <Card className="border-stone-200 shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
      <CardHeader>
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-slate-700" />
          <CardTitle>Change Password</CardTitle>
        </div>
        <CardDescription>
          Change your account password. Use at least 8 characters and avoid reusing old passwords.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>New Password</Label>
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          </div>
          <div className="space-y-1.5">
            <Label>Confirm Password</Label>
            <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
          </div>
        </div>
      </CardContent>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-[#FEFEFD] px-6 py-3.5">
        <p className="text-xs text-stone-600">Use a strong unique password of at least 8 characters.</p>
        <Button onClick={onSave} disabled={saving} className="bg-slate-900 hover:bg-slate-800 text-white">
          <Save className="h-4 w-4 mr-2" />Save Changes
        </Button>
      </div>
    </Card>
  );
}
