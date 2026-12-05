import { fetchAllRows, fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';
import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Download, Stethoscope } from 'lucide-react';
import { format, subDays } from 'date-fns';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';

type Row = {
  key: string;
  name: string;
  count: number;
  gross: number;
  discount: number;
  net: number;
  tax: number;
  total: number;
};

export default function ServiceSalesReport() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const [loading, setLoading] = useState(true);
  const [dateFrom, setDateFrom] = useState(format(subDays(new Date(), 30), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    if (!clinicId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        // Read the clinic's bills first, then their lines in small batches.
        // Filtering lines through the joined bill timed out on busy clinics.
        let iq = supabase
          .from('invoices')
          .select('id')
          .eq('clinic_id', clinicId)
          .gte('invoice_date', dateFrom)
          .lte('invoice_date', dateTo)
          .neq('status', 'cancelled')
          .order('id');
        if (selectedBranchId) iq = iq.eq('branch_id', selectedBranchId);
        const { data: invs, error: invErr } = await fetchAllRows(iq);
        if (invErr) throw invErr;
        const invoiceIds = (invs || []).map((r: any) => r.id);
        const { data, error } = invoiceIds.length
          ? await fetchAllRowsIn((ids) => supabase
              .from('invoice_items')
              .select('id, item_id, item_name, item_type, quantity, unit_price, discount_amount, tax_amount, total_amount')
              .in('invoice_id', ids)
              .is('inventory_item_id', null)
              .order('id'), invoiceIds)
          : { data: [], error: null };
        if (error) throw error;

        const byKey: Record<string, Row> = {};
        (data || []).forEach((it: any) => {
          const t = (it.item_type || '').toLowerCase();
          if (t.includes('product') || t.includes('inventory') || t.includes('membership') || t.includes('package') || t.includes('voucher')) return;
          const key = it.item_id || it.item_name;
          const r = byKey[key] ||= { key, name: it.item_name || 'Unnamed', count: 0, gross: 0, discount: 0, net: 0, tax: 0, total: 0 };
          const qty = Number(it.quantity || 0);
          const unit = Number(it.unit_price || 0);
          const disc = Number(it.discount_amount || 0);
          const tax = Number(it.tax_amount || 0);
          const total = Number(it.total_amount || 0);
          r.count += qty;
          r.gross += qty * unit;
          r.discount += disc;
          r.tax += tax;
          r.total += total;
          r.net += (total - tax);
        });

        const list = Object.values(byKey).sort((a, b) => b.total - a.total);
        if (!cancelled) setRows(list);
      } catch (e: any) {
        console.error(e);
        toast.error('Failed to load service sales');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [clinicId, selectedBranchId, dateFrom, dateTo]);

  const totals = useMemo(() => rows.reduce((a, r) => ({
    count: a.count + r.count, gross: a.gross + r.gross, discount: a.discount + r.discount,
    net: a.net + r.net, tax: a.tax + r.tax, total: a.total + r.total,
  }), { count: 0, gross: 0, discount: 0, net: 0, tax: 0, total: 0 }), [rows]);

  const exportExcel = () => {
    const sheet = rows.map(r => ({ Service: r.name, Count: r.count, Gross: r.gross, Discount: r.discount, Net: r.net, Tax: r.tax, Total: r.total }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheet), 'Service Sales');
    XLSX.writeFile(wb, `service-sales_${dateFrom}_${dateTo}.xlsx`);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <CardTitle className="flex items-center gap-2"><Stethoscope className="h-5 w-5" /> Service Sales Report</CardTitle>
          <Button size="sm" variant="outline" onClick={exportExcel} disabled={!rows.length}>
            <Download className="h-4 w-4 mr-1" /> Export Excel
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex gap-3 items-end flex-wrap mb-4">
          <div><Label className="text-xs">From</Label><Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="h-9 w-40" /></div>
          <div><Label className="text-xs">To</Label><Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="h-9 w-40" /></div>
        </div>
        <div className="border rounded-md">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Service</TableHead>
                <TableHead className="text-right">Count</TableHead>
                <TableHead className="text-right">Gross</TableHead>
                <TableHead className="text-right">Discount</TableHead>
                <TableHead className="text-right">Net</TableHead>
                <TableHead className="text-right">Tax</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Loading…</TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No service sales in this range.</TableCell></TableRow>
              ) : (<>
                {rows.map(r => (
                  <TableRow key={r.key}>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell className="text-right">{r.count}</TableCell>
                    <TableCell className="text-right">₹{r.gross.toFixed(2)}</TableCell>
                    <TableCell className="text-right text-amber-600">₹{r.discount.toFixed(2)}</TableCell>
                    <TableCell className="text-right">₹{r.net.toFixed(2)}</TableCell>
                    <TableCell className="text-right">₹{r.tax.toFixed(2)}</TableCell>
                    <TableCell className="text-right font-semibold">₹{r.total.toFixed(2)}</TableCell>
                  </TableRow>
                ))}
                <TableRow className="font-semibold bg-muted/40">
                  <TableCell>Total</TableCell>
                  <TableCell className="text-right">{totals.count}</TableCell>
                  <TableCell className="text-right">₹{totals.gross.toFixed(2)}</TableCell>
                  <TableCell className="text-right">₹{totals.discount.toFixed(2)}</TableCell>
                  <TableCell className="text-right">₹{totals.net.toFixed(2)}</TableCell>
                  <TableCell className="text-right">₹{totals.tax.toFixed(2)}</TableCell>
                  <TableCell className="text-right">₹{totals.total.toFixed(2)}</TableCell>
                </TableRow>
              </>)}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
