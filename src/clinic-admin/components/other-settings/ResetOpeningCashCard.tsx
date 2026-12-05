import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Wallet, Save } from 'lucide-react';
import { toast } from 'sonner';

export function ResetOpeningCashCard() {
  const { clinicId, user } = useClinicAdminAuth();
  const qc = useQueryClient();
  const [branchId, setBranchId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');

  const { data: branches = [] } = useQuery({
    queryKey: ['oc-branches', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data } = await supabase
        .from('clinic_branches')
        .select('id, branch_name')
        .eq('clinic_id', clinicId!);
      return data || [];
    },
  });

  const today = new Date().toISOString().split('T')[0];

  const { data: register, refetch } = useQuery({
    queryKey: ['oc-register', branchId, today],
    enabled: !!branchId && !!clinicId,
    queryFn: async () => {
      const { data } = await supabase
        .from('cash_registers')
        .select('*')
        .eq('clinic_id', clinicId!)
        .eq('branch_id', branchId)
        .eq('register_date', today)
        .maybeSingle();
      return data;
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!branchId) throw new Error('Select a branch');
      const value = parseFloat(amount);
      if (Number.isNaN(value)) throw new Error('Enter a valid amount');
      if (register?.id) {
        const { error } = await supabase
          .from('cash_registers')
          .update({ opening_balance: value })
          .eq('id', register.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('cash_registers').insert({
          clinic_id: clinicId,
          branch_id: branchId,
          register_date: today,
          opening_balance: value,
          status: 'open',
          opened_by: user?.id,
          opened_at: new Date().toISOString(),
        } as any);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success('Opening cash updated');
      setAmount('');
      refetch();
      qc.invalidateQueries({ queryKey: ['oc-register'] });
    },
    onError: (e: any) => toast.error(e.message || 'Failed to save'),
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Wallet className="h-5 w-5 text-primary" />
          <CardTitle>Reset Opening Cash</CardTitle>
        </div>
        <CardDescription>
          Adjust today's opening cash for a branch. Use a negative value to deduct (e.g. cash deposited to bank).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <Label>Branch</Label>
            <Select value={branchId} onValueChange={setBranchId}>
              <SelectTrigger><SelectValue placeholder="Select branch" /></SelectTrigger>
              <SelectContent>
                {branches.map((b: any) => (
                  <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Today's Opening Cash (₹)</Label>
            <Input
              type="number"
              step="0.01"
              placeholder={register ? String(register.opening_balance ?? 0) : 'e.g. 2000 or -1000'}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            {register && (
              <p className="text-xs text-muted-foreground mt-1">
                Current opening cash: ₹{Number(register.opening_balance ?? 0).toFixed(2)}
              </p>
            )}
          </div>
        </div>
        <Button onClick={() => save.mutate()} disabled={save.isPending || !branchId}>
          <Save className="h-4 w-4 mr-2" />Save
        </Button>
      </CardContent>
    </Card>
  );
}
