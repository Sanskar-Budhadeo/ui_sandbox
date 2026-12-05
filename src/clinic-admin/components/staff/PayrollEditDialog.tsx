import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clinicId: string;
  staffMemberId: string;
  staffName: string;
  periodStart: string;
  periodEnd: string;
  existing?: any;
}

export function PayrollEditDialog({ open, onOpenChange, clinicId, staffMemberId, staffName, periodStart, periodEnd, existing }: Props) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    base_amount: '0',
    bonuses: '0',
    deductions: '0',
    notes: '',
  });

  useEffect(() => {
    if (open) {
      setForm({
        base_amount: existing?.base_amount?.toString() || '0',
        bonuses: existing?.bonuses?.toString() || '0',
        deductions: existing?.deductions?.toString() || '0',
        notes: existing?.notes || '',
      });
    }
  }, [open, existing]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const base = parseFloat(form.base_amount) || 0;
      const bonuses = parseFloat(form.bonuses) || 0;
      const deductions = parseFloat(form.deductions) || 0;
      const net = base + bonuses - deductions;
      const payload = {
        clinic_id: clinicId,
        staff_id: staffMemberId,
        pay_period_start: periodStart,
        pay_period_end: periodEnd,
        base_amount: base,
        bonuses,
        deductions,
        gross_amount: base + bonuses,
        net_amount: net,
        notes: form.notes || null,
        status: existing?.status || 'pending',
      };
      if (existing?.id) {
        const { error } = await supabase.from('payroll_records').update(payload).eq('id', existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('payroll_records').insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success('Payroll updated');
      queryClient.invalidateQueries({ queryKey: ['staff-payouts'] });
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Salary — {staffName}</DialogTitle>
          <DialogDescription>Adjust base, bonuses, deductions for this pay period.</DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Base Amount</Label>
              <Input type="number" step="0.01" value={form.base_amount} onChange={(e) => setForm({ ...form, base_amount: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Bonuses</Label>
              <Input type="number" step="0.01" value={form.bonuses} onChange={(e) => setForm({ ...form, bonuses: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Deductions</Label>
              <Input type="number" step="0.01" value={form.deductions} onChange={(e) => setForm({ ...form, deductions: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saveMutation.isPending}>Save</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
