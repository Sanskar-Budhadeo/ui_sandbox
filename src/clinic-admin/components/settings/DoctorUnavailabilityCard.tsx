import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { loadClinicDoctors } from '@/lib/clinicDoctors';
import { useClinicSettingsPermission } from '@/clinic-admin/hooks/useClinicSettingsPermission';
import { useTrainingWorkflowSettings } from '@/hooks/useTrainingWorkflowSettings';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Calendar } from '@/components/ui/calendar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel } from '@/components/ui/alert-dialog';
import { Send, Save, Loader2, Trash2, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { absenceMessage } from '@/lib/supabase-shared/rules';

export function DoctorUnavailabilityCard({ clinicId }: { clinicId: string }) {
  const qc = useQueryClient();
  const { canEdit } = useClinicSettingsPermission(clinicId);
  const { settings } = useTrainingWorkflowSettings(clinicId);
  const [doctorId, setDoctorId] = useState('');
  const [dates, setDates] = useState<Date[]>([]);
  const [busy, setBusy] = useState(false);
  const [notify, setNotify] = useState<{ id: string; name: string; date: string } | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const history = useQuery({ queryKey: ['schedule-notification-history', clinicId], enabled: showHistory, queryFn: async () => {
    const { data, error } = await supabase.from('patient_schedule_notifications').select('id,message,status,error,created_at').eq('clinic_id', clinicId).order('created_at', { ascending: false }).limit(25);
    if (error) throw error;
    return data || [];
  }});
  const doctors = useQuery({ queryKey: ['absence-doctors', clinicId], queryFn: () => loadClinicDoctors(clinicId) });
  const absences = useQuery({ queryKey: ['doctor-absence-dates', clinicId], queryFn: async () => {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const { data, error } = await supabase.from('roster_exceptions').select('id,staff_id,exception_date,reason').eq('clinic_id', clinicId).eq('staff_type', 'doctor').eq('exception_type', 'leave').gte('exception_date', today).order('exception_date').limit(200);
    if (error) throw error;
    return data || [];
  }});
  const save = async () => {
    if (!canEdit || !doctorId || !dates.length) return;
    setBusy(true);
    try {
      for (const date of dates) {
        const { error } = await supabase.rpc('save_doctor_consultation_absence' as any, { p_clinic_id: clinicId, p_doctor_user_id: doctorId, p_date: format(date, 'yyyy-MM-dd'), p_reason: 'Consultation unavailable' });
        if (error) throw error;
      }
      setDates([]);
      toast.success('Doctor absence dates saved');
      await qc.invalidateQueries({ queryKey: ['doctor-absence-dates', clinicId] });
      await qc.invalidateQueries({ queryKey: ['roster-exceptions'] });
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Could not save all dates; reload and review'); }
    finally { setBusy(false); }
  };
  const send = async () => {
    if (!notify || !canEdit) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke('schedule-patient-notification', { body: { action: 'unavailability', exception_id: notify.id } });
      if (error || data?.error) throw error || new Error(data.error);
      const sent = (data.results || []).filter((r: { sent: boolean }) => r.sent).length;
      if (data.sent) toast.success(`${sent} consultation notifications sent`);
      else toast.warning(`${sent} notifications sent. ${data.reason || 'Check delivery logs.'}`);
      setNotify(null);
      await qc.invalidateQueries({ queryKey: ['schedule-notification-history', clinicId] });
    } catch { toast.error('Delivery not confirmed. Check logs before sending again.'); }
    finally { setBusy(false); }
  };
  const remove = async (id: string) => {
    if (!canEdit) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc('remove_doctor_consultation_absence' as any, { p_clinic_id: clinicId, p_exception_id: id });
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ['doctor-absence-dates', clinicId] });
      await qc.invalidateQueries({ queryKey: ['roster-exceptions'] });
      toast.success('Absence date removed');
    } catch { toast.error('Could not remove absence'); } finally { setBusy(false); }
  };
  return <section className="space-y-4 py-4">
    <h2 className="font-semibold">Doctor Consultation Unavailability</h2>
    <div className="space-y-2"><Label>Doctor</Label><Select value={doctorId} onValueChange={setDoctorId} disabled={!canEdit || busy}><SelectTrigger><SelectValue placeholder="Select doctor" /></SelectTrigger><SelectContent>{(doctors.data || []).map(d => <SelectItem key={d.id} value={d.user_id}>{d.full_name}</SelectItem>)}</SelectContent></Select></div>
    {doctors.error && <p role="alert">Could not load clinic doctors.</p>}
    {canEdit && <><Calendar mode="multiple" selected={dates} onSelect={v => setDates(v || [])} disabled={date => format(date, 'yyyy-MM-dd') < format(new Date(), 'yyyy-MM-dd') || busy} className="w-fit max-w-full" /><Button onClick={save} disabled={busy || !doctorId || !dates.length}><Save className="h-4 w-4 mr-2" />Save {dates.length || ''} Absence Dates</Button></>}
    {absences.isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : absences.error ? <div role="alert"><p>Could not load absence dates.</p><Button variant="outline" onClick={() => absences.refetch()}>Retry</Button></div> : (absences.data || []).map(row => {
      const doctor = doctors.data?.find(d => d.id === row.staff_id || d.user_id === row.staff_id);
      return <div key={row.id} className="flex flex-wrap items-center gap-2 border-b border-border pb-3"><div className="flex-1 min-w-0"><p className="text-sm font-medium">{doctor?.full_name || 'Doctor'}</p><p className="text-xs text-muted-foreground">{row.exception_date}</p></div>{canEdit && <><Button size="sm" variant="outline" disabled={busy || !doctor} onClick={() => setNotify({ id: row.id, name: doctor?.full_name || 'Doctor', date: row.exception_date })}><Send className="h-4 w-4 mr-2" />Notify Patients</Button><Button size="icon" variant="ghost" disabled={busy} aria-label={`Remove absence on ${row.exception_date}`} title="Remove absence date" onClick={() => remove(row.id)}><Trash2 className="h-4 w-4" /></Button></>}</div>;
    })}
    <AlertDialog open={!!notify} onOpenChange={v => { if (!v && !busy) setNotify(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Notify affected consultation patients?</AlertDialogTitle><AlertDialogDescription>{notify ? absenceMessage(settings.doctor_unavailability_message, notify.name, notify.date) : ''}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={e => { e.preventDefault(); void send(); }}>{busy ? 'Sending…' : 'Send WhatsApp Notifications'}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <details onToggle={e => setShowHistory(e.currentTarget.open)}><summary className="cursor-pointer text-sm font-medium">Recent Patient Notifications</summary><div className="space-y-3 pt-3"><Button variant="outline" size="sm" onClick={() => history.refetch()}><RefreshCw className="h-4 w-4 mr-2" />Refresh</Button>{history.isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : history.error ? <p role="alert">Could not load notification history.</p> : !history.data?.length ? <p className="text-sm text-muted-foreground">No notification attempts yet.</p> : history.data.map(row => <div key={row.id} className="border-b border-border pb-2 text-sm"><p className={row.status === 'sent' ? 'text-scoring-excellent' : 'text-muted-foreground'}>{row.status === 'sent' ? 'Accepted by WhatsApp' : row.status} · {new Date(row.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</p><p className="break-words">{row.message}</p>{row.error && <p className="text-destructive text-xs">{row.error}</p>}</div>)}</div></details>
  </section>;
}