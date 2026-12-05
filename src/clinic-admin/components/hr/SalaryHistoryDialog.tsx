import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { format } from 'date-fns';
import { Loader2 } from 'lucide-react';

interface Props {
  staff: any | null;
  onOpenChange: (open: boolean) => void;
}

export function SalaryHistoryDialog({ staff, onOpenChange }: Props) {
  const { data: payrolls, isLoading } = useQuery({
    queryKey: ['salary-history', staff?.id],
    queryFn: async () => {
      if (!staff) return [];
      const { data, error } = await supabase
        .from('payroll_records')
        .select('*')
        .eq('staff_id', staff.id)
        .order('pay_period_start', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!staff,
  });

  const { data: advances } = useQuery({
    queryKey: ['salary-history-advances', staff?.id],
    queryFn: async () => {
      if (!staff) return [];
      const { data, error } = await supabase
        .from('staff_advances')
        .select('*')
        .eq('staff_id', staff.id);
      if (error) throw error;
      return data || [];
    },
    enabled: !!staff,
  });

  const totalEarned = payrolls?.reduce((s, p) => s + Number(p.net_amount || 0), 0) || 0;
  const totalAdvances = advances?.reduce((s, a) => s + Number(a.amount || 0), 0) || 0;

  return (
    <Dialog open={!!staff} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Salary History — {staff?.full_name}</DialogTitle>
          <DialogDescription>Month-by-month payroll and commission history.</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground">Total Earned</p><p className="text-lg font-semibold">₹{totalEarned.toLocaleString()}</p></CardContent></Card>
          <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground">Payouts</p><p className="text-lg font-semibold">{payrolls?.length || 0}</p></CardContent></Card>
          <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground">Total Advances</p><p className="text-lg font-semibold">₹{totalAdvances.toLocaleString()}</p></CardContent></Card>
        </div>

        {isLoading ? (
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto my-6" />
        ) : payrolls?.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">No payroll records yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Period</TableHead>
                <TableHead>Base</TableHead>
                <TableHead>Bonuses</TableHead>
                <TableHead>Deductions</TableHead>
                <TableHead>Net</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Paid On</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payrolls?.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>{format(new Date(p.pay_period_start), 'dd MMM')} – {format(new Date(p.pay_period_end), 'dd MMM yyyy')}</TableCell>
                  <TableCell>₹{Number(p.base_amount || 0).toLocaleString()}</TableCell>
                  <TableCell>₹{Number(p.bonuses || 0).toLocaleString()}</TableCell>
                  <TableCell>₹{Number(p.deductions || 0).toLocaleString()}</TableCell>
                  <TableCell className="font-semibold">₹{Number(p.net_amount || 0).toLocaleString()}</TableCell>
                  <TableCell>
                    <Badge variant={p.status === 'paid' ? 'default' : 'outline'} className="capitalize text-xs">{p.status}</Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {p.payment_date ? format(new Date(p.payment_date), 'dd MMM yyyy') : '—'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DialogContent>
    </Dialog>
  );
}
