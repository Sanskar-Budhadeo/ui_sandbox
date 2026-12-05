import RedeemOnInvoiceButton from '../components/RedeemOnInvoiceButton';
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Gift, Plus } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { useAuth } from '@/contexts/AuthContext';

interface Props { patientId: string; appointmentId?: string | null; }
const db = supabase as any;
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

const GiftCardsTab: React.FC<Props> = ({ patientId }) => {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { clinicId } = useClinicAdminAuth();
  const [open, setOpen] = useState(false);
  const [useCard, setUseCard] = useState<any | null>(null);
  const [useAmt, setUseAmt] = useState('');
  const [form, setForm] = useState({ amount: '', valid_to: '', from_name: '', message: '' });
  const key = ['patient-gift-cards', patientId];

  const { data: cards = [], isLoading } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await db.from('gift_cards').select('*').eq('patient_id', patientId).order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const issue = useMutation({
    mutationFn: async () => {
      if (!clinicId) throw new Error('Clinic not found for your account');
      const amount = parseFloat(form.amount);
      if (!amount || amount <= 0) throw new Error('Enter an amount above 0');
      const code = `GC-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Date.now().toString(36).slice(-4).toUpperCase()}`;
      const { error } = await db.from('gift_cards').insert({
        clinic_id: clinicId, patient_id: patientId, code, amount, balance: amount,
        valid_to: form.valid_to || null, from_name: form.from_name || null, message: form.message || null, created_by: user?.id || null,
      });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: key }); setOpen(false); setForm({ amount: '', valid_to: '', from_name: '', message: '' }); toast.success('Gift card issued'); },
    onError: (e: any) => toast.error(e.message),
  });

  const redeem = useMutation({
    mutationFn: async () => {
      const amt = parseFloat(useAmt);
      if (!amt || amt <= 0) throw new Error('Enter an amount above 0');
      if (amt > Number(useCard.balance)) throw new Error('Amount is more than the card balance');
      const newBal = Number(useCard.balance) - amt;
      const { error: e1 } = await db.from('gift_card_redemptions').insert({ gift_card_id: useCard.id, amount: amt, redeemed_by: user?.id || null });
      if (e1) throw e1;
      const { error: e2 } = await db.from('gift_cards').update({ balance: newBal, status: newBal <= 0 ? 'used' : 'active' }).eq('id', useCard.id);
      if (e2) throw e2;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: key }); setUseCard(null); setUseAmt(''); toast.success('Gift card used'); },
    onError: (e: any) => toast.error(e.message),
  });

  const statusOf = (c: any) => (c.status === 'active' && c.valid_to && new Date(c.valid_to) < new Date() ? 'expired' : c.status);
  const active = cards.filter((c: any) => statusOf(c) === 'active');

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-foreground">Gift Cards ({cards.length})</h3>
        <div className="flex items-center gap-2"><RedeemOnInvoiceButton patientId={patientId} /><Button size="sm" className="gap-1.5" onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Issue Gift Card</Button></div>
      </div>

      {cards.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          <Card className="rounded-2xl"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Active cards</p><p className="text-xl font-bold">{active.length}</p></CardContent></Card>
          <Card className="rounded-2xl"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Balance left</p><p className="text-xl font-bold">{inr(active.reduce((s: number, c: any) => s + Number(c.balance || 0), 0))}</p></CardContent></Card>
        </div>
      )}

      {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : !cards.length ? (
        <Card className="rounded-2xl"><CardContent className="p-8 text-center">
          <Gift className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">No gift cards issued to this patient yet.</p>
        </CardContent></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {cards.map((c: any) => {
            const st = statusOf(c);
            const on = st === 'active';
            return (
              <div key={c.id} className={`relative overflow-hidden rounded-2xl p-5 shadow-xl ${on ? 'bg-[#0a0a0a]' : 'bg-card border border-border'}`}>
                {on && <div className="absolute -top-8 -right-8 h-32 w-32 rounded-full bg-emerald-500/25 blur-3xl" />}
                <div className="relative flex items-start justify-between">
                  <div>
                    <p className={`text-xs uppercase tracking-[0.3em] ${on ? 'text-emerald-400' : 'text-muted-foreground'}`}>Gift Card</p>
                    <p className={`mt-2 text-3xl font-bold ${on ? 'text-primary-foreground' : 'text-foreground'}`}>{inr(Number(c.balance))}</p>
                    <p className={`text-xs ${on ? 'text-primary-foreground/60' : 'text-muted-foreground'}`}>of {inr(Number(c.amount))}</p>
                  </div>
                  {on ? <Gift className="h-6 w-6 text-emerald-400" /> : <Badge variant="secondary" className="capitalize">{st}</Badge>}
                </div>
                <p className={`relative mt-3 font-mono text-sm ${on ? 'text-primary-foreground' : 'text-foreground'}`}>{c.code}</p>
                <p className={`relative text-xs ${on ? 'text-primary-foreground/60' : 'text-muted-foreground'}`}>
                  {c.from_name ? `From ${c.from_name} · ` : ''}{c.valid_to ? `Valid till ${format(new Date(c.valid_to), 'dd MMM yyyy')}` : 'No expiry'}
                </p>
                {c.message && <p className={`relative mt-1 text-xs italic ${on ? 'text-primary-foreground/60' : 'text-muted-foreground'}`}>"{c.message}"</p>}
                {on && (
                  <div className="relative mt-4 flex gap-2">
                    <Button size="sm" onClick={() => { setUseCard(c); setUseAmt(''); }}>Use amount</Button>
                    <Button size="sm" variant="ghost" className="text-primary-foreground/70 hover:text-primary-foreground hover:bg-emerald-500/10"
                      onClick={async () => { if (!confirm('Cancel this gift card?')) return; await db.from('gift_cards').update({ status: 'cancelled' }).eq('id', c.id); qc.invalidateQueries({ queryKey: key }); }}>
                      Cancel
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Issue Gift Card</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Amount (₹)</Label><Input type="number" min="0" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
            <div><Label>Valid until</Label><Input type="date" value={form.valid_to} onChange={(e) => setForm({ ...form, valid_to: e.target.value })} /></div>
            <div><Label>From (optional)</Label><Input value={form.from_name} onChange={(e) => setForm({ ...form, from_name: e.target.value })} /></div>
            <div><Label>Message (optional)</Label><Input value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => issue.mutate()} disabled={issue.isPending}>Issue</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!useCard} onOpenChange={(o) => !o && setUseCard(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Use gift card {useCard?.code}</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Balance: {inr(Number(useCard?.balance || 0))}</p>
          <div><Label>Amount to use (₹)</Label><Input type="number" min="0" value={useAmt} onChange={(e) => setUseAmt(e.target.value)} /></div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setUseCard(null)}>Cancel</Button>
            <Button onClick={() => redeem.mutate()} disabled={redeem.isPending}>Confirm</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default GiftCardsTab;
