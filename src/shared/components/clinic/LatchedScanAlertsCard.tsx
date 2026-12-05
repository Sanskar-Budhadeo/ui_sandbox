import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle, Loader2, RefreshCw, Scissors } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { formatDistanceToNow } from 'date-fns';

interface LatchedRow {
  id: string;
  session_date: string;
  patient_id: string;
  appointment_id: string | null;
  patient: { full_name: string | null } | null;
  appointment: {
    id: string;
    appointment_date: string;
    appointment_type: string | null;
    visit_type: string | null;
    status: string | null;
    doctor_id: string | null;
  } | null;
}

interface Props {
  /** Limit alerts to this clinic. Omit for super-admin global view. */
  clinicId?: string | null;
}

const istDate = (iso: string) => {
  const d = new Date(new Date(iso).getTime() + 5.5 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
};

export const LatchedScanAlertsCard = ({ clinicId }: Props) => {
  const [rows, setRows] = useState<LatchedRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [splittingId, setSplittingId] = useState<string | null>(null);
  const [bulkSplitting, setBulkSplitting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const allSelected = useMemo(() => rows.length > 0 && selected.size === rows.length, [rows, selected]);
  const toggleOne = (id: string) => setSelected((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)));

  const load = useCallback(async () => {
    setLoading(true);
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    let q = supabase
      .from('patient_scan_sessions')
      .select(`
        id, session_date, patient_id, appointment_id,
        patient:profiles!patient_scan_sessions_patient_id_fkey(full_name),
        appointment:appointments!patient_scan_sessions_appointment_id_fkey(id, appointment_date, appointment_type, visit_type, status, doctor_id)
      `)
      .eq('appointment_latched', true)
      .gte('session_date', since)
      .order('session_date', { ascending: false })
      .limit(50);
    if (clinicId) q = q.eq('clinic_id', clinicId);
    const { data, error } = await q;
    if (error) {
      toast.error(`Failed to load latched-scan alerts: ${error.message}`);
      setRows([]);
    } else {
      setRows((data ?? []) as unknown as LatchedRow[]);
      setSelected(new Set());
    }
    setLoading(false);
  }, [clinicId]);

  useEffect(() => { load(); }, [load]);

  const splitOne = async (sessionId: string) => {
    if (!confirm('Create a new walk-in scan appointment for this session and unlink it from the current appointment?')) return;
    setSplittingId(sessionId);
    try {
      const params = new URLSearchParams({
        dry_run: 'false',
        split_mislinked: 'true',
        session_ids: sessionId,
      });
      if (clinicId) params.set('clinic_id', clinicId);
      const { data: json } = await supabase.functions.invoke('backfill-scan-appointments', {
        body: { dry_run: false, split_mislinked: true, session_ids: sessionId, clinic_id: clinicId },
      });
      if (json?.ok && (json?.counts?.split ?? 0) > 0) {
        toast.success('Session split into a new walk-in appointment.');
        setRows((rs) => rs.filter((r) => r.id !== sessionId));
      } else if (json?.ok) {
        toast.message('No change applied.', { description: json?.counts?.errors ? 'See edge logs.' : 'Already correctly linked.' });
        load();
      } else {
        toast.error(json?.error ?? 'Split failed');
      }
    } catch (e: any) {
      toast.error(e?.message ?? 'Split failed');
    } finally {
      setSplittingId(null);
    }
  };

  const splitMany = async () => {
    const ids = Array.from(selected);
    if (ids.length === 0) return;
    if (!confirm(`Split ${ids.length} selected session${ids.length === 1 ? '' : 's'} into their own walk-in appointment${ids.length === 1 ? '' : 's'}?`)) return;
    setBulkSplitting(true);
    try {
      const params = new URLSearchParams({
        dry_run: 'false',
        split_mislinked: 'true',
        session_ids: ids.join(','),
      });
      if (clinicId) params.set('clinic_id', clinicId);
      const { data: json } = await supabase.functions.invoke('backfill-scan-appointments', {
        body: { dry_run: false, split_mislinked: true, session_ids: ids.join(','), clinic_id: clinicId },
      });
      const splitN = json?.counts?.split ?? 0;
      if (json?.ok && splitN > 0) {
        toast.success(`Split ${splitN} session${splitN === 1 ? '' : 's'} into new walk-in appointment${splitN === 1 ? '' : 's'}.`);
        setRows((rs) => rs.filter((r) => !selected.has(r.id)));
        setSelected(new Set());
      } else if (json?.ok) {
        toast.message('No sessions were split.', { description: 'They may already be correctly linked.' });
        load();
      } else {
        toast.error(json?.error ?? 'Bulk split failed');
      }
    } catch (e: any) {
      toast.error(e?.message ?? 'Bulk split failed');
    } finally {
      setBulkSplitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-scoring-poor" />
              Latched scan alerts
              {rows.length > 0 && (
                <Badge variant="destructive" className="ml-2">{rows.length}</Badge>
              )}
            </CardTitle>
            <CardDescription>
              Kiosk scan sessions in the last 30 days that reused an existing appointment instead of creating their own walk-in.
              Select the rows you want to fix and split them into their own appointment so reports and billing stay clean.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={splitMany}
              disabled={selected.size === 0 || bulkSplitting}
            >
              {bulkSplitting ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Scissors className="h-3.5 w-3.5 mr-1" />}
              Split selected{selected.size > 0 ? ` (${selected.size})` : ''}
            </Button>
            <Button variant="ghost" size="sm" onClick={load} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <div className="text-sm text-muted-foreground p-6 text-center border rounded-lg">
            {loading ? 'Loading…' : 'No latched scan sessions — every recent kiosk scan has its own appointment.'}
          </div>
        ) : (
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-muted">
                <tr>
                  <th className="p-2 w-8">
                    <Checkbox
                      checked={allSelected}
                      onCheckedChange={toggleAll}
                      aria-label="Select all latched sessions"
                    />
                  </th>
                  <th className="text-left p-2">Patient</th>
                  <th className="text-left p-2">Scan time</th>
                  <th className="text-left p-2">Latched onto</th>
                  <th className="text-right p-2">Gap</th>
                  <th className="p-2"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const sessionWhen = new Date(r.session_date);
                  const apptWhen = r.appointment ? new Date(r.appointment.appointment_date) : null;
                  const gapMin = apptWhen ? Math.round(Math.abs(apptWhen.getTime() - sessionWhen.getTime()) / 60000) : null;
                  const sameDay = apptWhen ? istDate(r.appointment!.appointment_date) === istDate(r.session_date) : true;
                  const apptType = (r.appointment?.appointment_type ?? '').toLowerCase();
                  const wrongType = !!r.appointment && apptType !== 'scan' && apptType !== 'consultation';
                  const flagged = !sameDay || wrongType;
                  return (
                    <tr key={r.id} className={`border-t ${flagged ? 'bg-scoring-poor/5' : ''}`}>
                      <td className="p-2 align-middle">
                        <Checkbox
                          checked={selected.has(r.id)}
                          onCheckedChange={() => toggleOne(r.id)}
                          aria-label={`Select session ${r.id}`}
                        />
                      </td>
                      <td className="p-2">{r.patient?.full_name ?? <span className="text-muted-foreground">Unknown</span>}</td>
                      <td className="p-2">
                        <div>{sessionWhen.toLocaleString()}</div>
                        <div className="text-[10px] text-muted-foreground">{formatDistanceToNow(sessionWhen, { addSuffix: true })}</div>
                      </td>
                      <td className="p-2">
                        {r.appointment ? (
                          <div>
                            <div>
                              <span className={wrongType ? 'text-scoring-poor font-medium' : ''}>
                                {r.appointment.appointment_type ?? 'unknown'}
                              </span>
                              {r.appointment.visit_type ? (
                                <span className="text-muted-foreground"> · {r.appointment.visit_type}</span>
                              ) : null}
                              {r.appointment.status ? (
                                <span className="text-muted-foreground"> · {r.appointment.status}</span>
                              ) : null}
                            </div>
                            <div className={`text-[10px] ${sameDay ? 'text-muted-foreground' : 'text-scoring-poor'}`}>
                              {apptWhen!.toLocaleString()}
                              {!sameDay ? ' · different day' : ''}
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">missing</span>
                        )}
                      </td>
                      <td className={`p-2 text-right ${gapMin !== null && gapMin > 30 ? 'text-scoring-poor' : 'text-muted-foreground'}`}>
                        {gapMin !== null ? `${gapMin}m` : '—'}
                      </td>
                      <td className="p-2 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => splitOne(r.id)}
                          disabled={splittingId === r.id}
                        >
                          {splittingId === r.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <><Scissors className="h-3 w-3 mr-1" /> Split</>
                          )}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
