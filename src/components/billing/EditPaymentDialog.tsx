/**
 * EditPaymentDialog — password-gated editor for an already-collected payment.
 *
 * Flow:
 *  1. Asks the current user to re-enter their account password (validated via
 *     supabase.auth.signInWithPassword against the session email).
 *  2. On success, exposes an inline editor for amount / payment_method / notes.
 *  3. Persists the change to `payments` and writes an audit row to
 *     `payment_edit_log`.
 */
import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { Loader2, Lock, ShieldCheck } from 'lucide-react';

export interface EditablePayment {
  id: string;
  amount: number;
  payment_method: string | null;
  notes: string | null;
  clinic_id?: string | null;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  payment: EditablePayment | null;
  onSaved?: () => void;
}

const METHODS = ['cash', 'card', 'upi', 'online', 'netbanking', 'wallet', 'petty_cash'];

export const EditPaymentDialog: React.FC<Props> = ({ open, onOpenChange, payment, onSaved }) => {
  const [step, setStep] = useState<'password' | 'edit'>('password');
  const [password, setPassword] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [saving, setSaving] = useState(false);

  const [amount, setAmount] = useState<number>(payment?.amount || 0);
  const [method, setMethod] = useState<string>(payment?.payment_method || 'cash');
  const [notes, setNotes] = useState<string>(payment?.notes || '');
  const [reason, setReason] = useState<string>('');

  React.useEffect(() => {
    if (open && payment) {
      setStep('password');
      setPassword('');
      setAmount(Number(payment.amount || 0));
      setMethod(payment.payment_method || 'cash');
      setNotes(payment.notes || '');
      setReason('');
    }
  }, [open, payment]);

  if (!payment) return null;

  const verifyPassword = async () => {
    setVerifying(true);
    try {
      const { data: sess } = await supabase.auth.getUser();
      const email = sess?.user?.email;
      if (!email) throw new Error('No active session');
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      setStep('edit');
    } catch (e: any) {
      toast({ title: 'Incorrect password', description: e?.message || 'Verification failed', variant: 'destructive' });
    } finally {
      setVerifying(false);
    }
  };

  const save = async () => {
    if (!reason.trim()) {
      toast({ title: 'Reason required', description: 'Please enter a reason for editing this payment.', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData?.user?.id;
      if (!uid) throw new Error('Not authenticated');

      const { error: upErr } = await supabase
        .from('payments')
        .update({ amount, payment_method: method, notes })
        .eq('id', payment.id);
      if (upErr) throw upErr;

      // Audit log (best-effort)
      const { error: logErr } = await supabase.from('payment_edit_log').insert({
        payment_id: payment.id,
        clinic_id: payment.clinic_id ?? null,
        edited_by: uid,
        old_amount: payment.amount,
        new_amount: amount,
        old_method: payment.payment_method,
        new_method: method,
        old_notes: payment.notes,
        new_notes: notes,
        reason,
      } as any);
      if (logErr) console.warn('Failed to write payment_edit_log', logErr);

      toast({ title: 'Payment updated', description: 'Changes saved successfully.' });
      onSaved?.();
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: 'Failed to update payment', description: e?.message || String(e), variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {step === 'password' ? <Lock className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4 text-scoring-excellent" />}
            {step === 'password' ? 'Confirm your password' : 'Edit collected payment'}
          </DialogTitle>
          <DialogDescription>
            {step === 'password'
              ? 'Editing a collected payment is audited. Please re-enter your account password to continue.'
              : 'All changes are logged with your user ID and the reason you provide.'}
          </DialogDescription>
        </DialogHeader>

        {step === 'password' ? (
          <div className="space-y-3">
            <Label htmlFor="edit-pay-pwd">Password</Label>
            <Input
              id="edit-pay-pwd"
              type="password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && password) verifyPassword(); }}
            />
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Amount (₹)</Label>
                <Input type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
              </div>
              <div className="space-y-1.5">
                <Label>Method</Label>
                <Select value={method} onValueChange={setMethod}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {METHODS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Reason for edit <span className="text-destructive">*</span></Label>
              <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Required for audit log" />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          {step === 'password' ? (
            <Button disabled={!password || verifying} onClick={verifyPassword}>
              {verifying && <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />} Verify
            </Button>
          ) : (
            <Button disabled={saving} onClick={save}>
              {saving && <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />} Save changes
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default EditPaymentDialog;
