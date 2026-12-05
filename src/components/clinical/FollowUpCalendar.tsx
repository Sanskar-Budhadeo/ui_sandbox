import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { addMonths, startOfMonth, endOfMonth, format, parseISO } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { BookingSheet } from '@/components/calendar/BookingSheet';
import { PatientSearchSection } from '@/components/appointments/PatientSearchSection';
import type { Patient } from '@/components/appointments/appointmentSchema';
import { ChevronLeft, ChevronRight, Plus, Flag } from 'lucide-react';
import { toast } from 'sonner';
import { useClinic } from '@/hooks/useClinic';
import { useStaffAuth } from '@/staff/hooks/useStaffAuth';
import { useAuth } from '@/contexts/AuthContext';
import { useLocation } from 'react-router-dom';
import type { TablesUpdate } from '@/integrations/supabase/types';

type Row = { id: string; patient_id: string; full_name: string | null; phone: string | null; due_date: string; branch_id: string | null; assigned_to: string | null; status: string; note: string | null; patient_response: string | null; requested_date: string | null; appointment_id: string | null };
export function FollowUpCalendar({ clinicId }: { clinicId: string }) {
  const qc = useQueryClient();
  const [month, setMonth] = useState(new Date()), [day, setDay] = useState<Date | undefined>(), [branch, setBranch] = useState('all');
  const [booking, setBooking] = useState<Row | null>(null), [add, setAdd] = useState(false), [patient, setPatient] = useState<Patient | null>(null), [due, setDue] = useState(''), [note, setNote] = useState('');
  const [linking, setLinking] = useState<Row | null>(null), [appointment, setAppointment] = useState('');
  const load = useQuery({ queryKey: ['care-followups', clinicId, format(month, 'yyyy-MM'), branch], queryFn: async () => {
    const { data, error } = await supabase.rpc('list_clinic_care', { p_clinic: clinicId, p_from: format(startOfMonth(month), 'yyyy-MM-dd'), p_to: format(endOfMonth(month), 'yyyy-MM-dd'), p_branch: branch === 'all' ? null : branch });
    if (error) throw error;
    return (Array.isArray(data) ? data : []) as unknown as Row[];
  } });
  const branches = useQuery({ queryKey: ['care-branches', clinicId], queryFn: async () => { const { data, error } = await supabase.from('clinic_branches').select('id,branch_name').eq('clinic_id', clinicId).eq('is_active', true); if (error) throw error; return data || []; } });
  const appts = useQuery({ queryKey: ['care-booked-appointments', linking?.id], enabled: !!linking, queryFn: async () => {
    if (!linking) return [];
    const { data, error } = await supabase.from('appointments').select('id,appointment_date,status').eq('clinic_id', clinicId).eq('patient_id', linking.patient_id).is('deleted_at', null).not('status', 'in', '(cancelled,no_show)').gte('appointment_date', new Date().toISOString()).order('appointment_date').limit(50);
    if (error) throw error;
    return data || [];
  } });
  const refresh = () => qc.invalidateQueries({ queryKey: ['care-followups', clinicId] });
  const change = useMutation({ mutationFn: async ({ id, values }: { id: string; values: TablesUpdate<'patient_followups'> }) => { const { error } = await supabase.from('patient_followups').update(values).eq('clinic_id', clinicId).eq('id', id); if (error) throw error; }, onSuccess: () => refresh(), onError: e => toast.error(e.message) });
  const create = useMutation({ mutationFn: async () => {
    if (!patient || !due) throw new Error('Choose a patient and date');
    const { data: auth } = await supabase.auth.getUser();
    const { error } = await supabase.from('patient_followups').insert({ clinic_id: clinicId, patient_id: patient.id, branch_id: branch === 'all' ? null : branch, due_date: due, note, source: 'manual', created_by: auth.user?.id });
    if (error) throw error;
  }, onSuccess: () => { refresh(); setAdd(false); setPatient(null); setNote(''); toast.success('Follow-up added'); }, onError: e => toast.error(e.message) });
  const link = useMutation({ mutationFn: async () => { if (!linking || !appointment) throw new Error('Choose the booked appointment'); const { error } = await supabase.rpc('link_care_followup', { p_followup: linking.id, p_appointment: appointment }); if (error) throw error; }, onSuccess: () => { refresh(); setLinking(null); toast.success('Follow-up moved to appointment calendar'); }, onError: e => toast.error(e.message) });
  const rows = (load.data || []).filter(r => !day || r.due_date === format(day, 'yyyy-MM-dd'));
  return <section className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-xl font-semibold">Follow-up Calendar</h1><div className="flex flex-wrap items-center gap-2"><Select value={branch} onValueChange={setBranch}><SelectTrigger className="w-44"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All branches</SelectItem>{branches.data?.map(b => <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>)}</SelectContent></Select><Button onClick={() => { setDue(format(day || new Date(), 'yyyy-MM-dd')); setAdd(true); }}><Plus className="mr-2 h-4 w-4" />Add follow-up</Button></div></div>
    <div className="flex items-center gap-3"><Button size="icon" variant="outline" aria-label="Previous month" onClick={() => { setMonth(addMonths(month, -1)); setDay(undefined); }}><ChevronLeft className="h-4 w-4" /></Button><h2 className="min-w-36 text-center font-medium">{format(month, 'MMMM yyyy')}</h2><Button size="icon" variant="outline" aria-label="Next month" onClick={() => { setMonth(addMonths(month, 1)); setDay(undefined); }}><ChevronRight className="h-4 w-4" /></Button><Button variant="ghost" onClick={() => setDay(undefined)}>Whole month</Button></div>
    <div className="grid items-start gap-6 lg:grid-cols-[300px_1fr]"><Calendar mode="single" month={month} onMonthChange={setMonth} selected={day} onSelect={setDay} modifiers={{ followup: (load.data || []).filter(r => r.status === 'pending').map(r => parseISO(r.due_date)) }} modifiersClassNames={{ followup: 'font-bold text-primary underline' }} className="w-fit border rounded-md" />
    <div className="space-y-3">{load.isLoading && <p>Loading…</p>}{load.error && <div role="alert">{load.error.message}<Button variant="outline" onClick={() => load.refetch()}>Retry</Button></div>}{!load.isLoading && !load.error && !rows.length && <p className="text-muted-foreground">No follow-ups for this period.</p>}{rows.map(r => <article key={r.id} className="space-y-3 rounded-md border p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">{r.full_name || 'Patient'}</h3><p className="text-sm text-muted-foreground">{format(parseISO(r.due_date), 'dd MMM yyyy')} · {r.phone}</p></div><Badge variant="outline">{r.status}</Badge></div>{r.patient_response && <p className="flex items-center gap-2 text-sm text-scoring-excellent"><Flag className="h-4 w-4" />{r.patient_response === 'confirm' ? 'Patient confirmed · time to be arranged' : `Reschedule requested: ${r.requested_date}`}</p>}{r.note && <p className="text-sm">{r.note}</p>}{r.status === 'pending' && <div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => setBooking(r)}>Book appointment</Button><Button size="sm" variant="outline" onClick={() => { setAppointment(''); setLinking(r); }}>Link existing appointment</Button>{r.requested_date && <Button size="sm" variant="outline" disabled={change.isPending} onClick={() => change.mutate({ id: r.id, values: { due_date: r.requested_date } })}>Accept requested date</Button>}<Button size="sm" variant="ghost" disabled={change.isPending} onClick={() => change.mutate({ id: r.id, values: { status: 'done', completed_at: new Date().toISOString(), outcome: 'Follow-up completed' } })}>Done</Button></div>}</article>)}</div></div>
    {booking && <BookingSheet open onOpenChange={open => { if (!open) setBooking(null); }} selectedDate={parseISO(booking.requested_date || booking.due_date)} clinicId={clinicId} branchId={booking.branch_id || undefined} doctorId={booking.assigned_to || undefined} preselectedPatient={{ id: booking.patient_id, full_name: booking.full_name, phone: booking.phone }} onAppointmentCreated={async ids => { const id = ids[0]; if (!id) return; const { error } = await supabase.rpc('link_care_followup', { p_followup: booking.id, p_appointment: id }); if (error) { toast.error('Appointment booked, but follow-up linking failed. Use Link existing appointment.'); return; } refresh(); }} onBookingComplete={() => { refresh(); qc.invalidateQueries({ queryKey: ['appointments'] }); }} />}
    <Dialog open={add} onOpenChange={setAdd}><DialogContent><DialogHeader><DialogTitle>Add follow-up</DialogTitle></DialogHeader><PatientSearchSection clinicId={clinicId} selectedPatient={patient} onPatientSelect={setPatient} /><Label htmlFor="followup-date">Due date</Label><Input id="followup-date" type="date" value={due} onChange={e => setDue(e.target.value)} /><Label htmlFor="followup-note">Notes</Label><Textarea id="followup-note" value={note} onChange={e => setNote(e.target.value)} /><Button disabled={!patient || !due || create.isPending} onClick={() => create.mutate()}>Save follow-up</Button></DialogContent></Dialog>
    <Dialog open={!!linking} onOpenChange={open => { if (!open) setLinking(null); }}><DialogContent><DialogHeader><DialogTitle>Link booked appointment</DialogTitle></DialogHeader>{appts.error ? <p role="alert">{appts.error.message}</p> : <Select value={appointment} onValueChange={setAppointment}><SelectTrigger><SelectValue placeholder={appts.isLoading ? 'Loading…' : 'Choose appointment'} /></SelectTrigger><SelectContent>{appts.data?.map(a => <SelectItem key={a.id} value={a.id}>{format(parseISO(a.appointment_date), 'dd MMM yyyy HH:mm')} · {a.status}</SelectItem>)}</SelectContent></Select>}<Button disabled={!appointment || link.isPending} onClick={() => link.mutate()}>Move to appointment calendar</Button></DialogContent></Dialog>
  </section>;
}
export default function CareFollowUpPage() {
  const { clinic } = useClinic();
  const { staffProfile } = useStaffAuth();
  const { user } = useAuth();
  const location = useLocation();
  const clinicId = location.pathname.startsWith('/staff/') ? staffProfile?.clinic_id : clinic?.id;
  return user && clinicId ? <FollowUpCalendar key={clinicId} clinicId={clinicId} /> : <p className="text-muted-foreground">Loading clinic…</p>;
}