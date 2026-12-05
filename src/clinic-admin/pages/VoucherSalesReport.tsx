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
import { Download, Ticket } from 'lucide-react';
import { format, subDays } from 'date-fns';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';

type Row = {
  id: string;
  code: string;
  template: string;
  patient: string;
  status: string;
  sold: number;
  redeemed: number;
  outstanding: number;
  validFrom: string;
  validTo: string;
};

export default function VoucherSalesReport() {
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
        let q = supabase
          .from('vouchers')
          .select('id, code, template_id, patient_id, status, amount, redeemed_amount, balance_amount, valid_from, valid_to, branch_id')
          .eq('clinic_id', clinicId)
          .gte('valid_from', dateFrom)
          .lte('valid_from', dateTo)
          ;
        if (selectedBranchId) q = q.eq('branch_id', selectedBranchId);
        const { data, error } = await fetchAllRows(q);
        if (error) throw error;

        const tIds = [...new Set((data || []).map((v: any) => v.template_id).filter(Boolean))];
        const pIds = [...new Set((data || []).map((v: any) => v.patient_id).filter(Boolean))];
        const [tRes, pRes] = await Promise.all([
          tIds.length ? supabase.from('voucher_templates').select('id, name').in('id', tIds) : Promise.resolve({ data: [] as any[] }),
          pIds.length ? supabase.from('profiles').select('id, full_name').in('id', pIds) : Promise.resolve({ data: [] as any[] }),
        ]);
        const tMap: Record<string, string> = {}; (tRes.data || []).forEach((t: any) => { tMap[t.id] = t.name; });
        const pMap: Record<string, string> = {}; (pRes.data || []).forEach((p: any) => { pMap[p.id] = p.full_name || ''; });

        const list: Row[] = (data || []).map((v: any) => {
          const sold = Number(v.amount || 0);
          const redeemed = Number(v.redeemed_amount || 0);
          const outstanding = Number(v.balance_amount ?? (sold - redeemed));
          return {
            id: v.id, code: v.code, template: tMap[v.template_id] || '—',
            patient: pMap[v.patient_id] || '—', status: v.status,
            sold, redeemed, outstanding,
            validFrom: v.valid_from, validTo: v.valid_to || '—',
          };
        });
        if (!cancelled) setRows(list);
      } catch (e: any) {
        console.error(e);
        toast.error('Failed to load voucher sales');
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
    const sheet = rows.map(r => ({ Code: r.code, Template: r.template, Patient: r.patient, Status: r.status, Sold: r.sold, Redeemed: r.redeemed, Outstanding: r.outstanding, ValidFrom: r.validFrom, ValidTo: r.validTo }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheet), 'Vouchers');
    XLSX.writeFile(wb, `voucher-sales_${dateFrom}_${dateTo}.xlsx`);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <CardTitle className="flex items-center gap-2"><Ticket className="h-5 w-5" /> Voucher Sales Report</CardTitle>
          <Button size="sm" variant="outline" onClick={exportExcel} disabled={!rows.length}>
            <Download className="h-4 w-4 mr-1" /> Export Excel
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex gap-3 items-end flex-wrap mb-4">
          <div><Label className="text-xs">Sold From</Label><Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="h-9 w-40" /></div>
          <div><Label className="text-xs">To</Label><Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="h-9 w-40" /></div>
        </div>

        <div className="mb-4"><FinanceKpiGrid cols={4} items={[
          { label: 'Vouchers', value: rows.length },
          { label: 'Sold', value: inr(totals.sold) },
          { label: 'Redeemed', value: inr(totals.redeemed), hint: totals.sold ? `${pct((totals.redeemed / totals.sold) * 100)} of sold` : undefined, tone: 'positive' },
          { label: 'Unused balance', value: inr(totals.outstanding), hint: 'Still owed as service', tone: 'warning' },
        ]} /></div>

        <div className="border rounded-md">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Template</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Sold</TableHead>
                <TableHead className="text-right">Redeemed</TableHead>
                <TableHead className="text-right">Outstanding</TableHead>
                <TableHead>Valid From</TableHead>
                <TableHead>Valid To</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">Loading…</TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">No vouchers in this range.</TableCell></TableRow>
              ) : rows.map(r => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-xs">{r.code}</TableCell>
                  <TableCell>{r.template}</TableCell>
                  <TableCell>{r.patient}</TableCell>
                  <TableCell><span className="text-xs uppercase">{r.status}</span></TableCell>
                  <TableCell className="text-right">₹{Math.round(r.sold).toLocaleString('en-IN')}</TableCell>
                  <TableCell className="text-right text-green-600">₹{Math.round(r.redeemed).toLocaleString('en-IN')}</TableCell>
                  <TableCell className="text-right text-amber-600">₹{Math.round(r.outstanding).toLocaleString('en-IN')}</TableCell>
                  <TableCell className="text-xs">{r.validFrom}</TableCell>
                  <TableCell className="text-xs">{r.validTo}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
