import { FinanceKpiGrid, inr, pct } from "@/clinic-admin/components/reports/FinanceKpiGrid";
import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { Download } from 'lucide-react';
import { Activity } from 'lucide-react';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { MetricCard } from '@/shared/components/metrics';
import { useDrillDown } from '../components/reports/DrillDownProvider';
import * as XLSX from 'xlsx';

export default function SalesSummaryReport() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const drill = useDrillDown();
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState({
    from: format(startOfMonth(new Date()), 'yyyy-MM-dd'),
    to: format(endOfMonth(new Date()), 'yyyy-MM-dd'),
  });
  const [k, setK] = useState({ gross: 0, discount: 0, tax: 0, net: 0, paid: 0, balance: 0, count: 0 });
  const [rows, setRows] = useState<any[]>([]);

  useEffect(() => {
    if (clinicId) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clinicId, selectedBranchId, range]);

  const load = async () => {
    setLoading(true);
    let q = supabase
      .from('invoices')
      .select('id,invoice_number,invoice_date,subtotal,discount_amount,tax_amount,total_amount,paid_amount,balance_amount,status,branch_id')
      .eq('clinic_id', clinicId!)
      .gte('invoice_date', range.from)
      .lte('invoice_date', range.to)
      .neq('status', 'cancelled')
      .order('invoice_date', { ascending: false });
    if (selectedBranchId) q = q.eq('branch_id', selectedBranchId);
    const { data } = await q;
    const list = data || [];
    setRows(list);
    setK({
      gross: list.reduce((s, r: any) => s + Number(r.subtotal || 0), 0),
      discount: list.reduce((s, r: any) => s + Number(r.discount_amount || 0), 0),
      tax: list.reduce((s, r: any) => s + Number(r.tax_amount || 0), 0),
      net: list.reduce((s, r: any) => s + Number(r.total_amount || 0), 0),
      paid: list.reduce((s, r: any) => s + Number(r.paid_amount || 0), 0),
      balance: list.reduce((s, r: any) => s + Number(r.balance_amount || 0), 0),
      count: list.length,
    });
    setLoading(false);
  };

  const exportXlsx = () => {
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sales');
    XLSX.writeFile(wb, `sales-summary-${range.from}_${range.to}.xlsx`);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-end justify-between">
          <div className="flex gap-3">
            <div><Label>From</Label><Input type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></div>
            <div><Label>To</Label><Input type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></div>
          </div>
          <Button onClick={exportXlsx} variant="outline" size="sm"><Download className="w-4 h-4 mr-2" />Export</Button>
        </CardHeader>
      </Card>
      <FinanceKpiGrid title="Billing" cols={4} items={[
        { label: 'Invoices', value: k.count },
        { label: 'Gross sales', value: inr(k.gross), hint: 'Before discount & tax' },
        { label: 'Discount', value: inr(k.discount), hint: k.gross ? `${pct((k.discount / k.gross) * 100)} of gross` : undefined, tone: 'warning' },
        { label: 'Tax', value: inr(k.tax) },
      ]} />
      <FinanceKpiGrid title="Collection" cols={3} items={[
        { label: 'Net sales', value: inr(k.net), hint: 'Invoice totals' },
        { label: 'Collected', value: inr(k.paid), hint: k.net ? `${pct((k.paid / k.net) * 100)} of net` : undefined, tone: 'positive' },
        { label: 'Outstanding', value: inr(k.balance), tone: k.balance > 0 ? 'negative' : 'default' },
      ]} />
      <Card>
        <CardHeader><CardTitle>Invoice Register</CardTitle></CardHeader>
        <CardContent>
          {loading ? <div className="text-sm text-muted-foreground">Loading…</div> : (
            <div className="overflow-auto max-h-[480px]">
              <table className="w-full text-sm">
                <thead className="bg-muted sticky top-0 z-10"><tr>
                  <th className="text-left p-2">#</th><th className="text-left p-2">Date</th>
                  <th className="text-right p-2">Gross</th><th className="text-right p-2">Disc</th>
                  <th className="text-right p-2">Tax</th><th className="text-right p-2">Net</th>
                  <th className="text-right p-2">Paid</th><th className="text-right p-2">Bal</th>
                </tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr
                      key={r.id}
                      className="border-t cursor-pointer hover:bg-muted/50"
                      onClick={() => drill.open({
                        kind: 'payments',
                        title: `Payments for ${r.invoice_number}`,
                        subtitle: `Invoice total ₹${Number(r.total_amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`,
                        filters: { clinicId: clinicId!, extra: { invoice_id: r.id } },
                      })}
                    >
                      <td className="p-2 font-mono">{r.invoice_number}</td>
                      <td className="p-2">{r.invoice_date}</td>
                      <td className="p-2 text-right">{Number(r.subtotal || 0).toLocaleString()}</td>
                      <td className="p-2 text-right">{Number(r.discount_amount || 0).toLocaleString()}</td>
                      <td className="p-2 text-right">{Number(r.tax_amount || 0).toLocaleString()}</td>
                      <td className="p-2 text-right">{Number(r.total_amount || 0).toLocaleString()}</td>
                      <td className="p-2 text-right">{Number(r.paid_amount || 0).toLocaleString()}</td>
                      <td className="p-2 text-right">{Number(r.balance_amount || 0).toLocaleString()}</td>
                    </tr>
                  ))}
                  {rows.length === 0 && <tr><td colSpan={8} className="p-4 text-center text-muted-foreground">No invoices in range</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
