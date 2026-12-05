import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Banknote, Plus, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { MasterBulkImportButton } from '@/components/bulk-upload';

type AccountType = 'cash' | 'bank' | 'upi' | 'wallet' | 'other';

interface AccountFormState {
  id?: string;
  name: string;
  account_type: AccountType;
  current_balance: string;
  is_primary: boolean;
  is_active: boolean;
}

const empty: AccountFormState = {
  name: '',
  account_type: 'bank',
  current_balance: '0',
  is_primary: false,
  is_active: true,
};

export function AccountsManager() {
  const { clinicId } = useClinicAdminAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<AccountFormState>(empty);

  const { data: accounts = [], isLoading } = useQuery({
    queryKey: ['financial-accounts', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('financial_accounts' as any)
        .select('*')
        .eq('clinic_id', clinicId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!form.name.trim()) throw new Error('Name is required');
      const payload: any = {
        clinic_id: clinicId,
        name: form.name.trim(),
        account_type: form.account_type,
        current_balance: Number(form.current_balance) || 0,
        is_primary: form.is_primary,
        is_active: form.is_active,
      };
      if (form.id) {
        const { error } = await supabase.from('financial_accounts' as any).update(payload).eq('id', form.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('financial_accounts' as any).insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success('Saved');
      setOpen(false);
      setForm(empty);
      qc.invalidateQueries({ queryKey: ['financial-accounts'] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('financial_accounts' as any).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Account deleted');
      qc.invalidateQueries({ queryKey: ['financial-accounts'] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const startEdit = (a: any) => {
    setForm({
      id: a.id,
      name: a.name,
      account_type: a.account_type,
      current_balance: String(a.current_balance ?? 0),
      is_primary: !!a.is_primary,
      is_active: !!a.is_active,
    });
    setOpen(true);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Banknote className="h-5 w-5 text-primary" />
            <div>
              <CardTitle>Accounts</CardTitle>
              <CardDescription>Bank, cash, UPI and wallet accounts used by your clinic.</CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
          <MasterBulkImportButton
            entity="financial_account"
            clinicId={clinicId}
            onComplete={() => qc.invalidateQueries({ queryKey: ['financial-accounts'] })}
          />
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setForm(empty); }}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="h-4 w-4 mr-1" />Add Account</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{form.id ? 'Edit Account' : 'Add Account'}</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div>
                  <Label>Name</Label>
                  <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="HDFC Current A/C" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>A/c Type</Label>
                    <Select value={form.account_type} onValueChange={(v) => setForm({ ...form, account_type: v as AccountType })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="bank">Bank</SelectItem>
                        <SelectItem value="cash">Cash</SelectItem>
                        <SelectItem value="upi">UPI</SelectItem>
                        <SelectItem value="wallet">Wallet</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Current Balance</Label>
                    <Input type="number" step="0.01" value={form.current_balance} onChange={(e) => setForm({ ...form, current_balance: e.target.value })} />
                  </div>
                </div>
                <div className="flex items-center justify-between border rounded-md p-2">
                  <Label className="m-0">Mark as primary</Label>
                  <Switch checked={form.is_primary} onCheckedChange={(v) => setForm({ ...form, is_primary: v })} />
                </div>
                <div className="flex items-center justify-between border rounded-md p-2">
                  <Label className="m-0">Active</Label>
                  <Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={() => save.mutate()} disabled={save.isPending}>Save</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : accounts.length === 0 ? (
          <p className="text-sm text-muted-foreground">No accounts yet. Click "Add Account" to create one.</p>
        ) : (
          <div className="border rounded-md divide-y">
            {accounts.map((a: any) => (
              <div key={a.id} className="flex items-center justify-between p-3">
                <div className="flex items-center gap-3">
                  <div>
                    <div className="font-medium flex items-center gap-2">
                      {a.name}
                      {a.is_primary && <Badge variant="secondary">Primary</Badge>}
                      {!a.is_active && <Badge variant="outline">Inactive</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground capitalize">{a.account_type}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold">₹{Number(a.current_balance ?? 0).toFixed(2)}</span>
                  <Button size="icon" variant="ghost" onClick={() => startEdit(a)}><Pencil className="h-4 w-4" /></Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => { if (confirm(`Delete account "${a.name}"?`)) remove.mutate(a.id); }}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
