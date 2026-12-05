import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format } from 'date-fns';
import { toast } from 'sonner';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clinicId: string;
  staffMemberId: string;
  staffName: string;
  periodStart: string; // yyyy-mm-dd
  periodEnd: string;
  suggestedAmount: number;
  existingPayrollId?: string | null;
}

export function PaySalaryDialog({
  open, onOpenChange, clinicId, staffMemberId, staffName,
  periodStart, periodEnd, suggestedAmount, existingPayrollId,
}: Props) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    payment_date: format(new Date(), 'yyyy-MM-dd'),
    amount: suggestedAmount.toFixed(2),
    payment_method: 'cash',
    notes: '',
    add_to_expense: false,
  });

  const payMutation = useMutation({
    mutationFn: async () => {
      const amount = parseFloat(form.amount) || 0;
      const payload = {
        clinic_id: clinicId,
        staff_id: staffMemberId,
        pay_period_start: periodStart,
        pay_period_end: periodEnd,
        base_amount: amount,
        gross_amount: amount,
        net_amount: amount,
        status: 'paid',
        payment_date: form.payment_date,
        payment_method: form.payment_method,
        notes: form.notes || null,
      };
      if (existingPayrollId) {
        const { error } = await supabase.from('payroll_records').update(payload).eq('id', existingPayrollId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('payroll_records').insert(payload);
        if (error) throw error;
      }
      if (form.add_to_expense) {
        await supabase.from('expenses').insert({
          clinic_id: clinicId,
          expense_date: form.payment_date,
          amount,
          description: `Salary payment to ${staffName} (${periodStart} – ${periodEnd})`,
          payment_method: form.payment_method,
        } as any);
      }
    },
    onSuccess: () => {
      toast.success('Salary payment recorded');
      queryClient.invalidateQueries({ queryKey: ['staff-payouts'] });
      queryClient.invalidateQueries({ queryKey: ['salary-history'] });
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Pay Salary — {staffName}</DialogTitle>
          <DialogDescription>
            Period {format(new Date(periodStart), 'dd MMM')} – {format(new Date(periodEnd), 'dd MMM yyyy')}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); payMutation.mutate(); }} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Payment Date *</Label>
              <Input type="date" value={form.payment_date} onChange={(e) => setForm({ ...form, payment_date: e.target.value })} required />
            </div>
            <div className="space-y-1.5">
              <Label>Amount (₹) *</Label>
              <Input type="number" min="0" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Mode of Payment</Label>
            <Select value={form.payment_method} onValueChange={(v) => setForm({ ...form, payment_method: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="cash">Cash</SelectItem>
                <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                <SelectItem value="upi">UPI</SelectItem>
                <SelectItem value="cheque">Cheque</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Remarks</Label>
            <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional notes" />
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="ate" checked={form.add_to_expense} onCheckedChange={(c) => setForm({ ...form, add_to_expense: !!c })} />
            <Label htmlFor="ate" className="cursor-pointer">Add to Expense</Label>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={payMutation.isPending}>Save</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
