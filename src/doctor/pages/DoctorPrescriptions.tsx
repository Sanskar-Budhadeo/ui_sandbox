import React, { useCallback, useEffect, useRef, useState } from 'react';
import { format, startOfMonth, subDays } from 'date-fns';
import { ArrowUpDown, Download, Eye, Loader2, MessageCircle, Pencil, Printer, Search, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useToast } from '@/hooks/use-toast';
import { searchClinicPatients } from '@/lib/patients/searchClinicPatients';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { QuickPrescriptionDialog } from '@/doctor/components/QuickPrescriptionDialog';
import { NewManualPrescriptionButton } from '@/doctor/components/prescriptions/NewManualPrescriptionButton';

type SortKey = 'created_at' | 'prescription_number';
interface Row {
  id: string; prescription_number: string | null; created_at: string; is_active: boolean | null;
  patient_id: string; prescription_metadata: any; patient?: { full_name: string | null; phone: string | null };
}

const DoctorPrescriptions: React.FC = () => {
  const { user } = useDoctorAuth();
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const { toast } = useToast();

  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [sortKey, setSortKey] = useState<SortKey | 'patient'>('created_at');
  const [asc, setAsc] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [rxNo, setRxNo] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [status, setStatus] = useState('all');
  const [debounced, setDebounced] = useState({ name: '', phone: '', rxNo: '' });
  const [openRx, setOpenRx] = useState<Row | null>(null);
  const req = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setDebounced({ name, phone, rxNo }), 350);
    return () => clearTimeout(t);
  }, [name, phone, rxNo]);
  useEffect(() => { setPage(1); }, [debounced, from, to, status, pageSize]);

  const load = useCallback(async () => {
    const id = ++req.current;
    if (!user?.id || !clinicId) { setRows([]); setTotal(0); return; }
    setLoading(true);
    try {
      let patientIds: string[] | null = null;
      const term = [debounced.name.trim(), debounced.phone.trim()].filter(Boolean);
      if (term.length) {
        const sets = await Promise.all(term.map((q) => searchClinicPatients(clinicId, q, 200)));
        const ids = sets.map((s) => new Set(s.map((p) => p.id)));
        patientIds = [...ids[0]].filter((x) => ids.every((s) => s.has(x)));
        if (!patientIds.length) { if (id === req.current) { setRows([]); setTotal(0); } return; }
      }
      let q = supabase.from('prescriptions')
        .select('id, prescription_number, created_at, is_active, patient_id, prescription_metadata', { count: 'exact' })
        .eq('clinic_id', clinicId).eq('doctor_id', user.id);
      if (patientIds) q = q.in('patient_id', patientIds);
      if (debounced.rxNo.trim()) q = q.ilike('prescription_number', `%${debounced.rxNo.trim()}%`);
      if (from) q = q.gte('created_at', `${from}T00:00:00`);
      if (to) q = q.lte('created_at', `${to}T23:59:59`);
      if (status !== 'all') q = q.eq('is_active', status === 'active');
      const orderKey = sortKey === 'patient' ? 'created_at' : sortKey;
      const start = (page - 1) * pageSize;
      const { data, count, error } = await q.order(orderKey, { ascending: sortKey === 'patient' ? false : asc }).range(start, start + pageSize - 1);
      if (error) throw error;
      const list = (data || []) as Row[];
      const pids = [...new Set(list.map((r) => r.patient_id))];
      if (pids.length) {
        const { data: profs } = await supabase.from('profiles').select('id, full_name, phone').in('id', pids);
        const m = new Map((profs || []).map((p: any) => [p.id, p]));
        list.forEach((r) => { r.patient = m.get(r.patient_id) as any; });
      }
      if (sortKey === 'patient') {
        list.sort((a, b) => (a.patient?.full_name || '').localeCompare(b.patient?.full_name || '') * (asc ? 1 : -1));
      }
      if (id === req.current) { setRows(list); setTotal(count || 0); }
    } catch (e: any) {
      if (id === req.current) toast({ title: 'Could not load prescriptions', description: e?.message, variant: 'destructive' });
    } finally {
      if (id === req.current) setLoading(false);
    }
  }, [user?.id, clinicId, debounced, from, to, status, sortKey, asc, page, pageSize, toast]);

  useEffect(() => { load(); }, [load]);

  const toggleSort = (k: SortKey | 'patient') => {
    if (sortKey === k) setAsc(!asc); else { setSortKey(k); setAsc(k !== 'created_at'); }
  };
  const quick = (f: Date) => { setFrom(format(f, 'yyyy-MM-dd')); setTo(format(new Date(), 'yyyy-MM-dd')); };
  const clear = () => { setName(''); setPhone(''); setRxNo(''); setFrom(''); setTo(''); setStatus('all'); };

  const act = async (r: Row, kind: 'pdf' | 'print' | 'wa') => {
    setBusy(r.id + kind);
    const pname = r.patient?.full_name || 'Patient';
    try {
      if (kind === 'print') {
        const { printPrescriptionDocument } = await import('@/lib/prescriptions/prescriptionTemplate');
        await printPrescriptionDocument(r.id);
      } else {
        const mod = await import('@/lib/prescriptions/prescriptionPdf');
        if (kind === 'pdf') { await mod.downloadPrescriptionPdf(r.id, pname); toast({ title: 'PDF downloaded' }); }
        else {
          const res = await mod.sendPrescriptionOnWhatsApp(r.id, pname);
          if (res.whatsAppSent) toast({ title: 'Sent on WhatsApp' });
          else toast({ title: 'WhatsApp not sent', description: mod.shortWhatsAppReason(res.whatsAppError), variant: 'destructive' });
        }
      }
    } catch (e: any) {
      toast({ title: 'Action failed', description: e?.message, variant: 'destructive' });
    } finally { setBusy(null); }
  };

  const pages = Math.max(1, Math.ceil(total / pageSize));
  const SortHead = ({ k, label }: { k: SortKey | 'patient'; label: string }) => (
    <button type="button" onClick={() => toggleSort(k)} className="inline-flex items-center gap-1 hover:text-foreground">
      {label}<ArrowUpDown className={`h-3 w-3 ${sortKey === k ? 'text-primary' : ''}`} />
    </button>
  );
  const IconBtn = ({ label, onClick, icon: I, loading: l }: any) => (
    <Tooltip><TooltipTrigger asChild>
      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={onClick} disabled={!!busy} aria-label={label}>
        {l ? <Loader2 className="h-4 w-4 animate-spin" /> : <I className="h-4 w-4" />}
      </Button>
    </TooltipTrigger><TooltipContent>{label}</TooltipContent></Tooltip>
  );

  return (
    <div className="space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Rx Register</h1>
          <p className="text-sm text-muted-foreground">All prescriptions you have written at {(clinic as any)?.clinic_name || (clinic as any)?.name || 'this clinic'}</p>
        </div>
        <NewManualPrescriptionButton doctorId={user?.id} onCreated={load} />
      </div>

      <Card className="p-3 space-y-3">
        <div className="grid gap-2 md:grid-cols-6">
          <div className="relative md:col-span-2">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input className="pl-8 h-9" placeholder="Patient name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <Input className="h-9" placeholder="Phone number" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <Input className="h-9" placeholder="Rx number" value={rxNo} onChange={(e) => setRxNo(e.target.value)} />
          <Input className="h-9" type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
          <Input className="h-9" type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => quick(new Date())}>Today</Button>
          <Button size="sm" variant="outline" onClick={() => quick(subDays(new Date(), 6))}>Last 7 days</Button>
          <Button size="sm" variant="outline" onClick={() => quick(startOfMonth(new Date()))}>This month</Button>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="h-8 w-[130px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" variant="ghost" onClick={clear}><X className="h-4 w-4 mr-1" />Clear</Button>
          <span className="ml-auto text-xs text-muted-foreground">{total} prescriptions</span>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="max-h-[calc(100vh-330px)] min-h-[240px] overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 bg-card z-10">
              <TableRow>
                <TableHead><SortHead k="created_at" label="Date" /></TableHead>
                <TableHead><SortHead k="prescription_number" label="Rx No." /></TableHead>
                <TableHead><SortHead k="patient" label="Patient" /></TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Diagnosis</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && !rows.length ? (
                <TableRow><TableCell colSpan={7} className="text-center py-10"><Loader2 className="h-5 w-5 animate-spin inline" /></TableCell></TableRow>
              ) : !rows.length ? (
                <TableRow><TableCell colSpan={7} className="text-center py-10 text-muted-foreground">No prescriptions match these filters</TableCell></TableRow>
              ) : rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="whitespace-nowrap">{format(new Date(r.created_at), 'dd MMM yyyy, p')}</TableCell>
                  <TableCell className="font-mono text-xs">{r.prescription_number || '—'}</TableCell>
                  <TableCell className="font-medium">{r.patient?.full_name || 'Unknown'}</TableCell>
                  <TableCell className="text-muted-foreground">{r.patient?.phone || '—'}</TableCell>
                  <TableCell className="max-w-[220px] truncate">{r.prescription_metadata?.diagnosis || '—'}</TableCell>
                  <TableCell><Badge variant={r.is_active === false ? 'secondary' : 'default'}>{r.is_active === false ? 'Inactive' : 'Active'}</Badge></TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-0.5">
                      <IconBtn label="View" icon={Eye} onClick={() => setOpenRx(r)} />
                      <IconBtn label="Edit" icon={Pencil} onClick={() => setOpenRx(r)} />
                      <IconBtn label="Download PDF" icon={Download} loading={busy === r.id + 'pdf'} onClick={() => act(r, 'pdf')} />
                      <IconBtn label="Print" icon={Printer} loading={busy === r.id + 'print'} onClick={() => act(r, 'print')} />
                      <IconBtn label="Send via WhatsApp" icon={MessageCircle} loading={busy === r.id + 'wa'} onClick={() => act(r, 'wa')} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border p-3 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Rows per page</span>
            <Select value={String(pageSize)} onValueChange={(v) => setPageSize(Number(v))}>
              <SelectTrigger className="h-8 w-[70px]"><SelectValue /></SelectTrigger>
              <SelectContent>{[10, 25, 50].map((n) => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <span className="text-muted-foreground">
            {total ? `Showing ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}` : 'Showing 0'}
          </span>
          <div className="flex items-center gap-1">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <span className="px-2">{page} / {pages}</span>
            <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        </div>
      </Card>

      {openRx && user?.id && (
        <QuickPrescriptionDialog
          open
          onOpenChange={(o) => { if (!o) { setOpenRx(null); load(); } }}
          patientId={openRx.patient_id}
          patientName={openRx.patient?.full_name || 'Patient'}
          doctorId={user.id}
          clinicId={clinicId}
          initialTab="saved"
          initialRxId={openRx.id}
        />
      )}
    </div>
  );
};

export default DoctorPrescriptions;
