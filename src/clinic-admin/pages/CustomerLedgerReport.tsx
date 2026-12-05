import { fetchAllRows, fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';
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
import { Download, Users, Search } from 'lucide-react';
import { format, subDays } from 'date-fns';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';

type Row = {
  patient_id: string;
  name: string;
  phone: string;
  firstVisit: string;
  lastVisit: string;
  visits: number;
  lifetime: number;
  outstanding: number;
};

export default function CustomerLedgerReport() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const [loading, setLoading] = useState(true);
  const [dateFrom, setDateFrom] = useState(format(subDays(new Date(), 365), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [rows, setRows] = useState<Row[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!clinicId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        let q = supabase
          .from('invoices')
          .select('patient_id, invoice_date, total_amount, paid_amount, balance_amount, branch_id, status')
          .eq('clinic_id', clinicId)
          .gte('invoice_date', dateFrom)
          .lte('invoice_date', dateTo)
          .neq('status', 'cancelled')
          .not('patient_id', 'is', null)
          ;
        if (selectedBranchId) q = q.eq('branch_id', selectedBranchId);
        const { data, error } = await fetchAllRows(q);
        if (error) throw error;

        const byPid: Record<string, Row> = {};
        (data || []).forEach((i: any) => {
          const pid = i.patient_id;
          const r = byPid[pid] ||= {
            patient_id: pid, name: '', phone: '',
            firstVisit: i.invoice_date, lastVisit: i.invoice_date,
            visits: 0, lifetime: 0, outstanding: 0,
          };
          r.visits += 1;
          r.lifetime += Number(i.total_amount || 0);
          r.outstanding += Number(i.balance_amount || (Number(i.total_amount || 0) - Number(i.paid_amount || 0)));
          if (i.invoice_date < r.firstVisit) r.firstVisit = i.invoice_date;
          if (i.invoice_date > r.lastVisit) r.lastVisit = i.invoice_date;
        });

        const pids = Object.keys(byPid);
        if (pids.length) {
          const { data: patients } = await supabase
            .from('profiles').select('id, full_name, phone').in('id', pids);
          (patients || []).forEach((p: any) => {
            if (byPid[p.id]) { byPid[p.id].name = p.full_name || ''; byPid[p.id].phone = p.phone || ''; }
          });
        }

        const list = Object.values(byPid).sort((a, b) => b.lifetime - a.lifetime);
        if (!cancelled) setRows(list);
      } catch (e: any) {
        console.error(e);
        toast.error('Failed to load customer ledger');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [clinicId, selectedBranchId, dateFrom, dateTo]);

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    if (!s) return rows;
    return rows.filter(r => r.name.toLowerCase().includes(s) || r.phone.includes(s));
  }, [rows, search]);

  const totals = useMemo(() => filtered.reduce((a, r) => ({
    visits: a.visits + r.visits, lifetime: a.lifetime + r.lifetime, outstanding: a.outstanding + r.outstanding,
  }), { visits: 0, lifetime: 0, outstanding: 0 }), [filtered]);

  const exportExcel = () => {
    const sheet = filtered.map(r => ({
      Patient: r.name, Phone: r.phone, 'First Visit': r.firstVisit, 'Last Visit': r.lastVisit,
      Visits: r.visits, 'Lifetime ₹': r.lifetime, 'Outstanding ₹': r.outstanding,
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheet), 'Customers');
    XLSX.writeFile(wb, `customer-ledger_${dateFrom}_${dateTo}.xlsx`);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" /> Customer Ledger Report</CardTitle>
          <ExportButtons name="Customer Balances" rows={() => filtered.map((r) => ({ Patient: r.name, Phone: r.phone, 'First visit': r.firstVisit, 'Last visit': r.lastVisit, Visits: r.visits, 'Lifetime spend': r.lifetime, Outstanding: r.outstanding }))} />
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex gap-3 items-end flex-wrap mb-4">
          <div><Label className="text-xs">From</Label><Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="h-9 w-40" /></div>
          <div><Label className="text-xs">To</Label><Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="h-9 w-40" /></div>
          <div className="flex-1 min-w-[200px]">
            <Label className="text-xs">Search</Label>
            <div className="relative">
              <Search className="h-3 w-3 absolute left-2 top-3 text-muted-foreground" />
              <Input value={search} onChange={e => setSearch(e.target.value)} className="h-9 pl-7" placeholder="Name or phone" />
            </div>
          </div>
        </div>

        <div className="mb-4"><FinanceKpiGrid cols={4} items={[
          { label: 'Patients', value: filtered.length },
          { label: 'Visits', value: totals.visits },
          { label: 'Lifetime billed', value: inr(totals.lifetime), hint: filtered.length ? `Avg ${inr(totals.lifetime / filtered.length)} per patient` : undefined },
          { label: 'Outstanding', value: inr(totals.outstanding), tone: totals.outstanding > 0 ? 'negative' : 'default' },
        ]} /></div>

        <div className="border rounded-md">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Patient</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>First Visit</TableHead>
                <TableHead>Last Visit</TableHead>
                <TableHead className="text-right">Visits</TableHead>
                <TableHead className="text-right">Lifetime</TableHead>
                <TableHead className="text-right">Outstanding</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Loading…</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No customers in this range.</TableCell></TableRow>
              ) : filtered.slice(0, 500).map(r => (
                <TableRow key={r.patient_id}>
                  <TableCell className="font-medium">{r.name || 'Patient'}</TableCell>
                  <TableCell>{r.phone}</TableCell>
                  <TableCell>{r.firstVisit}</TableCell>
                  <TableCell>{r.lastVisit}</TableCell>
                  <TableCell className="text-right">{r.visits}</TableCell>
                  <TableCell className="text-right font-semibold">₹{Math.round(r.lifetime).toLocaleString('en-IN')}</TableCell>
                  <TableCell className={`text-right ${r.outstanding > 0.5 ? 'text-red-600 font-medium' : 'text-muted-foreground'}`}>₹{Math.round(r.outstanding).toLocaleString('en-IN')}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {filtered.length > 500 && (
            <div className="px-3 py-2 text-xs text-muted-foreground border-t">Showing top 500. Refine search for more.</div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
