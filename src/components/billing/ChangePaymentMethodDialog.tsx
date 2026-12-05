import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  invoiceId: string;
  clinicId: string;
  paymentId?: string;
  currentMethod?: string | null;
  onChanged?: () => void;
}

const METHODS = ['cash', 'card', 'upi', 'wallet', 'cheque', 'netbanking', 'points'];

export const ChangePaymentMethodDialog: React.FC<Props> = ({
  open, onOpenChange, invoiceId, clinicId, paymentId, currentMethod, onChanged,
}) => {
  const [newMethod, setNewMethod] = useState<string>(currentMethod || 'cash');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!newMethod || newMethod === currentMethod) {
      toast.error('Please pick a different payment method');
      return;
    }
    setSaving(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const changedBy = userData?.user?.id ?? null;

      // Update the actual payment row if provided
      if (paymentId) {
        const { error } = await supabase
          .from('payments')
          .update({ payment_method: newMethod })
          .eq('id', paymentId);
        if (error) throw error;
      }

      // Audit log
      const { error: logErr } = await supabase.from('payment_method_changes').insert({
        invoice_id: invoiceId,
        clinic_id: clinicId,
        payment_id: paymentId ?? null,
        old_payment_method: currentMethod ?? null,
        new_payment_method: newMethod,
        reason: reason.trim() || null,
        changed_by: changedBy,
      });
      if (logErr) throw logErr;

      toast.success('Payment method updated');
      onChanged?.();
      onOpenChange(false);
    } catch (e: any) {
      console.error(e);
      toast.error(e.message || 'Failed to update payment method');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Change Payment Method</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {currentMethod && (
            <div className="text-sm text-muted-foreground">
              Current: <span className="font-medium capitalize text-foreground">{currentMethod}</span>
            </div>
          )}
          <div className="space-y-2">
            <Label>New method</Label>
            <Select value={newMethod} onValueChange={setNewMethod}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {METHODS.map(m => (
                  <SelectItem key={m} value={m} className="capitalize">{m}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Reason (optional)</Label>
            <Input value={reason} onChange={e => setReason(e.target.value)} placeholder="Why is the method being changed?" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
            Save change
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ChangePaymentMethodDialog;
