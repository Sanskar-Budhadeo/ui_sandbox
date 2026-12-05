import { FinanceKpiGrid, inr, pct } from "@/clinic-admin/components/reports/FinanceKpiGrid";
import { useState, useEffect } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Download, Receipt } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { useDrillDown } from '../components/reports/DrillDownProvider';

interface TaxBreakdown {
  taxRate: number;
  taxableAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalTax: number;
  invoiceCount: number;
}

export default function TaxSummaryReport() {
  const { clinic } = useClinic();
  const { selectedBranchId } = useBranchFilter();
  const drill = useDrillDown();
  const [loading, setLoading] = useState(true);
  const [breakdown, setBreakdown] = useState<TaxBreakdown[]>([]);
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
      // Aggregated server-side (get_tax_summary_breakdown) — no raw rows in browser.
      const { data, error } = await (supabase.rpc as any)('get_tax_summary_breakdown', {
        p_clinic_id: clinic.id,
        p_branch_id: selectedBranchId || null,
        p_from: dateRange.from,
        p_to: dateRange.to,
      });
      if (error) throw error;
      setBreakdown(((data || []) as any[]).map(r => ({
        taxRate: Number(r.tax_rate), taxableAmount: Number(r.taxable_amount),
        cgst: Number(r.cgst), sgst: Number(r.sgst), igst: Number(r.igst),
        totalTax: Number(r.total_tax), invoiceCount: Number(r.invoice_count),
      })));
    } catch (e) {
      console.error('Tax summary error:', e);
    } finally {
      setLoading(false);
    }
  };

  const totals = breakdown.reduce(
    (acc, b) => ({ taxable: acc.taxable + b.taxableAmount, cgst: acc.cgst + b.cgst, sgst: acc.sgst + b.sgst, igst: acc.igst + b.igst, total: acc.total + b.totalTax, count: acc.count + b.invoiceCount }),
    { taxable: 0, cgst: 0, sgst: 0, igst: 0, total: 0, count: 0 }
  );

  const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6'];
  const pieData = breakdown.filter(b => b.totalTax > 0).map(b => ({ name: `${b.taxRate}% GST`, value: b.totalTax }));

  const exportCSV = () => {
    const headers = 'Tax Rate %,Taxable Amount,CGST,SGST,Total Tax,Invoice Count';
    const rows = breakdown.map(b => `${b.taxRate},${b.taxableAmount.toFixed(2)},${b.cgst.toFixed(2)},${b.sgst.toFixed(2)},${b.totalTax.toFixed(2)},${b.invoiceCount}`);
    const csv = [headers, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `tax_summary_${dateRange.from}_${dateRange.to}.csv`;
    a.click();
  };

  if (loading) {
    return <div className="flex items-center justify-center min-h-[400px]"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Tax Summary Report</h1>
          <p className="text-muted-foreground">GST breakdown by tax slab</p>
        </div>
        <Button variant="outline" onClick={exportCSV}><Download className="h-4 w-4 mr-2" />Export CSV</Button>
      </div>

      <Card>
        <CardContent className="pt-4">
          <div className="flex items-end gap-4">
            <div><Label className="text-xs">From</Label><Input type="date" value={dateRange.from} onChange={e => setDateRange({ ...dateRange, from: e.target.value })} className="w-40" /></div>
            <div><Label className="text-xs">To</Label><Input type="date" value={dateRange.to} onChange={e => setDateRange({ ...dateRange, to: e.target.value })} className="w-40" /></div>
          </div>
          <p className="text-xs text-muted-foreground mt-2">Counts paid and partially-paid invoices only. Draft, pending, unpaid and cancelled invoices are excluded.</p>
        </CardContent>
      </Card>

      <FinanceKpiGrid title="Tax collected" cols={5} items={[
        { label: 'Taxable value', value: inr(totals.taxable), hint: `${totals.count} invoices` },
        { label: 'CGST', value: inr(totals.cgst) },
        { label: 'SGST', value: inr(totals.sgst) },
        { label: 'Total tax', value: inr(totals.total), tone: 'warning', hint: 'Payable liability' },
        { label: 'Effective rate', value: totals.taxable > 0 ? pct((totals.total / totals.taxable) * 100) : '0.0%' },
      ]} />

      <div className="grid gap-6 md:grid-cols-2">
        {pieData.length > 0 && (
          <Card>
            <CardHeader><CardTitle>Tax Distribution</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" outerRadius={80} dataKey="value" label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}>
                    {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: number) => `₹${v.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`} />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader><CardTitle>Summary</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between"><span className="text-muted-foreground">Total Invoices</span><span className="font-semibold">{totals.count}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Effective Tax Rate</span><span className="font-semibold">{totals.taxable > 0 ? ((totals.total / totals.taxable) * 100).toFixed(1) : '0.0'}%</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Tax Liability</span><span className="font-semibold text-scoring-average">₹{totals.total.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span></div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tax Rate</TableHead>
              <TableHead className="text-right">Taxable Amount</TableHead>
              <TableHead className="text-right">CGST</TableHead>
              <TableHead className="text-right">SGST</TableHead>
              <TableHead className="text-right">IGST</TableHead>
              <TableHead className="text-right">Total Tax</TableHead>
              <TableHead className="text-right">Invoices</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {breakdown.map(b => (
              <TableRow
                key={b.taxRate}
                className="cursor-pointer hover:bg-muted/50"
                onClick={() => drill.open({
                  kind: 'invoices',
                  title: `Invoices @ ${b.taxRate}% GST`,
                  subtitle: `Taxable ₹${b.taxableAmount.toLocaleString('en-IN', { maximumFractionDigits: 0 })} • Tax ₹${b.totalTax.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`,
                  filters: {
                    clinicId: clinic!.id,
                    branchId: selectedBranchId ?? null,
                    dateFrom: dateRange.from,
                    dateTo: dateRange.to,
                  },
                })}
              >
                <TableCell><Badge variant="outline">{b.taxRate}%</Badge></TableCell>
                <TableCell className="text-right">₹{b.taxableAmount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
                <TableCell className="text-right">₹{b.cgst.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
                <TableCell className="text-right">₹{b.sgst.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
                <TableCell className="text-right">₹{b.igst.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
                <TableCell className="text-right font-semibold">₹{b.totalTax.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
                <TableCell className="text-right">{b.invoiceCount}</TableCell>
              </TableRow>
            ))}
            <TableRow className="font-bold bg-muted/30">
              <TableCell>Total</TableCell>
              <TableCell className="text-right">₹{totals.taxable.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
              <TableCell className="text-right">₹{totals.cgst.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
              <TableCell className="text-right">₹{totals.sgst.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
              <TableCell className="text-right">₹{totals.igst.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
              <TableCell className="text-right">₹{totals.total.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
              <TableCell className="text-right">{totals.count}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
