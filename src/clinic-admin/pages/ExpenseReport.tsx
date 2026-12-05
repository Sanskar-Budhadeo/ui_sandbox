import { fetchAllRows, fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';
import { FinanceKpiGrid, inr, pct } from "@/clinic-admin/components/reports/FinanceKpiGrid";
import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Download, Receipt, DollarSign } from 'lucide-react';
import { format, subDays } from 'date-fns';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';

type Row = {
  id: string;
  date: string;
  category: string;
  vendor: string;
  description: string;
  mode: string;
  amount: number;
  status: string;
};

export default function ExpenseReport() {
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
        let q = supabase
          .from('expenses')
          .select('id, expense_date, amount, description, payment_method, status, category_id, vendor_id, branch_id, given_to, payment_reference')
          .eq('clinic_id', clinicId)
          .gte('expense_date', dateFrom)
          .lte('expense_date', dateTo)
          .order('expense_date', { ascending: false })
          ;
        if (selectedBranchId) q = q.eq('branch_id', selectedBranchId);
        const { data, error } = await fetchAllRows(q);
        if (error) throw error;

        const catIds = [...new Set((data || []).map((e: any) => e.category_id).filter(Boolean))];
        const venIds = [...new Set((data || []).map((e: any) => e.vendor_id).filter(Boolean))];
        const [cats, vens] = await Promise.all([
          catIds.length ? supabase.from('expense_categories').select('id, category_name').in('id', catIds) : Promise.resolve({ data: [] as any[] }),
          venIds.length ? supabase.from('vendors').select('id, vendor_name').in('id', venIds) : Promise.resolve({ data: [] as any[] }),
        ]);
        const catMap: Record<string, string> = {};
        (cats.data || []).forEach((c: any) => { catMap[c.id] = c.category_name; });
        const venMap: Record<string, string> = {};
        (vens.data || []).forEach((v: any) => { venMap[v.id] = v.vendor_name; });

        const list: Row[] = (data || []).map((e: any) => ({
          id: e.id,
          date: e.expense_date,
          category: catMap[e.category_id] || '—',
          vendor: venMap[e.vendor_id] || e.given_to || '—',
          description: e.description || '',
          mode: e.payment_method || '—',
          amount: Number(e.amount || 0),
          status: e.status || 'pending',
        }));
        if (!cancelled) setRows(list);
      } catch (e: any) {
        console.error(e);
        toast.error('Failed to load expenses');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [clinicId, selectedBranchId, dateFrom, dateTo]);

  const totals = useMemo(() => {
    const byCat: Record<string, number> = {};
    const byMode: Record<string, number> = {};
    let total = 0;
    rows.forEach(r => {
      byCat[r.category] = (byCat[r.category] || 0) + r.amount;
      byMode[r.mode] = (byMode[r.mode] || 0) + r.amount;
      total += r.amount;
    });
    return { total, byCat, byMode, count: rows.length };
  }, [rows]);

  const exportExcel = () => {
    const sheet = rows.map(r => ({ Date: r.date, Category: r.category, Vendor: r.vendor, Description: r.description, Mode: r.mode, Amount: r.amount, Status: r.status }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheet), 'Expenses');
    XLSX.writeFile(wb, `expenses_${dateFrom}_${dateTo}.xlsx`);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <CardTitle className="flex items-center gap-2"><Receipt className="h-5 w-5" /> Expense Report</CardTitle>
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

        <div className="mb-4"><FinanceKpiGrid cols={4} items={[
          { label: 'Total spent', value: inr(totals.total), tone: 'negative' },
          { label: 'Entries', value: totals.count, hint: totals.count ? `Avg ${inr(totals.total / totals.count)}` : undefined },
          { label: 'Top category', value: Object.entries(totals.byCat).sort((a: any, b: any) => b[1] - a[1])[0]?.[0] || '—', hint: (() => { const t: any = Object.entries(totals.byCat).sort((a: any, b: any) => b[1] - a[1])[0]; return t ? inr(t[1]) : undefined; })() },
          { label: 'Top payment mode', value: Object.entries(totals.byMode).sort((a: any, b: any) => b[1] - a[1])[0]?.[0] || '—' },
        ]} /></div>

        <div className="border rounded-md">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Vendor</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Mode</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Loading…</TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No expenses in this range.</TableCell></TableRow>
              ) : rows.map(r => (
                <TableRow key={r.id}>
                  <TableCell>{r.date}</TableCell>
                  <TableCell>{r.category}</TableCell>
                  <TableCell>{r.vendor}</TableCell>
                  <TableCell className="max-w-[300px] truncate">{r.description}</TableCell>
                  <TableCell>{r.mode}</TableCell>
                  <TableCell><span className="text-xs uppercase">{r.status}</span></TableCell>
                  <TableCell className="text-right font-semibold">₹{r.amount.toFixed(2)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
