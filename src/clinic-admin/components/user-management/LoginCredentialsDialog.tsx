import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Copy, Loader2 } from 'lucide-react';

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  targetUserId: string | null;
  targetEmail?: string | null;
  targetName?: string | null;
  clinicId: string | null;
}

export function LoginCredentialsDialog({ open, onOpenChange, targetUserId, targetEmail, targetName, clinicId }: Props) {
  const { toast } = useToast();
  const [tab, setTab] = useState<'set' | 'reset'>('set');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [tempPwd, setTempPwd] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !clinicId) return;
    setPassword(''); setConfirm(''); setTempPwd(null); setSelected([]); setBranches([]);
    supabase.from('clinic_branches').select('id,branch_name').eq('clinic_id', clinicId).eq('is_active', true)
      .then(({ data }) => setBranches((data || []).map((b: any) => ({ id: b.id, name: b.branch_name }))));
  }, [open, clinicId, targetUserId]);

  const toggle = (id: string) => setSelected((s) => s.includes(id) ? s.filter(x => x !== id) : [...s, id]);

  const submit = async () => {
    if (!targetUserId || !clinicId) return;
    setBusy(true); setTempPwd(null);
    try {
      const body: any = { target_user_id: targetUserId, clinic_id: clinicId, branch_ids: selected };
      if (tab === 'set') {
        if (password.length < 8) { toast({ title: 'Password too short (min 8)', variant: 'destructive' }); setBusy(false); return; }
        if (password !== confirm) { toast({ title: 'Passwords do not match', variant: 'destructive' }); setBusy(false); return; }
        body.mode = 'set_password'; body.new_password = password;
      } else {
        body.mode = 'temporary_password';
      }
      const { data, error } = await supabase.functions.invoke('clinic-admin-reset-credentials', { body });
      if (error) throw error;
      if (data?.error || !data?.success) throw new Error(data?.error || 'Password reset failed');
      if ((data as any)?.temporary_password) setTempPwd((data as any).temporary_password);
      toast({ title: tab === 'set' ? 'Password set' : 'Temporary password generated' });
      if (tab === 'set') onOpenChange(false);
    } catch (e: any) {
      toast({ title: 'Failed', description: e.message, variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const copy = (v: string) => { navigator.clipboard.writeText(v); toast({ title: 'Copied' }); };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Login Credentials</DialogTitle>
          <p className="text-xs text-muted-foreground mt-1">
            {targetName} {targetEmail && <>· <span className="font-mono">{targetEmail}</span></>}
          </p>
        </DialogHeader>

        <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="set">Set Password</TabsTrigger>
            <TabsTrigger value="reset">Generate Temp</TabsTrigger>
          </TabsList>
          <TabsContent value="set" className="space-y-3 mt-3">
            <div><Label>New Password</Label><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
            <div><Label>Confirm</Label><Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></div>
          </TabsContent>
          <TabsContent value="reset" className="space-y-3 mt-3">
            <p className="text-sm text-muted-foreground">A 14-char temporary password will be generated and shown once. Share it securely.</p>
            {tempPwd && (
              <div className="flex items-center gap-2 p-2 border rounded font-mono text-sm">
                <span className="flex-1">{tempPwd}</span>
                <Button size="icon" variant="ghost" onClick={() => copy(tempPwd)}><Copy className="w-4 h-4" /></Button>
              </div>
            )}
          </TabsContent>
        </Tabs>

        <div className="space-y-2 mt-2">
          <Label className="text-xs">Assign to branches (optional)</Label>
          <div className="max-h-32 overflow-auto border rounded p-2 space-y-1">
            {branches.map((b) => (
              <label key={b.id} className="flex items-center gap-2 text-sm cursor-pointer">
                <Checkbox checked={selected.includes(b.id)} onCheckedChange={() => toggle(b.id)} />
                {b.name}
              </label>
            ))}
            {branches.length === 0 && <p className="text-xs text-muted-foreground">No branches</p>}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          <Button onClick={submit} disabled={busy}>
            {busy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            {tab === 'set' ? 'Save Password' : 'Generate'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
