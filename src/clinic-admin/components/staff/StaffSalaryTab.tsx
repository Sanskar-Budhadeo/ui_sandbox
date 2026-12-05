import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Loader2, ChevronLeft, ChevronRight, Pencil, Wallet, Eye } from 'lucide-react';
import { format, startOfMonth, endOfMonth, addMonths, subMonths } from 'date-fns';
import { PayAdvanceDialog } from '../hr/PayAdvanceDialog';
import { PaySalaryDialog } from './PaySalaryDialog';
import { PayrollEditDialog } from './PayrollEditDialog';

interface Props {
  clinicId: string;
}

export function StaffSalaryTab({ clinicId }: Props) {
  const [cursor, setCursor] = useState(startOfMonth(new Date()));
  const [advanceStaff, setAdvanceStaff] = useState<any>(null);
  const [payState, setPayState] = useState<{ staff: any; payroll: any | null } | null>(null);
  const [editState, setEditState] = useState<{ staff: any; payroll: any | null } | null>(null);
  const [viewState, setViewState] = useState<{ staff: any; payroll: any | null } | null>(null);

  const periodStart = format(cursor, 'yyyy-MM-dd');
  const periodEnd = format(endOfMonth(cursor), 'yyyy-MM-dd');

  const { data: rows, isLoading } = useQuery({
    queryKey: ['staff-payouts', clinicId, periodStart, periodEnd],
    queryFn: async () => {
      const { data: members, error } = await supabase
        .from('staff_members')
        .select('id, full_name, role, base_salary, salary_type, previous_balance')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('full_name');
      if (error) throw error;
      if (!members?.length) return [];

      const staffIds = members.map((m) => m.id);
      const [{ data: payrolls }, { data: advances }] = await Promise.all([
        supabase
          .from('payroll_records')
          .select('*')
          .eq('clinic_id', clinicId)
          .in('staff_id', staffIds)
          .gte('pay_period_start', periodStart)
          .lte('pay_period_end', periodEnd),
        supabase
          .from('staff_advances')
          .select('staff_id, amount, status')
          .eq('clinic_id', clinicId)
          .in('staff_id', staffIds)
          .gte('advance_date', periodStart)
          .lte('advance_date', periodEnd),
      ]);

      const payrollByStaff = new Map((payrolls || []).map((p: any) => [p.staff_id, p]));
      const advanceByStaff = new Map<string, number>();
      (advances || []).forEach((a: any) => {
        advanceByStaff.set(a.staff_id, (advanceByStaff.get(a.staff_id) || 0) + Number(a.amount || 0));
      });

      return members.map((m) => {
        const p: any = payrollByStaff.get(m.id);
        const advance = advanceByStaff.get(m.id) || 0;
        const base = p?.base_amount ?? Number(m.base_salary || 0);
        const bonuses = Number(p?.bonuses || 0);
        const deductions = Number(p?.deductions || 0);
        const prev = Number(m.previous_balance || 0);
        const net = p?.net_amount ?? base + bonuses - deductions - advance + prev;
        return {
          member: m,
          payroll: p || null,
          advance,
          base,
          bonuses,
          deductions,
          prev,
          net,
          status: p?.status || 'pending',
        };
      });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => setCursor(subMonths(cursor, 1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="text-lg font-semibold w-36 text-center">{format(cursor, 'MMMM yyyy')}</div>
          <Button variant="outline" size="icon" onClick={() => setCursor(addMonths(cursor, 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Amounts shown are calculated until today for the selected month.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Salary & Commissions</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto my-6" />
          ) : !rows || rows.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">
              No staff with salary settings. Configure salary from the Manage Staff tab.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Staff</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead className="text-right">Base</TableHead>
                  <TableHead className="text-right">Bonuses</TableHead>
                  <TableHead className="text-right">Advances</TableHead>
                  <TableHead className="text-right">Prev Bal</TableHead>
                  <TableHead className="text-right">Net</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.member.id}>
                    <TableCell className="font-medium">{r.member.full_name}</TableCell>
                    <TableCell className="capitalize text-xs">{r.member.role?.replace('_', ' ')}</TableCell>
                    <TableCell className="text-right">₹{Number(r.base).toLocaleString()}</TableCell>
                    <TableCell className="text-right">₹{Number(r.bonuses).toLocaleString()}</TableCell>
                    <TableCell className="text-right">₹{Number(r.advance).toLocaleString()}</TableCell>
                    <TableCell className="text-right">₹{Number(r.prev).toLocaleString()}</TableCell>
                    <TableCell className="text-right font-semibold">₹{Number(r.net).toLocaleString()}</TableCell>
                    <TableCell>
                      <Badge variant={r.status === 'paid' ? 'default' : 'outline'} className="capitalize text-xs">
                        {r.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" title="View" onClick={() => setViewState({ staff: r.member, payroll: r.payroll })}>
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" title="Edit" onClick={() => setEditState({ staff: r.member, payroll: r.payroll })}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" title="Pay Advance" onClick={() => setAdvanceStaff(r.member)}>
                          <Wallet className="h-4 w-4" />
                        </Button>
                        {r.status !== 'paid' && (
                          <Button variant="outline" size="sm" onClick={() => setPayState({ staff: r.member, payroll: r.payroll })}>
                            Click to Pay
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <PayAdvanceDialog
        staff={advanceStaff}
        clinicId={clinicId}
        onOpenChange={(open) => !open && setAdvanceStaff(null)}
      />

      {payState && (
        <PaySalaryDialog
          open={!!payState}
          onOpenChange={(open) => !open && setPayState(null)}
          clinicId={clinicId}
          staffMemberId={payState.staff.id}
          staffName={payState.staff.full_name}
          periodStart={periodStart}
          periodEnd={periodEnd}
          suggestedAmount={
            (rows?.find((r) => r.member.id === payState.staff.id)?.net) || 0
          }
          existingPayrollId={payState.payroll?.id || null}
        />
      )}

      {editState && (
        <PayrollEditDialog
          open={!!editState}
          onOpenChange={(open) => !open && setEditState(null)}
          clinicId={clinicId}
          staffMemberId={editState.staff.id}
          staffName={editState.staff.full_name}
          periodStart={periodStart}
          periodEnd={periodEnd}
          existing={editState.payroll}
        />
      )}

      {viewState && (
        <PayrollEditDialog
          open={!!viewState}
          onOpenChange={(open) => !open && setViewState(null)}
          clinicId={clinicId}
          staffMemberId={viewState.staff.id}
          staffName={viewState.staff.full_name}
          periodStart={periodStart}
          periodEnd={periodEnd}
          existing={viewState.payroll}
        />
      )}
    </div>
  );
}
