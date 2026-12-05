import { fetchAllRows, fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';
import { FinanceKpiGrid, inr, pct } from "@/clinic-admin/components/reports/FinanceKpiGrid";
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Download, TrendingUp, TrendingDown, DollarSign } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { useFinancialPermissions } from '@/hooks/useFinancialPermissions';
import { ShieldAlert } from 'lucide-react';

interface BranchPL {
  branchId: string;
  branchName: string;
  revenue: number;
  expenses: number;
  cogs: number;
  loggedCost: number;
  serviceCost: number;
  grossProfit: number;
  netProfit: number;
  margin: number;
}

export default function BranchPLReport() {
  const { clinic } = useClinic();
  const { selectedBranchId } = useBranchFilter();
  const [loading, setLoading] = useState(true);
  const [branchPL, setBranchPL] = useState<BranchPL[]>([]);
  const [dateRange, setDateRange] = useState({
    from: format(startOfMonth(new Date()), 'yyyy-MM-dd'),
    to: format(endOfMonth(new Date()), 'yyyy-MM-dd'),
  });

  useEffect(() => {
    if (clinic?.id) fetchData();
  }, [clinic?.id, dateRange, selectedBranchId]);

  const fetchData = async () => {
    if (!clinic?.id) return;
    setLoading(true);
    try {
      // Fetch branches
      const { data: branches } = await supabase
        .from('clinic_branches')
        .select('id, branch_name')
        .eq('clinic_id', clinic.id)
        .eq('is_active', true);

      if (!branches?.length) { setBranchPL([]); return; }

      const targetBranches = selectedBranchId
        ? branches.filter(b => b.id === selectedBranchId)
        : branches;

      // Fetch invoices
      const { data: invoices } = await supabase
        .from('invoices')
        .select('branch_id, total_amount')
        .eq('clinic_id', clinic.id)
        .gte('invoice_date', dateRange.from)
        .lte('invoice_date', dateRange.to);

      // Fetch expenses
      const { data: expenses } = await supabase
        .from('expenses')
        .select('branch_id, amount')
        .eq('clinic_id', clinic.id)
        .gte('expense_date', dateRange.from)
        .lte('expense_date', dateRange.to);

      // Fetch consumable costs (COGS proxy)
      const { data: consumables } = await supabase
        .from('appointment_consumables')
        .select('total_cost, appointment_id, appointments!inner(clinic_id, branch_id, appointment_date)')
        .gte('created_at', dateRange.from + 'T00:00:00')
        .lte('created_at', dateRange.to + 'T23:59:59');

      // Entered per-branch service costs (Branch Service Costs screen) × services billed
      const { data: costRows } = await (supabase.from('branch_procedure_costs' as any)
        .select('branch_id, procedure_id, consumables_cost').eq('clinic_id', clinic.id) as any);
      const costMap: Record<string, number> = {};
      (costRows || []).forEach((c: any) => { costMap[`${c.branch_id}:${c.procedure_id}`] = Number(c.consumables_cost || 0); });
      const { data: billedItems } = await fetchAllRows(supabase
        .from('invoice_items')
        .select('ref_id, quantity, invoices!inner(clinic_id, branch_id, invoice_date, status)')
        .eq('invoices.clinic_id', clinic.id)
        .gte('invoices.invoice_date', dateRange.from)
        .lte('invoices.invoice_date', dateRange.to)
        .not('ref_id', 'is', null)
        );

      const results: BranchPL[] = targetBranches.map(branch => {
        const rev = invoices?.filter(i => i.branch_id === branch.id).reduce((s, i) => s + (i.total_amount || 0), 0) || 0;
        const exp = expenses?.filter(e => e.branch_id === branch.id).reduce((s, e) => s + (e.amount || 0), 0) || 0;
        const cogs = consumables?.filter((c: any) => c.appointments?.branch_id === branch.id && c.appointments?.clinic_id === clinic.id)
          .reduce((s: number, c: any) => s + (c.total_cost || 0), 0) || 0;
        const serviceCost = (billedItems || []).reduce((sum: number, it: any) => {
          const inv = it.invoices;
          if (!inv || inv.branch_id !== branch.id || ['cancelled', 'void', 'voided', 'refunded'].includes(String(inv.status))) return sum;
          const unit = costMap[`${branch.id}:${it.ref_id}`];
          return unit ? sum + unit * Number(it.quantity || 1) : sum;
        }, 0);
        const loggedCost = cogs;
        const grossProfit = rev - (loggedCost + serviceCost);
        const netProfit = grossProfit - exp;
        return {
          branchId: branch.id,
          branchName: branch.branch_name,
          revenue: rev,
          expenses: exp,
          cogs: loggedCost + serviceCost,
          loggedCost,
          serviceCost,
          grossProfit,
          netProfit,
          margin: rev > 0 ? (netProfit / rev) * 100 : 0,
        };
      });

      setBranchPL(results);
    } catch (e) {
      console.error('Branch P&L error:', e);
    } finally {
      setLoading(false);
    }
  };

  const totals = branchPL.reduce(
    (acc, b) => ({
      revenue: acc.revenue + b.revenue,
      expenses: acc.expenses + b.expenses,
      cogs: acc.cogs + b.cogs,
      serviceCost: acc.serviceCost + b.serviceCost,
      grossProfit: acc.grossProfit + b.grossProfit,
      netProfit: acc.netProfit + b.netProfit,
    }),
    { revenue: 0, expenses: 0, cogs: 0, serviceCost: 0, grossProfit: 0, netProfit: 0 }
  );

  const exportCSV = () => {
    const headers = 'Branch,Revenue,COGS,Gross Profit,Expenses,Net Profit,Margin %';
    const rows = branchPL.map(b => `${b.branchName},${b.revenue},${b.cogs},${b.grossProfit},${b.expenses},${b.netProfit},${b.margin.toFixed(1)}`);
    const csv = [headers, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `branch_pl_${dateRange.from}_${dateRange.to}.csv`;
    a.click();
  };

  const { canViewProfitMargins, loading: permLoading } = useFinancialPermissions(clinic?.id);

  if (loading || permLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>;
  }

  if (!canViewProfitMargins) {
    return (
      <div className="max-w-md mx-auto mt-12 p-4">
        <Card className="border shadow-sm">
          <CardHeader className="text-center">
            <div className="mx-auto w-12 h-12 rounded-full bg-rose-500/10 flex items-center justify-center mb-3 text-rose-600">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <CardTitle className="text-lg">Owner Access Restricted</CardTitle>
            <p className="text-xs text-muted-foreground mt-1">
              Branch Profit & Loss (P&L), Cost of Goods Sold (COGS), and net profit margins are restricted to Clinic Owners and Super Administrators.
            </p>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Branch P&L Report</h1>
          <p className="text-muted-foreground">Profit & Loss analysis by branch</p>
        </div>
        <div className="flex gap-2">
        <Button asChild variant="outline"><Link to="/clinic-admin/branch-costing">Enter branch costs</Link></Button>
        <Button variant="outline" onClick={exportCSV}><Download className="h-4 w-4 mr-2" />Export CSV</Button>
        </div>
      </div>
      {totals.revenue > 0 && totals.serviceCost === 0 && (
        <p className="text-body-sm text-muted-foreground">No branch service costs entered yet, so cost of goods only includes supplies logged on visits. <Link className="text-primary underline" to="/clinic-admin/branch-costing">Enter costs</Link></p>
      )}

      <Card>
        <CardContent className="pt-4">
          <div className="flex items-end gap-4">
            <div><Label className="text-xs">From</Label><Input type="date" value={dateRange.from} onChange={e => setDateRange({ ...dateRange, from: e.target.value })} className="w-40" /></div>
            <div><Label className="text-xs">To</Label><Input type="date" value={dateRange.to} onChange={e => setDateRange({ ...dateRange, to: e.target.value })} className="w-40" /></div>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <FinanceKpiGrid title="Profit & loss" cols={5} items={[
        { label: 'Revenue', value: inr(totals.revenue) },
        { label: 'Cost of goods', value: inr(totals.cogs), tone: 'warning' },
        { label: 'Gross profit', value: inr(totals.revenue - totals.cogs), tone: 'positive' },
        { label: 'Expenses', value: inr(totals.expenses), tone: 'negative' },
        { label: 'Net profit', value: inr(totals.netProfit), hint: totals.revenue ? `${pct((totals.netProfit / totals.revenue) * 100)} margin` : undefined, tone: totals.netProfit >= 0 ? 'positive' : 'negative' },
      ]} />

      {/* Chart */}
      {branchPL.length > 1 && (
        <Card>
          <CardHeader><CardTitle>Branch Comparison</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={branchPL}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="branchName" stroke="hsl(var(--muted-foreground))" className="text-xs" />
                <YAxis stroke="hsl(var(--muted-foreground))" className="text-xs" />
                <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }} />
                <Legend />
                <Bar dataKey="revenue" fill="#10b981" name="Revenue" />
                <Bar dataKey="cogs" fill="#f59e0b" name="COGS" />
                <Bar dataKey="expenses" fill="#ef4444" name="Expenses" />
                <Bar dataKey="netProfit" fill="#3b82f6" name="Net Profit" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Table */}
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Branch</TableHead>
              <TableHead className="text-right">Revenue</TableHead>
              <TableHead className="text-right">COGS</TableHead>
              <TableHead className="text-right">Gross Profit</TableHead>
              <TableHead className="text-right">Expenses</TableHead>
              <TableHead className="text-right">Net Profit</TableHead>
              <TableHead className="text-right">Margin</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {branchPL.map(b => (
              <TableRow key={b.branchId}>
                <TableCell className="font-medium">{b.branchName}</TableCell>
                <TableCell className="text-right">₹{b.revenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
                <TableCell className="text-right" title={`Logged supplies ₹${Math.round(b.loggedCost)} + entered service costs ₹${Math.round(b.serviceCost)}`}>₹{b.cogs.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
                <TableCell className="text-right">₹{b.grossProfit.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
                <TableCell className="text-right">₹{b.expenses.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
                <TableCell className={`text-right font-semibold ${b.netProfit >= 0 ? 'text-scoring-excellent' : 'text-scoring-critical'}`}>₹{b.netProfit.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
                <TableCell className="text-right">
                  <Badge variant={b.margin >= 20 ? 'default' : b.margin >= 0 ? 'secondary' : 'destructive'}>{b.margin.toFixed(1)}%</Badge>
                </TableCell>
              </TableRow>
            ))}
            <TableRow className="font-bold bg-muted/30">
              <TableCell>Total</TableCell>
              <TableCell className="text-right">₹{totals.revenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
              <TableCell className="text-right">₹{totals.cogs.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
              <TableCell className="text-right">₹{totals.grossProfit.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
              <TableCell className="text-right">₹{totals.expenses.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
              <TableCell className={`text-right ${totals.netProfit >= 0 ? 'text-scoring-excellent' : 'text-scoring-critical'}`}>₹{totals.netProfit.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
              <TableCell className="text-right">{totals.revenue > 0 ? ((totals.netProfit / totals.revenue) * 100).toFixed(1) : '0.0'}%</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
