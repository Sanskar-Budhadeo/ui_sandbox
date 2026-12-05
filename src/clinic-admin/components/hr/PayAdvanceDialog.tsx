import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

interface Props {
  staff: any | null;
  clinicId: string | null;
  onOpenChange: (open: boolean) => void;
}

export function PayAdvanceDialog({ staff, clinicId, onOpenChange }: Props) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    advance_date: format(new Date(), 'yyyy-MM-dd'),
    amount: '',
    payment_mode: 'cash',
    remarks: '',
    add_to_expense: false,
  });

  const { data: history, isLoading } = useQuery({
    queryKey: ['staff-advances', staff?.id],
    queryFn: async () => {
      if (!staff) return [];
      const { data, error } = await supabase
        .from('staff_advances')
        .select('*')
        .eq('staff_id', staff.id)
        .order('advance_date', { ascending: false })
        .limit(20);
      if (error) throw error;
      return data || [];
    },
    enabled: !!staff,
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!clinicId || !staff) throw new Error('Missing data');
      const { error } = await supabase.from('staff_advances').insert({
        clinic_id: clinicId,
        staff_id: staff.id,
        advance_date: form.advance_date,
        amount: parseFloat(form.amount),
        payment_mode: form.payment_mode,
        remarks: form.remarks || null,
        add_to_expense: form.add_to_expense,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Advance recorded');
      queryClient.invalidateQueries({ queryKey: ['staff-advances', staff?.id] });
      setForm({ ...form, amount: '', remarks: '' });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={!!staff} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Pay Advance — {staff?.full_name}</DialogTitle>
          <DialogDescription>Record an advance payment; it will be auto-deducted from the next payroll.</DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }}
          className="space-y-4 border rounded-lg p-4"
        >
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Date *</Label>
              <Input type="date" value={form.advance_date} onChange={(e) => setForm({ ...form, advance_date: e.target.value })} required />
            </div>
            <div className="space-y-2">
              <Label>Amount (₹) *</Label>
              <Input type="number" min="1" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Mode of Payment</Label>
            <Select value={form.payment_mode} onValueChange={(v) => setForm({ ...form, payment_mode: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="cash">Cash</SelectItem>
                <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                <SelectItem value="upi">UPI</SelectItem>
                <SelectItem value="cheque">Cheque</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Remarks</Label>
            <Textarea value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} placeholder="Optional notes" />
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="add-to-expense"
              checked={form.add_to_expense}
              onCheckedChange={(c) => setForm({ ...form, add_to_expense: !!c })}
            />
            <Label htmlFor="add-to-expense" className="cursor-pointer">Add to Expense</Label>
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={createMutation.isPending || !form.amount}>
              {createMutation.isPending ? 'Saving...' : 'Record Advance'}
            </Button>
          </div>
        </form>

        <div className="space-y-2">
          <h4 className="text-sm font-semibold">Recent Advances</h4>
          {isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mx-auto my-4" />
          ) : history?.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No advances recorded yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Mode</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Remarks</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history?.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{format(new Date(row.advance_date), 'dd MMM yyyy')}</TableCell>
                    <TableCell className="font-medium">₹{Number(row.amount).toLocaleString()}</TableCell>
                    <TableCell className="capitalize text-xs">{row.payment_mode?.replace('_', ' ')}</TableCell>
                    <TableCell>
                      <Badge variant={row.status === 'adjusted' ? 'default' : 'outline'} className="capitalize text-xs">
                        {row.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-xs truncate">{row.remarks || '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
