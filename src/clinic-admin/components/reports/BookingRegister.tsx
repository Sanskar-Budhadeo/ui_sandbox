import { useEffect, useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import * as XLSX from 'xlsx';
import { format, parseISO } from 'date-fns';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Download, Loader2 } from 'lucide-react';
import { noShowDateRange } from '@/lib/reports/noShowReport';
import { appointmentRef } from '@/lib/displayRef';

interface Props { clinicId: string; branchId?: string | null; start: string; end: string }
type Row = Record<string, any>;
const inr = (n: number) => `₹${Math.round(Number(n || 0)).toLocaleString('en-IN')}`;
const PAGE = 25;
const STATUSES = ['scheduled', 'confirmed', 'checked_in', 'in_progress', 'completed', 'cancelled', 'no_show'];

async function rpc(name: string, args: Record<string, unknown>) {
  const { data, error } = await (supabase.rpc as any)(name, args);
  if (error) throw error;
  return data as any;
}

export function BookingRegister({ clinicId, branchId, start, end }: Props) {
  const range = noShowDateRange(start, end);
  const base = { p_clinic_id: clinicId, p_branch_id: branchId || null, p_from: range.from, p_until: range.until };
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState('all');
  const [seller, setSeller] = useState('all');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => { const t = setTimeout(() => setQ(search.trim()), 350); return () => clearTimeout(t); }, [search]);
  useEffect(() => setPage(0), [q, status, seller, start, end, branchId]);

  const filters = { ...base, p_status: status === 'all' ? null : status, p_search: q || null, p_sold_by: seller === 'all' ? null : seller };

  const summary = useQuery({
    queryKey: ['booking-summary', base],
    queryFn: () => rpc('get_clinic_booking_summary', base),
  });
  const register = useQuery({
    queryKey: ['booking-register', filters, page],
    queryFn: () => rpc('get_clinic_booking_register', { ...filters, p_page: page, p_page_size: PAGE }),
    placeholderData: keepPreviousData,
  });

  const s = summary.data;
  const rows: Row[] = register.data?.rows ?? [];
  const total: number = register.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));

  const exportXlsx = async () => {
    setExporting(true);
    try {
      const all: Row[] = [];
      for (let p = 0; p < Math.ceil(total / 200); p++) {
        const r = await rpc('get_clinic_booking_register', { ...filters, p_page: p, p_page_size: 200 });
        all.push(...(r?.rows ?? []));
      }
      const ws = XLSX.utils.json_to_sheet(all.map((r) => ({
        Date: format(parseISO(r.appointment_date), 'dd MMM yyyy HH:mm'), Patient: r.patient_name, Phone: r.patient_phone,
        Branch: r.branch_name, Doctor: r.doctor_name, Services: r.services, Source: r.booking_source, Status: r.status,
        'Performed by': r.performed_by, 'Sold by': r.sold_by, 'Booked by': r.booked_by, Invoice: r.invoice_numbers,
        Billed: Number(r.billed_amount), Paid: Number(r.paid_amount),
      })));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Bookings');
      XLSX.writeFile(wb, `all-bookings_${start}_${end}.xlsx`);
    } finally { setExporting(false); }
  };

  const err = summary.error || register.error;

  return (
    <div className="space-y-6">
      {err && <p className="text-sm text-destructive">Could not load bookings. {(err as Error).message}</p>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          ['Bookings', s && s.total !== undefined ? s.total : '—'],
          ['Billed', s && s.billed !== undefined ? inr(s.billed) : '—'],
          ['Collected', s && s.paid !== undefined ? inr(s.paid) : '—'],
          ['With seller recorded', s && s.total !== undefined ? `${s.with_seller ?? 0} / ${s.total}` : '—'],
        ].map(([l, v]) => (
          <Card key={l as string}><CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">{l}</p><p className="text-2xl font-bold">{v}</p>
          </CardContent></Card>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-lg">Sales by seller</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={(s?.by_seller ?? []).slice(0, 8)} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" />
                <YAxis dataKey="name" type="category" width={110} />
                <Tooltip formatter={(v: any, k: any) => (k === 'billed' ? inr(v) : v)} />
                <Bar dataKey="billed" name="billed" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-lg">Bookings by source</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={s?.by_source ?? []}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="key" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-lg">All bookings ({total})</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Input className="h-10 w-56" placeholder="Patient, phone, service, invoice" value={search} onChange={(e) => setSearch(e.target.value)} />
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="h-10 w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {STATUSES.map((x) => <SelectItem key={x} value={x}>{x.replace('_', ' ')}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={seller} onValueChange={setSeller}>
              <SelectTrigger className="h-10 w-44"><SelectValue placeholder="Sold by" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All sellers</SelectItem>
                {(s?.by_seller ?? []).map((x: any) => <SelectItem key={x.id} value={x.id}>{x.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={exportXlsx} disabled={!total || exporting}>
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Excel
            </Button>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader><TableRow>
              {['Date', 'Appointment', 'Patient', 'Doctor', 'Service', 'Source', 'Status', 'Performed by', 'Sold by', 'Booked by', 'Invoice', 'Billed'].map((h) => <TableHead key={h} className="whitespace-nowrap">{h}</TableHead>)}
            </TableRow></TableHeader>
            <TableBody>
              {register.isLoading ? (
                <TableRow><TableCell colSpan={12} className="text-center py-8"><Loader2 className="h-5 w-5 animate-spin inline" /></TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={12} className="text-center py-8 text-muted-foreground">No bookings found</TableCell></TableRow>
              ) : rows.map((r) => (
                <TableRow key={r.appointment_id}>
                  <TableCell className="whitespace-nowrap">{format(parseISO(r.appointment_date), 'dd MMM, HH:mm')}</TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-xs">{appointmentRef(r.appointment_date)}</TableCell>
                  <TableCell><div className="font-medium">{r.patient_name || '—'}</div><div className="text-xs text-muted-foreground">{r.patient_phone}</div></TableCell>
                  <TableCell>{r.doctor_name || '—'}</TableCell>
                  <TableCell className="max-w-48 truncate" title={r.services}>{r.services || r.appointment_type}</TableCell>
                  <TableCell><Badge variant="outline">{r.booking_source}</Badge></TableCell>
                  <TableCell><Badge variant="secondary">{String(r.status).replace('_', ' ')}</Badge></TableCell>
                  <TableCell>{r.performed_by || '—'}</TableCell>
                  <TableCell>{r.sold_by || '—'}</TableCell>
                  <TableCell>{r.booked_by || '—'}</TableCell>
                  <TableCell className="whitespace-nowrap">{r.invoice_numbers || '—'}</TableCell>
                  <TableCell className="text-right">{Number(r.billed_amount) ? inr(r.billed_amount) : '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex items-center justify-end gap-2 pt-4 text-sm">
            <span className="text-muted-foreground">Page {page + 1} of {pages}</span>
            <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>
            <Button size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
