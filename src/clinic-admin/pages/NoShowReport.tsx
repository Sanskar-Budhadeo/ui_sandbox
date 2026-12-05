import { useEffect, useMemo, useState } from 'react';
import { format, startOfMonth } from 'date-fns';
import { Download, UserX, Phone, MessageSquare, CalendarPlus, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllRows, fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { useDoctorNameResolver } from '@/hooks/useDoctorNameResolver';
import { useNavigate } from 'react-router-dom';
import { NO_SHOW_STATUSES, noShowDateRange, noShowCsv } from '@/lib/reports/noShowReport';
import { formatReminderIST } from '@/lib/reminderTime';

interface Row { id: string; date: string; patientId: string; name: string; phone: string; doctor: string; branch: string; status: string; type: string; repeat: number; }

export default function NoShowReport() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId, branches } = useBranchFilter();
  const branchKey = JSON.stringify(branches.map(branch => [branch.id, branch.branch_name]));
  const branchNames = useMemo(() => new Map<string, string>(JSON.parse(branchKey)), [branchKey]);
  const { resolve } = useDoctorNameResolver(clinicId);
  const navigate = useNavigate();
  const [start, setStart] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [end, setEnd] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!clinicId) { setRows([]); return; }
    let stale = false;
    (async () => {
      setLoading(true);
      setRows([]);
      setLoadError(null);
      try {
      const range = noShowDateRange(start, end);
      let q = supabase.from('appointments')
        .select('id, appointment_date, appointment_type, doctor_id, patient_id, branch_id, status')
        .eq('clinic_id', clinicId).in('status', NO_SHOW_STATUSES)
        .is('deleted_at', null)
        .gte('appointment_date', range.from).lt('appointment_date', range.until)
        .order('appointment_date', { ascending: false });
      if (selectedBranchId) q = q.eq('branch_id', selectedBranchId);
      const { data, error } = await fetchAllRows(q);
      if (error) throw error;
      const appts = data || [];
      const { data: people, error: peopleError } = await fetchAllRowsIn(
        (ids) => supabase.from('profiles').select('id, full_name, phone').in('id', ids),
        appts.map((a: any) => a.patient_id));
      if (peopleError) throw peopleError;
      const byId = new Map((people || []).map((p: any) => [p.id, p]));
      const counts = new Map<string, number>();
      appts.forEach((a: any) => counts.set(a.patient_id, (counts.get(a.patient_id) || 0) + 1));
      if (stale) return;
      setRows(appts.map((a: any) => ({
        id: a.id, date: a.appointment_date, patientId: a.patient_id,
        name: byId.get(a.patient_id)?.full_name || 'Unknown Patient', phone: byId.get(a.patient_id)?.phone || '',
        doctor: a.doctor_id ? resolve(a.doctor_id) : '—', type: a.appointment_type || '—',
        branch: branchNames.get(a.branch_id) || '—', status: a.status,
        repeat: counts.get(a.patient_id) || 1,
      })));
      } catch (error) {
        if (!stale) setLoadError(error instanceof Error ? error.message : 'Could not load no-show data');
      } finally { if (!stale) setLoading(false); }
    })();
    return () => { stale = true; };
  }, [clinicId, selectedBranchId, start, end, resolve, branchNames, retry]);

  const shown = useMemo(() => {
    const s = search.trim().toLowerCase();
    return s ? rows.filter((r) => `${r.name} ${r.phone} ${r.doctor} ${r.branch}`.toLowerCase().includes(s)) : rows;
  }, [rows, search]);

  const exportCsv = () => {
    const blob = new Blob(['\ufeff' + noShowCsv(shown)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `no-shows_${start}_${end}.csv`; a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <Card className="shadow-sm border-border/80">
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4">
        <div>
          <CardTitle className="flex items-center gap-2 text-base font-bold">
            <span className="p-1.5 rounded-lg bg-destructive/10 text-destructive">
              <UserX className="h-4 w-4" />
            </span>
            No-Show Patients Analysis ({shown.length})
          </CardTitle>
          <CardDescription className="text-xs mt-0.5">
            Track missed visits, follow up with patients via WhatsApp or phone, and reduce clinic no-show rates.
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="h-8 w-36 text-xs" aria-label="From" />
          <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="h-8 w-36 text-xs" aria-label="To" />
          <Input placeholder="Search name, phone, doctor…" value={search} onChange={(e) => setSearch(e.target.value)} className="h-8 w-44 text-xs" />
          <Button size="sm" variant="outline" onClick={exportCsv} disabled={!shown.length} className="h-8 text-xs font-medium">
            <Download className="mr-1.5 h-3.5 w-3.5" />Export CSV
          </Button>
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto p-0">
        {loading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Loading no-show data…</div>
        ) : loadError ? (
          <div role="alert" className="p-8 text-destructive">{loadError} <Button variant="outline" onClick={() => setRetry(n => n + 1)}>Retry</Button></div>
        ) : !shown.length ? (
          <div className="p-8 text-center text-sm text-muted-foreground">No missed appointments found for the selected date range.</div>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b bg-muted/40 text-left text-muted-foreground font-semibold">
                <th className="py-2.5 px-4">Date & Time</th>
                <th className="py-2.5 px-3">Patient Name</th>
                <th className="py-2.5 px-3">Phone</th>
                <th className="py-2.5 px-3">Consulting Doctor</th>
                <th className="py-2.5 px-3">Branch</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Service Type</th>
                <th className="py-2.5 px-3 text-center">Repeat Missed</th>
                <th className="py-2.5 px-4 text-right">Quick Follow-up</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {shown.map((r) => {
                const cleanPhone = r.phone.replace(/\D/g, '');
                return (
                  <tr key={r.id} className="hover:bg-muted/30 transition-colors">
                    <td className="py-2.5 px-4 font-mono text-muted-foreground whitespace-nowrap">
                      {formatReminderIST(r.date)}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-foreground">
                      {r.name}
                    </td>
                    <td className="py-2.5 px-3 font-mono">
                      {r.phone ? (
                        <a className="text-primary hover:underline inline-flex items-center gap-1" href={`tel:${r.phone}`}>
                          {r.phone}
                        </a>
                      ) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-muted-foreground">
                      {r.doctor}
                    </td>
                    <td className="py-2.5 px-3">{r.branch}</td>
                    <td className="py-2.5 px-3"><Badge variant="destructive">No-show</Badge></td>
                    <td className="py-2.5 px-3 capitalize">
                      <span className="inline-block px-2 py-0.5 rounded-full bg-secondary text-secondary-foreground text-[10px]">
                        {r.type.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {r.repeat > 1 ? (
                        <Badge variant="destructive" className="h-5 px-1.5 text-[10px] font-bold">
                          {r.repeat}× No-Show
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="h-5 px-1.5 text-[10px] text-muted-foreground">
                          1st Miss
                        </Badge>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {cleanPhone && (
                          <>
                            <a
                              href={`tel:${r.phone}`}
                              className="h-7 w-7 rounded-md border border-border flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                              title="Call patient"
                            >
                              <Phone className="h-3.5 w-3.5" />
                            </a>
                            <a
                              href={`https://wa.me/${cleanPhone}?text=${encodeURIComponent(`Hello ${r.name}, we missed you for your appointment at the clinic. Would you like to reschedule?`)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="h-7 w-7 rounded-md border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center justify-center transition-colors"
                              title="Message on WhatsApp"
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                            </a>
                          </>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => navigate(`/clinic-admin/queue`)}
                          className="h-7 px-2 text-[11px] gap-1 font-semibold text-primary hover:bg-primary/10"
                        >
                          <CalendarPlus className="h-3 w-3" /> Rebook
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );
}
