import RedeemOnInvoiceButton from '../components/RedeemOnInvoiceButton';
import NoirHeroCard from '../components/NoirHeroCard';
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger,
} from '@/components/ui/dialog';
import { Plus, Gift, History } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { useAuth } from '@/contexts/AuthContext';

interface Props { patientId: string; appointmentId?: string | null; }

const STATUS_VARIANT: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  active: 'default', consumed: 'secondary', expired: 'outline', cancelled: 'destructive',
};

const VouchersTab: React.FC<Props> = ({ patientId }) => {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { clinicId } = useClinicAdminAuth();
  const [open, setOpen] = useState(false);
  const [historyId, setHistoryId] = useState<string | null>(null);
  const [form, setForm] = useState({ code: '', amount: '', valid_to: '', notes: '' });

  const { data: vouchers = [], isLoading } = useQuery({
    queryKey: ['patient-vouchers', patientId, clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('vouchers')
        .select('*')
        .eq('patient_id', patientId).eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const { data: redemptions = [] } = useQuery({
    queryKey: ['voucher-redemptions', historyId, clinicId],
    enabled: !!historyId,
    queryFn: async () => {
      if (!clinicId || !historyId || !vouchers.some(v => v.id === historyId)) return [];
      const { data, error } = await supabase
        .from('voucher_redemptions')
        .select('*')
        .eq('voucher_id', historyId)
        .order('redeemed_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const createMut = useMutation({
    mutationFn: async () => {
      if (!clinicId) throw new Error('Clinic context missing');
      const code = form.code.trim() || `VCH-${Date.now().toString(36).toUpperCase()}`;
      const amount = parseFloat(form.amount);
      if (!amount || amount <= 0) throw new Error('Amount must be greater than 0');
      const { error } = await supabase.from('vouchers').insert({
        patient_id: patientId,
        clinic_id: clinicId,
        code,
        amount,
        valid_to: form.valid_to || null,
        notes: form.notes || null,
        created_by: user?.id || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['patient-vouchers', patientId, clinicId] });
      setOpen(false);
      setForm({ code: '', amount: '', valid_to: '', notes: '' });
      toast.success('Voucher issued');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const cancelMut = useMutation({
    mutationFn: async (id: string) => {
      if (!clinicId) throw new Error('Clinic context missing');
      const { error } = await supabase.from('vouchers').update({ status: 'cancelled' }).eq('id', id).eq('clinic_id', clinicId).eq('patient_id', patientId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['patient-vouchers', patientId, clinicId] });
      toast.success('Voucher cancelled');
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-foreground">Vouchers ({vouchers.length})</h3>
        <div className="flex items-center gap-2"><RedeemOnInvoiceButton patientId={patientId} />
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-1.5"><Plus className="h-4 w-4" /> Issue Voucher</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Issue New Voucher</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>Voucher Code (optional)</Label>
                <Input placeholder="Auto-generated if blank" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
              </div>
              <div>
                <Label>Amount (₹)</Label>
                <Input type="number" min="0" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              </div>
              <div>
                <Label>Valid Until</Label>
                <Input type="date" value={form.valid_to} onChange={(e) => setForm({ ...form, valid_to: e.target.value })} />
              </div>
              <div>
                <Label>Notes</Label>
                <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={() => createMut.mutate()} disabled={createMut.isPending}>Issue</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog></div>
      </div>

      {vouchers.length > 0 && (() => {
        const act = vouchers.filter((v: any) => v.status === 'active');
        const bal = act.reduce((x: number, v: any) => x + Number(v.balance_amount || 0), 0);
        const exp = act.filter((v: any) => v.valid_to && new Date(v.valid_to).getTime() >= Date.now() && (new Date(v.valid_to).getTime() - Date.now()) / 86400000 <= 30).length;
        return <NoirHeroCard eyebrow="Vouchers" value={`₹${bal.toLocaleString('en-IN')}`} caption="Balance left on active vouchers" icon={Gift}
          stats={[{ label: 'Active', value: act.length }, { label: 'Total issued', value: vouchers.length }, { label: 'Expiring in 30 days', value: exp, warn: exp > 0 }]} />;
      })()}
      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {!isLoading && vouchers.length === 0 && (
        <Card><CardContent className="p-8 text-center">
          <Gift className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">No vouchers issued.</p>
        </CardContent></Card>
      )}

      {vouchers.map((v: any) => (
        <Card key={v.id}>
          <CardContent className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono text-sm font-semibold">{v.code}</span>
                  <Badge variant={STATUS_VARIANT[v.status] || 'outline'} className="capitalize text-xs">{v.status}</Badge>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  <div><p className="text-muted-foreground">Amount</p><p className="font-semibold">₹{Number(v.amount).toFixed(2)}</p></div>
                  <div><p className="text-muted-foreground">Balance</p><p className="font-semibold text-scoring-excellent">₹{Number(v.balance_amount).toFixed(2)}</p></div>
                  <div><p className="text-muted-foreground">Valid Till</p><p className="font-semibold">{v.valid_to ? format(new Date(v.valid_to), 'dd MMM yyyy') : '—'}</p></div>
                </div>
                {v.notes && <p className="text-xs text-muted-foreground mt-2">{v.notes}</p>}
              </div>
              <div className="flex flex-col gap-1">
                <Button size="sm" variant="ghost" className="gap-1.5" onClick={() => setHistoryId(v.id)}>
                  <History className="h-3.5 w-3.5" /> History
                </Button>
                {v.status === 'active' && (
                  <Button size="sm" variant="ghost" className="text-destructive" onClick={() => { if (confirm('Cancel this voucher?')) cancelMut.mutate(v.id); }}>
                    Cancel
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}

      <Dialog open={!!historyId} onOpenChange={(o) => !o && setHistoryId(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Redemption History</DialogTitle></DialogHeader>
          <div className="space-y-2">
            {redemptions.length === 0 && <p className="text-sm text-muted-foreground">No redemptions yet.</p>}
            {redemptions.map((r: any) => (
              <div key={r.id} className="flex justify-between text-sm p-2 rounded bg-muted/30">
                <span>{format(new Date(r.redeemed_at), 'dd MMM yyyy, h:mm a')}</span>
                <span className="font-semibold">₹{Number(r.amount).toFixed(2)}</span>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default VouchersTab;
