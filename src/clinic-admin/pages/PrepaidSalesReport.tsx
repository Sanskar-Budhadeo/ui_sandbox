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
import { Download, Wallet } from 'lucide-react';
import { format, subDays } from 'date-fns';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';

type Row = {
  walletId: string;
  patient: string;
  sold: number;        // sum of credits (top-ups) in range
  redeemed: number;    // sum of debits (used) in range
  outstanding: number; // current wallet balance
  lastTopup: string;
};

export default function PrepaidSalesReport() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const [loading, setLoading] = useState(true);
  const [dateFrom, setDateFrom] = useState(format(subDays(new Date(), 90), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    if (!clinicId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        // Wallets for this clinic (branch filter not on wallet, scoped via patient activity if needed)
        const { data: wallets, error: wErr } = await fetchAllRows(supabase
          .from('patient_wallets')
          .select('id, patient_id, balance')
          .eq('clinic_id', clinicId)
          );
        if (wErr) throw wErr;

        const walletIds = (wallets || []).map(w => w.id);
        if (!walletIds.length) { if (!cancelled) setRows([]); return; }

        const fromTs = `${dateFrom}T00:00:00`;
        const toTs = `${dateTo}T23:59:59`;
        const { data: txs, error: tErr } = await fetchAllRowsIn((__ids: any[]) => supabase
          .from('wallet_transactions')
          .select('wallet_id, transaction_type, amount, created_at').in('wallet_id', __ids)
          .gte('created_at', fromTs)
          .lte('created_at', toTs), walletIds);
        if (tErr) throw tErr;

        const pIds = [...new Set((wallets || []).map((w: any) => w.patient_id).filter(Boolean))];
        const { data: profs } = pIds.length
          ? await supabase.from('profiles').select('id, full_name').in('id', pIds)
          : { data: [] as any[] };
        const pMap: Record<string, string> = {};
        (profs || []).forEach((p: any) => { pMap[p.id] = p.full_name || ''; });

        const agg: Record<string, { sold: number; redeemed: number; last: string }> = {};
        (txs || []).forEach((t: any) => {
          const w = agg[t.wallet_id] || (agg[t.wallet_id] = { sold: 0, redeemed: 0, last: '' });
          const amt = Number(t.amount || 0);
          if (t.transaction_type === 'credit' || t.transaction_type === 'topup' || t.transaction_type === 'refund') {
            w.sold += amt;
            if (!w.last || t.created_at > w.last) w.last = t.created_at;
          } else {
            w.redeemed += amt;
          }
        });

        const list: Row[] = (wallets || []).map((w: any) => {
          const a = agg[w.id] || { sold: 0, redeemed: 0, last: '' };
          return {
            walletId: w.id,
            patient: pMap[w.patient_id] || '—',
            sold: a.sold,
            redeemed: a.redeemed,
            outstanding: Number(w.balance || 0),
            lastTopup: a.last ? format(new Date(a.last), 'yyyy-MM-dd') : '—',
          };
        }).filter(r => r.sold > 0 || r.redeemed > 0 || r.outstanding > 0);

        if (!cancelled) setRows(list);
      } catch (e: any) {
        console.error(e);
        toast.error('Failed to load prepaid sales');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [clinicId, selectedBranchId, dateFrom, dateTo]);

  const totals = useMemo(() => rows.reduce((a, r) => ({
    sold: a.sold + r.sold, redeemed: a.redeemed + r.redeemed, outstanding: a.outstanding + r.outstanding,
  }), { sold: 0, redeemed: 0, outstanding: 0 }), [rows]);

  const exportExcel = () => {
    const sheet = rows.map(r => ({
      Patient: r.patient, Sold: r.sold, Redeemed: r.redeemed,
      Outstanding: r.outstanding, LastTopup: r.lastTopup,
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheet), 'Prepaid');
    XLSX.writeFile(wb, `prepaid-sales_${dateFrom}_${dateTo}.xlsx`);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <CardTitle className="flex items-center gap-2"><Wallet className="h-5 w-5" /> Prepaid / Wallet Sales Report</CardTitle>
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
          { label: 'Wallets', value: rows.length },
          { label: 'Sold', value: inr(totals.sold) },
          { label: 'Redeemed', value: inr(totals.redeemed), hint: totals.sold ? `${pct((totals.redeemed / totals.sold) * 100)} of sold` : undefined, tone: 'positive' },
          { label: 'Unused balance', value: inr(totals.outstanding), hint: 'Still owed as service', tone: 'warning' },
        ]} /></div>

        <div className="border rounded-md">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Patient</TableHead>
                <TableHead className="text-right">Sold (Top-up)</TableHead>
                <TableHead className="text-right">Redeemed</TableHead>
                <TableHead className="text-right">Outstanding</TableHead>
                <TableHead>Last Top-up</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Loading…</TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No wallet activity in this range.</TableCell></TableRow>
              ) : rows.map(r => (
                <TableRow key={r.walletId}>
                  <TableCell>{r.patient}</TableCell>
                  <TableCell className="text-right">₹{Math.round(r.sold).toLocaleString('en-IN')}</TableCell>
                  <TableCell className="text-right text-scoring-good">₹{Math.round(r.redeemed).toLocaleString('en-IN')}</TableCell>
                  <TableCell className="text-right text-scoring-average">₹{Math.round(r.outstanding).toLocaleString('en-IN')}</TableCell>
                  <TableCell className="text-xs">{r.lastTopup}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
