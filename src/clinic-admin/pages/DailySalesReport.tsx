import { FinanceKpiGrid, inr, pct } from "@/clinic-admin/components/reports/FinanceKpiGrid";
import { ExportButtons } from '@/components/common/ExportButtons';
import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Download, CalendarDays } from 'lucide-react';
import { format, subDays } from 'date-fns';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';

type DayRow = {
  date: string;
  customers: number;
  services: number;
  products: number;
  memberships: number;
  packages: number;
  vouchers: number;
  redemption: number;
  invoiceAmount: number;
  taxes: number;
  cash: number;
  card: number;
  online: number;
};

const bucketForItem = (t: string) => {
  const k = (t || '').toLowerCase();
  if (k.includes('product') || k.includes('inventory') || k.includes('pharma')) return 'products';
  if (k.includes('membership')) return 'memberships';
  if (k.includes('package')) return 'packages';
  if (k.includes('voucher') || k.includes('giftcard')) return 'vouchers';
  return 'services';
};

const bucketForPayment = (m: string) => {
  const k = (m || '').toLowerCase();
  if (k.includes('cash')) return 'cash';
  if (k.includes('card') || k.includes('pos')) return 'card';
  return 'online';
};

export default function DailySalesReport() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const [loading, setLoading] = useState(true);
  const [dateFrom, setDateFrom] = useState(format(subDays(new Date(), 30), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [rows, setRows] = useState<DayRow[]>([]);

  useEffect(() => {
    if (!clinicId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        // Aggregated server-side (get_daily_sales_breakdown).
        const { data, error } = await (supabase.rpc as any)('get_daily_sales_breakdown', {
          p_clinic_id: clinicId,
          p_branch_id: selectedBranchId || null,
          p_from: dateFrom,
          p_to: dateTo,
        });
        if (error) throw error;
        const list: DayRow[] = ((data || []) as any[]).map(r => ({
          date: r.day, customers: Number(r.customers), services: Number(r.services),
          products: Number(r.products), memberships: Number(r.memberships), packages: Number(r.packages),
          vouchers: Number(r.vouchers), redemption: Number(r.redemption), invoiceAmount: Number(r.invoice_amount),
          taxes: Number(r.taxes), cash: Number(r.cash), card: Number(r.card), online: Number(r.online),
        }));
        if (!cancelled) setRows(list);
      } catch (e: any) {
        console.error(e);
        toast.error('Failed to load daily sales');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [clinicId, selectedBranchId, dateFrom, dateTo]);

  const totals = useMemo(() => rows.reduce((a, r) => ({
    customers: a.customers + r.customers,
    services: a.services + r.services,
    products: a.products + r.products,
    memberships: a.memberships + r.memberships,
    packages: a.packages + r.packages,
    vouchers: a.vouchers + r.vouchers,
    redemption: a.redemption + r.redemption,
    invoiceAmount: a.invoiceAmount + r.invoiceAmount,
    taxes: a.taxes + r.taxes,
    cash: a.cash + r.cash,
    card: a.card + r.card,
    online: a.online + r.online,
  }), { customers: 0, services: 0, products: 0, memberships: 0, packages: 0, vouchers: 0, redemption: 0, invoiceAmount: 0, taxes: 0, cash: 0, card: 0, online: 0 }), [rows]);

  const exportExcel = () => {
    const sheet = rows.map(r => ({
      Date: r.date, Customers: r.customers,
      Services: r.services, Products: r.products, Memberships: r.memberships,
      Packages: r.packages, Vouchers: r.vouchers, Redemption: r.redemption,
      'Invoice Amount': r.invoiceAmount, Taxes: r.taxes,
      Cash: r.cash, Card: r.card, Online: r.online,
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheet), 'Daily Sales');
    XLSX.writeFile(wb, `daily-sales_${dateFrom}_${dateTo}.xlsx`);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <CardTitle className="flex items-center gap-2"><CalendarDays className="h-5 w-5" /> Daily Sales Report</CardTitle>
          <ExportButtons name="Daily Sales" rows={() => rows as any[]} />
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex gap-3 items-end flex-wrap mb-4">
          <div><Label className="text-xs">From</Label><Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="h-9 w-40" /></div>
          <div><Label className="text-xs">To</Label><Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="h-9 w-40" /></div>
        </div>
        <div className="mb-4"><FinanceKpiGrid cols={5} items={[
          { label: 'Invoice amount', value: inr((totals as any).invoiceAmount) },
          { label: 'Taxes', value: inr((totals as any).taxes) },
          { label: 'Cash', value: inr((totals as any).cash) },
          { label: 'Card', value: inr((totals as any).card) },
          { label: 'Online / UPI', value: inr((totals as any).online) },
        ]} /></div>
        <div className="border rounded-md overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Customers</TableHead>
                <TableHead className="text-right">Services</TableHead>
                <TableHead className="text-right">Products</TableHead>
                <TableHead className="text-right">Memberships</TableHead>
                <TableHead className="text-right">Packages</TableHead>
                <TableHead className="text-right">Vouchers</TableHead>
                <TableHead className="text-right">Redemption</TableHead>
                <TableHead className="text-right">Invoice Amt</TableHead>
                <TableHead className="text-right">Taxes</TableHead>
                <TableHead className="text-right">Cash</TableHead>
                <TableHead className="text-right">Card</TableHead>
                <TableHead className="text-right">Online</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={13} className="text-center py-8 text-muted-foreground">Loading…</TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={13} className="text-center py-8 text-muted-foreground">No sales in this range.</TableCell></TableRow>
              ) : (<>
                {rows.map(r => (
                  <TableRow key={r.date}>
                    <TableCell>{r.date}</TableCell>
                    <TableCell className="text-right">{r.customers}</TableCell>
                    <TableCell className="text-right">₹{Math.round(r.services).toLocaleString('en-IN')}</TableCell>
                    <TableCell className="text-right">₹{Math.round(r.products).toLocaleString('en-IN')}</TableCell>
                    <TableCell className="text-right">₹{Math.round(r.memberships).toLocaleString('en-IN')}</TableCell>
                    <TableCell className="text-right">₹{Math.round(r.packages).toLocaleString('en-IN')}</TableCell>
                    <TableCell className="text-right">₹{Math.round(r.vouchers).toLocaleString('en-IN')}</TableCell>
                    <TableCell className="text-right">₹{Math.round(r.redemption).toLocaleString('en-IN')}</TableCell>
                    <TableCell className="text-right font-semibold">₹{Math.round(r.invoiceAmount).toLocaleString('en-IN')}</TableCell>
                    <TableCell className="text-right">₹{Math.round(r.taxes).toLocaleString('en-IN')}</TableCell>
                    <TableCell className="text-right">₹{Math.round(r.cash).toLocaleString('en-IN')}</TableCell>
                    <TableCell className="text-right">₹{Math.round(r.card).toLocaleString('en-IN')}</TableCell>
                    <TableCell className="text-right">₹{Math.round(r.online).toLocaleString('en-IN')}</TableCell>
                  </TableRow>
                ))}
                <TableRow className="font-semibold bg-muted/40">
                  <TableCell>Total</TableCell>
                  <TableCell className="text-right">{totals.customers}</TableCell>
                  <TableCell className="text-right">₹{Math.round(totals.services).toLocaleString('en-IN')}</TableCell>
                  <TableCell className="text-right">₹{Math.round(totals.products).toLocaleString('en-IN')}</TableCell>
                  <TableCell className="text-right">₹{Math.round(totals.memberships).toLocaleString('en-IN')}</TableCell>
                  <TableCell className="text-right">₹{Math.round(totals.packages).toLocaleString('en-IN')}</TableCell>
                  <TableCell className="text-right">₹{Math.round(totals.vouchers).toLocaleString('en-IN')}</TableCell>
                  <TableCell className="text-right">₹{Math.round(totals.redemption).toLocaleString('en-IN')}</TableCell>
                  <TableCell className="text-right">₹{Math.round(totals.invoiceAmount).toLocaleString('en-IN')}</TableCell>
                  <TableCell className="text-right">₹{Math.round(totals.taxes).toLocaleString('en-IN')}</TableCell>
                  <TableCell className="text-right">₹{Math.round(totals.cash).toLocaleString('en-IN')}</TableCell>
                  <TableCell className="text-right">₹{Math.round(totals.card).toLocaleString('en-IN')}</TableCell>
                  <TableCell className="text-right">₹{Math.round(totals.online).toLocaleString('en-IN')}</TableCell>
                </TableRow>
              </>)}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
