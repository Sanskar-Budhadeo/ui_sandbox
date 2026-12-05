import React, { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { loadClinicDoctors } from '@/lib/clinicDoctors';
import { buildEditedStart } from '@/lib/appointments/editTime';
import type { SchedulerAppointment } from './types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointment: SchedulerAppointment | null;
  clinicId?: string | null;
  onSuccess: () => void;
}

export const EditAppointmentDialog: React.FC<Props> = ({ open, onOpenChange, appointment, clinicId, onSuccess }) => {
  const [doctors, setDoctors] = useState<{ id: string; full_name: string }[]>([]);
  const [procedures, setProcedures] = useState<{ id: string; procedure_name: string; duration_minutes: number }[]>([]);
  const [doctorId, setDoctorId] = useState('');
  const [procedureId, setProcedureId] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !appointment) return;
    setDoctorId(appointment.providerId || '');
    setProcedureId(appointment.procedureId || '');
    setDate(format(appointment.startTime, 'yyyy-MM-dd'));
    setTime(format(appointment.startTime, 'HH:mm'));
    if (!clinicId) return;
    loadClinicDoctors(clinicId).then(setDoctors).catch(() => setDoctors([]));
    supabase.from('clinic_procedures').select('id, procedure_name, duration_minutes')
      .eq('clinic_id', clinicId).eq('is_active', true).order('procedure_name').limit(1000)
      .then(({ data }) => setProcedures((data as any) || []));
  }, [open, appointment, clinicId]);

  if (!appointment) return null;
  const locked = appointment.status === 'completed' || appointment.paymentStatus === 'paid';

  const save = async () => {
    const start = buildEditedStart(date, time);
    if (!start) { toast.error('Choose a valid time that is not in the past'); return; }
    const proc = procedures.find(p => p.id === procedureId);
    const duration = proc?.duration_minutes || appointment.durationMinutes || 30;
    const end = new Date(start.getTime() + duration * 60000);
    setSaving(true);
    try {
      const { data: clashes } = await supabase.from('appointments').select('id, appointment_date, duration_minutes')
        .eq('doctor_id', doctorId).neq('id', appointment.id)
        .not('status', 'in', '(cancelled,no_show)')
        .gte('appointment_date', new Date(start.getTime() - 8 * 3600000).toISOString())
        .lt('appointment_date', end.toISOString());
      const overlap = (clashes || []).some((c: any) => {
        const s = new Date(c.appointment_date).getTime();
        return s + (c.duration_minutes || 30) * 60000 > start.getTime();
      });
      if (overlap && !window.confirm('This doctor already has a booking at this time. Save anyway?')) { setSaving(false); return; }
      const update: any = { doctor_id: doctorId, appointment_date: start.toISOString(), duration_minutes: duration };
      if (procedureId && procedureId !== appointment.procedureId) update.procedure_id = procedureId;
      let { error } = await supabase.from('appointments').update(update).eq('id', appointment.id);
      if (error && /Room already (booked|reserved)/i.test(error.message || '') &&
          window.confirm('This room is already booked at this time. Book anyway with overlap?')) {
        ({ error } = await supabase.from('appointments').update({ ...update, room_overlap_confirmed: true }).eq('id', appointment.id));
      }
      if (error) throw error;
      const docName = doctors.find(d => d.id === doctorId)?.full_name;
      await supabase.from('appointment_logs').insert({
        appointment_id: appointment.id,
        action: 'edit_appointment',
        action_details: `Edited: ${format(start, 'dd MMM h:mm a')}${docName ? `, doctor ${docName}` : ''}${proc ? `, service ${proc.procedure_name}` : ''}`,
      });
      toast.success('Appointment updated');
      onOpenChange(false);
      onSuccess();
    } catch (e: any) {
      toast.error(e?.message || 'Could not update appointment');
    } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Edit appointment — {appointment.patientName}</DialogTitle></DialogHeader>
        {locked ? (
          <p className="text-sm text-muted-foreground">Completed or paid visits can't be edited.</p>
        ) : (
          <div className="space-y-3">
            <div className="space-y-1"><Label>Doctor</Label>
              <Select value={doctorId} onValueChange={setDoctorId}>
                <SelectTrigger className="h-10"><SelectValue placeholder="Select doctor" /></SelectTrigger>
                <SelectContent className="z-popup">{doctors.map(d => <SelectItem key={d.id} value={d.id}>{d.full_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1"><Label>Procedure</Label>
              <Select value={procedureId} onValueChange={setProcedureId}>
                <SelectTrigger className="h-10"><SelectValue placeholder={appointment.serviceName || 'Select procedure'} /></SelectTrigger>
                <SelectContent className="z-popup max-h-72">{procedures.map(p => <SelectItem key={p.id} value={p.id}>{p.procedure_name} ({p.duration_minutes}m)</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1"><Label>Date</Label><Input type="date" className="h-10" value={date} onChange={e => setDate(e.target.value)} /></div>
              <div className="space-y-1"><Label>Time (any)</Label><Input type="time" step={60} className="h-10" value={time} onChange={e => setTime(e.target.value)} /></div>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          {!locked && <Button onClick={save} disabled={saving || !doctorId}>{saving ? 'Saving…' : 'Save changes'}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
