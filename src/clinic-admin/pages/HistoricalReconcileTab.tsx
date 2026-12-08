/**
 * Historical Reconcile: fix historical notes whose visit date defaulted to the
 * upload day, restore archived patients whose ID is still free, and restore
 * hard-deleted appointments from the audit log. Restores run in a background
 * worker; every change is audited server-side.
 */
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, RefreshCw, CalendarCheck, UserCheck, CalendarClock } from 'lucide-react';
import { toast } from 'sonner';

type Summary = {
  undated_notes: number; historical_notes: number; archived_total: number;
  archived_restorable: number; deleted_appointments_restorable: number;
};
type Note = { note_id: string; patient_name: string | null; clinic_patient_id: string | null; visit_date: string; document_name: string | null; attachment_url: string };
type Job = { id: string; kind: string; status: string; total: number; done: number; failed: number; last_error: string | null; created_at: string };

const rpc = supabase.rpc.bind(supabase) as any;
const PAGE = 50;

export default function HistoricalReconcileTab() {
  const { clinicId, loading } = useClinicAdminAuth();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [dates, setDates] = useState<Record<string, string>>({});
  const [jobs, setJobs] = useState<Job[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!clinicId) return;
    setError('');
    const [s, n, j] = await Promise.all([
      rpc('get_historical_reconcile_summary', { p_clinic_id: clinicId }),
      rpc('list_historical_undated_notes', { p_clinic_id: clinicId, p_limit: PAGE, p_offset: 0 }),
      (supabase.from('historical_reconcile_jobs' as any) as any).select('*').eq('clinic_id', clinicId).order('created_at', { ascending: false }).limit(10),
    ]);
    if (s.error || n.error || j.error) { setError((s.error || n.error || j.error).message); return; }
    setSummary(s.data ?? null);
    setNotes(Array.isArray(n.data) ? n.data : []);
    setJobs(Array.isArray(j.data) ? j.data : []);
  }, [clinicId]);

  useEffect(() => { void load(); }, [load]);
  // Poll only while a background job is active.
  useEffect(() => {
    if (!jobs.some(j => j.status === 'queued' || j.status === 'running')) return;
    const t = setInterval(() => void load(), 5000);
    return () => clearInterval(t);
  }, [jobs, load]);

  const openPdf = async (path: string) => {
    const win = window.open('', '_blank');
    const { data, error } = await supabase.storage.from('historical-records').createSignedUrl(path, 600);
    if (error || !data) { win?.close(); return toast.error('Could not open the file'); }
    if (win) { win.opener = null; win.location.href = data.signedUrl; }
    else window.location.assign(data.signedUrl);
  };

  const saveDates = async () => {
    const items = Object.entries(dates).filter(([, v]) => v).map(([note_id, visit_date]) => ({ note_id, visit_date }));
    if (!items.length) return toast.info('Enter at least one visit date');
    setBusy(true);
    const { data, error } = await rpc('set_historical_note_dates', { p_clinic_id: clinicId, p_items: items });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(`Updated ${data} visit date(s)`);
    setDates({}); void load();
  };

  const queue = async (kind: 'restore_archived' | 'restore_appointments') => {
    setBusy(true);
    const { error } = await rpc('queue_historical_reconcile', { p_clinic_id: clinicId, p_kind: kind });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success('Restore started. It runs in the background.');
    void load();
  };

  if (loading) return <div className="p-6 text-sm text-muted-foreground">Loading…</div>;
  if (!clinicId) return <div className="p-6 text-sm text-muted-foreground">Your account is not linked to a clinic.</div>;

  const running = (kind: string) => jobs.some(j => j.kind === kind && (j.status === 'queued' || j.status === 'running'));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-heading-sm font-semibold text-foreground">Historical Reconcile</h2>
          <p className="text-body-sm text-muted-foreground">Repair dates and restore records from earlier cleanups. Every change is logged.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void load()}><RefreshCw className="h-4 w-4 mr-1" />Refresh</Button>
      </div>

      {error && (
        <Card className="border-destructive/40"><CardContent className="p-4 text-sm text-destructive flex items-center justify-between gap-2">
          <span>Could not load reconcile data: {error}</span>
          <Button size="sm" variant="outline" onClick={() => void load()}>Retry</Button>
        </CardContent></Card>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="p-4">
          <p className="text-body-xs text-muted-foreground">Notes needing a visit date</p>
          <p className="text-heading-lg font-semibold">{summary?.undated_notes ?? '—'}</p>
          <p className="text-body-xs text-muted-foreground">of {summary?.historical_notes ?? '—'} historical notes</p>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-body-xs text-muted-foreground">Archived patients safe to restore</p>
          <p className="text-heading-lg font-semibold">{summary?.archived_restorable ?? '—'}</p>
          <p className="text-body-xs text-muted-foreground">of {summary?.archived_total ?? '—'} archived (others' IDs are in use)</p>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-body-xs text-muted-foreground">Deleted appointments restorable</p>
          <p className="text-heading-lg font-semibold">{summary?.deleted_appointments_restorable ?? '—'}</p>
        </CardContent></Card>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2"><UserCheck className="h-4 w-4" />Restore records</CardTitle>
          <CardDescription>Archived patients are restored only if their patient ID is not used by anyone else.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button disabled={busy || !summary?.archived_restorable || running('restore_archived')} onClick={() => queue('restore_archived')}>
            Restore {summary?.archived_restorable ?? 0} archived patients
          </Button>
          <Button variant="outline" disabled={busy || !summary?.deleted_appointments_restorable || running('restore_appointments')} onClick={() => queue('restore_appointments')}>
            <CalendarClock className="h-4 w-4 mr-1" />Restore {summary?.deleted_appointments_restorable ?? 0} deleted appointments
          </Button>
        </CardContent>
        {jobs.length > 0 && (
          <CardContent className="pt-0 space-y-2">
            {jobs.map(j => (
              <div key={j.id} className="rounded-md border border-border p-2 text-body-xs space-y-1">
                <div className="flex justify-between gap-2">
                  <span>{j.kind === 'restore_archived' ? 'Archived patients' : 'Deleted appointments'} · {new Date(j.created_at).toLocaleString()}</span>
                  <Badge variant={j.status === 'completed' ? 'default' : j.status.includes('error') ? 'destructive' : 'secondary'}>{j.status.replace(/_/g, ' ')}</Badge>
                </div>
                <Progress value={j.total ? Math.min(100, ((j.done + j.failed) / j.total) * 100) : 100} />
                <div className="text-muted-foreground">{j.done} restored · {j.failed} failed{j.last_error ? ` · ${j.last_error}` : ''}</div>
              </div>
            ))}
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2"><CalendarCheck className="h-4 w-4" />Fix visit dates</CardTitle>
          <CardDescription>These notes were saved with the upload day as the visit date. Open the sheet, enter the real date, then save. Dates are never guessed.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {notes.length > 0 && (summary?.undated_notes ?? 0) > notes.length && (
            <p className="text-xs text-muted-foreground">Showing first {notes.length} of {summary?.undated_notes}. Saving dates loads the next batch.</p>
          )}
          {notes.length === 0 ? (
            <p className="text-sm text-muted-foreground">No notes need a date.</p>
          ) : (
            <>
              <div className="max-h-[60vh] overflow-auto">
                <Table>
                  <TableHeader><TableRow>
                    <TableHead>Patient</TableHead><TableHead>File</TableHead><TableHead>Current</TableHead><TableHead>Real visit date</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {notes.map(n => (
                      <TableRow key={n.note_id}>
                        <TableCell className="text-xs">{n.patient_name || 'Unnamed'}<div className="font-mono text-muted-foreground">{n.clinic_patient_id || '—'}</div></TableCell>
                        <TableCell><Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => openPdf(n.attachment_url)}>{n.document_name || 'Open'}</Button></TableCell>
                        <TableCell className="text-xs">{n.visit_date}</TableCell>
                        <TableCell><Input type="date" className="h-8 w-36" max={new Date().toISOString().slice(0, 10)} value={dates[n.note_id] || ''} onChange={e => setDates(d => ({ ...d, [n.note_id]: e.target.value }))} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <Button disabled={busy} onClick={saveDates}>{busy && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}Save dates</Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
