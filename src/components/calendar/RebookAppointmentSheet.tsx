import { isBlockedInternalBookingTime, getClinicNow } from '@/lib/appointments/internalBookingTime';
import { sendBookingConfirmation } from '@/lib/booking/sendBookingConfirmation';
import { sendRescheduleNotification } from '@/lib/booking/scheduleNotification';
import { useTrainingWorkflowSettings } from '@/hooks/useTrainingWorkflowSettings';
import { Checkbox } from '@/components/ui/checkbox';
import React, { useState, useEffect, useRef } from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Calendar } from '@/components/ui/calendar';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format, addDays, startOfDay } from 'date-fns';
import { CalendarDays, Clock, User, ChevronDown, CheckCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SchedulerAppointment } from './types';
import { rebookAppointment } from '@/lib/rebookAppointment';
import { moveCalendarAppointment } from '@/lib/calendarMove';
import { loadClinicDoctors } from '@/lib/clinicDoctors';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { fetchAllRows } from '@/lib/supabase/fetchAllRows';
import { planCalendarShift, type ShiftMove } from '@/lib/calendarShift';
import { availableRebookingSlots, isPastRebookingDay, nextRebookingTime } from '@/lib/rebookingSlots';
import { parseManualTime } from '@/lib/booking/parseManualTime';

interface RebookAppointmentSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointment: SchedulerAppointment | null;
  onSuccess: () => void;
  mode?: 'rebook' | 'shuffle' | 'move';
}

interface TimeSlot {
  time: string;
  available: boolean;
  occupied?: boolean;
}

export const RebookAppointmentSheet: React.FC<RebookAppointmentSheetProps> = ({
  open,
  onOpenChange,
  appointment,
  onSuccess,
  mode = 'rebook',
}) => {
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [customTimeInput, setCustomTimeInput] = useState<string>('');
  useEffect(() => {
    setCustomTimeInput(selectedTime);
  }, [selectedTime]);
  const commitRebookManualTime = (raw: string) => {
    const trimmed = raw.trim();
    setShiftMoves([]);
    if (!trimmed) {
      setSelectedTime('');
      return;
    }
    const parsed = parseManualTime(trimmed);
    if (!parsed) {
      toast.error('Enter a valid time (e.g. 12:45 PM or 14:30)');
      setCustomTimeInput(selectedTime);
      return;
    }
    if (selectedDate) {
      const dt = new Date(`${format(selectedDate, 'yyyy-MM-dd')}T${parsed}:00`);
      if (isBlockedInternalBookingTime(selectedDate, parsed)) {
        toast.error('Cannot book an appointment in the past. Please select an upcoming time.');
        setSelectedTime('');
        setCustomTimeInput('');
        return;
      }
    }
    setSelectedTime(parsed);
  };
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
  const [occupiedRanges, setOccupiedRanges] = useState<{ startMs: number; endMs: number }[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const slotRequest = useRef(0);
  const [providerId, setProviderId] = useState('');
  const [doctors, setDoctors] = useState<Awaited<ReturnType<typeof loadClinicDoctors>>>([]);
  const [shiftMoves, setShiftMoves] = useState<ShiftMove[]>([]);
  const [shiftClinic, setShiftClinic] = useState('');
  const [appointmentClinic, setAppointmentClinic] = useState('');
  const { settings: workflowSettings, isLoading: workflowLoading, error: workflowError } = useTrainingWorkflowSettings(appointmentClinic);
  const [notifyPatient, setNotifyPatient] = useState(false);
  useEffect(() => { if (open) setNotifyPatient(!!appointmentClinic && !workflowLoading && !workflowError && workflowSettings.notify_patient_on_reschedule); }, [open, appointmentClinic, workflowLoading, workflowError, workflowSettings.notify_patient_on_reschedule]);

  // Default to 7 days ahead (configurable rebooking frequency)
  const defaultDate = addDays(new Date(), 7);

  useEffect(() => {
    if (open) {
      setSelectedDate(mode === 'shuffle' && appointment ? new Date(appointment.startTime) : mode === 'move' ? new Date() : defaultDate);
      setSelectedTime('');
      setProviderId(appointment?.providerId ?? '');
    }
  }, [open, mode, appointment?.id]);

  useEffect(() => {
    if (open && selectedDate && appointment) {
      generateTimeSlots();
    }
    return () => { slotRequest.current += 1; };
  }, [open, selectedDate, appointment, providerId, mode]);

  const generateTimeSlots = async () => {
    if (!selectedDate || !appointment) return;
    const request = ++slotRequest.current;
    setLoading(true);
    setSelectedTime('');
    setTimeSlots([]);
    setShiftMoves([]);
    try {
      const weekday = selectedDate.getDay();
      let openM = 9 * 60; // 09:00 default
      let closeM = 18 * 60; // Same fallback as the server's hours guard
      let isSplit = false;
      let shift1CloseM = 14 * 60;
      let shift2OpenM = 17 * 60;
      let isClosed = false;

      // Query branch_business_hours or clinic operating schedule
      const { data: srcAppt, error: sourceError } = await supabase
          .from('appointments')
          .select('branch_id, clinic_id, duration_minutes, resource_id')
          .eq('id', appointment.id)
          .maybeSingle();
      if (sourceError) throw sourceError;
      if (!srcAppt?.clinic_id) throw new Error('Appointment clinic is unavailable');
      setAppointmentClinic(srcAppt.clinic_id);
      const branchId = srcAppt.branch_id;
      const selectedProvider = mode === 'rebook' ? appointment.providerId : providerId || appointment.providerId;
      const roster = await loadClinicDoctors(srcAppt.clinic_id);
      if (request !== slotRequest.current) return;
      setDoctors(roster);
      const doctor = roster.find(d => d.user_id === selectedProvider);
      if (!doctor) throw new Error('Doctor is unavailable in this clinic');
      const { data: schedules, error: scheduleError } = await supabase.from('doctor_branch_schedules').select('branch_id,day_of_week,start_time,end_time,effective_from,effective_until').eq('clinic_id', srcAppt.clinic_id).eq('doctor_id', doctor.id).eq('is_active', true);
      if (scheduleError) throw scheduleError;
      const dayKey = format(selectedDate, 'yyyy-MM-dd');
      const todaySchedules = (schedules ?? []).filter(s => s.day_of_week === weekday && (!s.branch_id || s.branch_id === branchId) && (!s.effective_from || s.effective_from <= dayKey) && (!s.effective_until || s.effective_until >= dayKey));

      if (branchId) {
        const { data: hoursData, error: hoursError } = await supabase
          .from('branch_business_hours')
          .select('open_time, close_time, is_closed, operating_mode, shift2_open_time, shift2_close_time')
          .eq('branch_id', branchId)
          .eq('weekday', weekday)
          .maybeSingle();
        if (hoursError) throw hoursError;

        if (hoursData) {
          if (hoursData.is_closed) {
            isClosed = true;
          } else {
            if (hoursData.open_time) {
              const [h, m] = hoursData.open_time.split(':').map(Number);
              if (!Number.isNaN(h) && !Number.isNaN(m)) openM = h * 60 + m;
            }
            if (hoursData.close_time) {
              const [h, m] = hoursData.close_time.split(':').map(Number);
              if (!Number.isNaN(h) && !Number.isNaN(m)) closeM = h * 60 + m;
            }
            const isShiftsMode = hoursData.operating_mode === 'shifts' || hoursData.operating_mode === 'split';
            if (isShiftsMode && hoursData.shift2_open_time && hoursData.shift2_close_time) {
              isSplit = true;
              shift1CloseM = closeM;
              const [s2Oh, s2Om] = hoursData.shift2_open_time.split(':').map(Number);
              if (!Number.isNaN(s2Oh) && !Number.isNaN(s2Om)) shift2OpenM = s2Oh * 60 + s2Om;
              const [s2Ch, s2Cm] = hoursData.shift2_close_time.split(':').map(Number);
              if (!Number.isNaN(s2Ch) && !Number.isNaN(s2Cm)) closeM = s2Ch * 60 + s2Cm;
            }
          }
        }
      }

      if (isClosed) {
        return;
      }

      // Generate time slots adhering to operating window and breaks
      const slots: TimeSlot[] = [];
      const now = Date.now();
      for (let m = openM; m < closeM; m += mode === 'rebook' ? 30 : 15) {
        if ((schedules ?? []).length && !todaySchedules.some(s => {
          const [sh, sm] = s.start_time.split(':').map(Number);
          const [eh, em] = s.end_time.split(':').map(Number);
          return m >= sh * 60 + sm && m + (srcAppt.duration_minutes || 30) <= eh * 60 + em;
        })) continue;
        if (m + (srcAppt.duration_minutes || 30) > closeM || (isSplit && m < shift1CloseM && m + (srcAppt.duration_minutes || 30) > shift1CloseM)) continue;
        if (isSplit && m >= shift1CloseM && m < shift2OpenM) {
          continue; // break interval between shifts
        }
        const hour = Math.floor(m / 60);
        const minute = m % 60;
        const time = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
        const slotDate = new Date(selectedDate);
        slotDate.setHours(hour, minute, 0, 0);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const selDay = new Date(selectedDate);
        selDay.setHours(0, 0, 0, 0);
        const isToday = selDay.getTime() === today.getTime();
        const isPast = !isToday && slotDate.getTime() <= now;
        slots.push({ time, available: !isPast });
      }

      // Check for conflicts with existing appointments
      let conflictQuery = supabase
        .from('appointments')
        .select('appointment_date, duration_minutes')
        .eq('clinic_id', srcAppt.clinic_id)
        .gte('appointment_date', startOfDay(selectedDate).toISOString())
        .lt('appointment_date', addDays(startOfDay(selectedDate), 1).toISOString())
        .is('deleted_at', null)
        .not('status', 'in', '(cancelled,rescheduled,dropped,voided,no_show)');
      conflictQuery = srcAppt.resource_id ? conflictQuery.or(`doctor_id.eq.${selectedProvider},resource_id.eq.${srcAppt.resource_id}`) : conflictQuery.eq('doctor_id', selectedProvider);
      if (mode !== 'rebook') conflictQuery = conflictQuery.neq('id', appointment.id);
      const { data: existingAppts, error: conflictsError } = await fetchAllRows(conflictQuery.order('id'));
      if (conflictsError) throw conflictsError;
      const roomConflicts: { appointment_date: string; duration_minutes: number }[] = [];
      if (srcAppt.resource_id) {
        let roomQuery = supabase.from('resource_bookings').select('booking_date,start_time,end_time').eq('clinic_id', srcAppt.clinic_id).eq('resource_id', srcAppt.resource_id).eq('booking_date', format(selectedDate, 'yyyy-MM-dd')).not('status', 'in', '(cancelled,dropped,voided)');
        if (mode !== 'rebook') roomQuery = roomQuery.or(`appointment_id.neq.${appointment.id},appointment_id.is.null`);
        const { data: roomRows, error: roomError } = await fetchAllRows(roomQuery.order('id'));
        if (roomError) throw roomError;
        for (const r of roomRows ?? []) {
          const start = new Date(`${r.booking_date}T${r.start_time}`);
          const end = new Date(`${r.booking_date}T${r.end_time}`);
          roomConflicts.push({ appointment_date: start.toISOString(), duration_minutes: (end.getTime() - start.getTime()) / 60000 });
        }
      }
      if (request !== slotRequest.current) return;
      const allConflicts = [...(existingAppts ?? []), ...roomConflicts];
      setOccupiedRanges(
        allConflicts.map((c: any) => {
          const startMs = new Date(c.appointment_date).getTime();
          const endMs = startMs + (Number(c.duration_minutes) || 30) * 60000;
          return { startMs, endMs };
        })
      );
      const available = availableRebookingSlots(selectedDate, slots, allConflicts, srcAppt.duration_minutes || 30, getClinicNow(), false);
      setTimeSlots(available);
      setSelectedTime(nextRebookingTime(available.filter(slot => !isBlockedInternalBookingTime(selectedDate, slot.time))));
    } catch (error) {
      console.error('Error generating time slots:', error);
      if (request === slotRequest.current) toast.error('Could not load available times. Please select the date again.');
    } finally {
      if (request === slotRequest.current) setLoading(false);
    }
  };

  const previewShift = async (time: string) => {
    if (!appointment || !selectedDate || mode !== 'shuffle') return;
    setLoading(true); setShiftMoves([]);
    try {
      const { data: source, error } = await supabase.from('appointments').select('id,clinic_id,appointment_date,duration_minutes,status,is_locked,doctor_id,resource_id').eq('id', appointment.id).maybeSingle();
      if (error) throw error;
      if (!source?.clinic_id) throw new Error('Clinic unavailable');
      const target = new Date(`${format(selectedDate,'yyyy-MM-dd')}T${time}:00`);
      const { data: bookings, error: conflictsError } = await fetchAllRows(supabase.from('appointments').select('id,appointment_date,duration_minutes,status,is_locked,doctor_id,resource_id').eq('clinic_id',source.clinic_id).is('deleted_at',null).not('status','in','(cancelled,rescheduled,dropped,voided,no_show)').gte('appointment_date',startOfDay(selectedDate).toISOString()).lt('appointment_date',addDays(startOfDay(selectedDate),1).toISOString()).order('id'));
      if (conflictsError) throw conflictsError;
      const sameResource = (bookings ?? []).filter(b => b.doctor_id === (providerId || source.doctor_id) || (source.resource_id && b.resource_id === source.resource_id));
      const lastSlot = timeSlots[timeSlots.length-1]?.time;
      if (!lastSlot) throw new Error('No opening hours available');
      const closing = new Date(`${format(selectedDate,'yyyy-MM-dd')}T${lastSlot}:00`);
      closing.setMinutes(closing.getMinutes()+(source.duration_minutes || 30));
      const moves = planCalendarShift({...source,doctor_id:providerId || source.doctor_id},target,sameResource,closing);
      setShiftClinic(source.clinic_id); setShiftMoves(moves); setSelectedTime(time);
    } catch (e) {
      const reason = e instanceof Error ? e.message : 'Cannot prepare shift';
      // Shift not possible: offer a confirmed double-book at this time instead.
      setSelectedTime(time);
      toast.error(reason, { description: 'You can double-book this time instead.', action: { label: 'Double-book instead', onClick: () => { setShiftMoves([]); setSelectedTime(time); setTimeout(() => document.getElementById('rebook-confirm-btn')?.click(), 0); } } });
    }
    finally { setLoading(false); }
  };

  const handleRebook = async () => {
    const isValidTimeFormat = /^\d{2}:\d{2}$/.test(selectedTime);
    if (!appointment || !selectedDate || !selectedTime || !isValidTimeFormat || loading) {
      toast.error('Please select a date and time');
      return;
    }

    const targetDateTime = new Date(`${format(selectedDate, 'yyyy-MM-dd')}T${selectedTime}:00`);
    if (isBlockedInternalBookingTime(selectedDate, selectedTime)) {
      toast.error('Cannot book an appointment in the past. Please select an upcoming time slot.');
      return;
    }

    const chosen = timeSlots.find(slot => slot.time === selectedTime);
    const startMs = targetDateTime.getTime();
    const endMs = startMs + (appointment.durationMinutes || 30) * 60000;
    const overlapsOccupied = occupiedRanges.some(r => startMs < r.endMs && endMs > r.startMs);
    if (!shiftMoves.length && (chosen?.occupied || overlapsOccupied) && !window.confirm(`${selectedTime} overlaps an existing appointment for ${appointment.providerName}. Book this overlapping appointment anyway?`)) {
      return;
    }

    setSubmitting(true);
    try {
      // Store as a real instant (local clinic time → ISO) so the chosen time is kept.
      const newDateTime = targetDateTime.toISOString();

      if (shiftMoves.length) {
        const { error } = await supabase.rpc('move_clinic_appointments',{p_clinic_id:shiftClinic,p_moves:shiftMoves.map(m=>({...m}))});
        if (error) throw error;
        if (notifyPatient) {
          for (const move of shiftMoves) {
            try { const result = await sendRescheduleNotification(move.appointment_id, move.start_time); if (!result.sent) toast.warning(result.reason || 'Patient notification not confirmed'); }
            catch { toast.warning('Appointments saved; notification not confirmed. Check delivery before resending.'); }
          }
        }
      } else if (mode === 'rebook') {
        const rebookedId = await rebookAppointment(appointment.id, newDateTime, !!chosen?.occupied);
        const isPast = targetDateTime.getTime() <= Date.now();
        if (!isPast) {
          sendBookingConfirmation([rebookedId]);
        }
      } else {
        const { data: source, error } = await supabase.from('appointments').select('clinic_id,appointment_date').eq('id', appointment.id).maybeSingle();
        if (error) throw error;
        if (!source?.clinic_id) throw new Error('Clinic context unavailable');
        // Use the stored start time so tiny display rounding never blocks the move.
        await moveCalendarAppointment(source.clinic_id, appointment.id, source.appointment_date, newDateTime, providerId || appointment.providerId, undefined, !!chosen?.occupied, mode !== 'shuffle');
        if (notifyPatient && source.appointment_date !== newDateTime) {
          try { const result = await sendRescheduleNotification(appointment.id, newDateTime); if (!result.sent) toast.warning(result.reason || 'Patient notification not confirmed'); }
          catch { toast.warning('Appointment saved; notification not confirmed. Check delivery before resending.'); }
        }
      }

      toast.success(mode === 'rebook' ? 'Appointment rebooked successfully' : 'Appointment moved successfully');
      onOpenChange(false);
      onSuccess();
    } catch (error) {
      console.error('Error rebooking appointment:', error);
      toast.error((error as { message?: string })?.message || 'Could not save appointment. Reload available times.');
    } finally {
      setSubmitting(false);
    }
  };


  if (!appointment) return null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-lg flex flex-col h-full">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            {mode === 'shuffle' ? 'Shuffle / Same-Day Reschedule' : mode === 'move' ? 'Reschedule / Move Date' : 'Rebook Appointment'}
          </SheetTitle>
          <SheetDescription>
            {appointment.patientName} · {appointment.providerName}
          </SheetDescription>
        </SheetHeader>

        {/* Scrollable content area */}
        <div className="flex-1 min-h-0 overflow-y-auto space-y-6 py-6">
          {/* Original Appointment Info */}
          <div className="p-4 bg-muted rounded-lg space-y-2">
            <h4 className="font-medium text-sm">Original Appointment</h4>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <User className="h-4 w-4" />
              <span>{appointment.providerName}</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Clock className="h-4 w-4" />
              <span>{format(new Date(appointment.startTime), 'MMM d, yyyy')} at {format(new Date(appointment.startTime), 'h:mm a')}</span>
            </div>
            <div className="flex flex-wrap gap-1 mt-2">
              {(appointment.services ?? []).map((service, idx) => (
                <Badge key={idx} variant="secondary" className="text-xs">
                  {service.name}
                </Badge>
              ))}
            </div>
          </div>

          {/* Date Selection */}
          <div className={cn('space-y-2', mode === 'shuffle' && 'hidden')}>
            <Label>Select New Date</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="w-full justify-start text-left font-normal"
                >
                  <CalendarDays className="mr-2 h-4 w-4" />
                  {selectedDate ? format(selectedDate, 'PPP') : 'Pick a date'}
                  <ChevronDown className="ml-auto h-4 w-4 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={(date) => { setSelectedTime(''); setSelectedDate(date); }}
                  disabled={(date) => isPastRebookingDay(date)}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>

          {/* Time Selection */}
          {mode !== 'rebook' && <div className="space-y-2"><Label>Doctor</Label><Select value={providerId} onValueChange={id => { setSelectedTime(''); setProviderId(id); }}><SelectTrigger><SelectValue placeholder="Select doctor" /></SelectTrigger><SelectContent>{doctors.map(d => <SelectItem key={d.user_id} value={d.user_id}>{d.full_name}</SelectItem>)}</SelectContent></Select></div>}
          <div className="space-y-2">
            <Label>Select Time Slot</Label>
            {loading ? (
              <div className="flex items-center justify-center py-4">
                <div className="animate-spin h-5 w-5 border-2 border-primary border-t-transparent rounded-full" />
              </div>
            ) : (
              timeSlots.length === 0 ? <div role="status" className="py-4 text-sm text-muted-foreground">No available times for this day and doctor.</div> :
              <ScrollArea className="h-48 border rounded-lg">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 p-3">
                  {timeSlots.map((slot) => (
                    <Button
                      key={slot.time}
                      variant={selectedTime === slot.time ? 'default' : 'outline'}
                      size="sm"
                      disabled={!slot.available}
                      onClick={() => { setShiftMoves([]); setSelectedTime(slot.time); }}
                      className={cn(
                        'text-xs',
                        !slot.available && 'opacity-50 cursor-not-allowed',
                        slot.available && slot.occupied && selectedTime !== slot.time && 'border-dashed text-muted-foreground'
                      )}
                      title={slot.occupied ? 'Already booked — you can still double-book' : undefined}
                    >
                      {slot.time}{slot.occupied && <span className="ml-1 text-[10px]">• booked</span>}
                    </Button>
                  ))}
                </div>
              </ScrollArea>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Label htmlFor="rebook-custom-time" className="text-xs text-muted-foreground whitespace-nowrap">
                Or enter custom time:
              </Label>
              <Input
                id="rebook-custom-time"
                type="text"
                placeholder="e.g. 12:45 PM or 14:30"
                value={customTimeInput}
                onChange={(e) => setCustomTimeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitRebookManualTime(customTimeInput);
                  }
                }}
                onBlur={() => commitRebookManualTime(customTimeInput)}
                className="h-8 text-xs w-40"
              />
              {selectedTime && selectedDate && (() => {
                const sMs = new Date(`${format(selectedDate, 'yyyy-MM-dd')}T${selectedTime}:00`).getTime();
                const eMs = sMs + ((appointment?.durationMinutes || 30) * 60000);
                const overlaps = occupiedRanges.some(r => sMs < r.endMs && eMs > r.startMs);
                return overlaps ? (
                  <span className="text-[11px] text-amber-600 font-medium">
                    Overlaps existing booking (double-book confirmation will be asked)
                  </span>
                ) : null;
              })()}
            </div>
          </div>

          {mode === 'shuffle' && !loading && <div className="flex flex-wrap gap-2">{timeSlots.filter(s=>s.occupied && new Date(`${format(selectedDate ?? new Date(),'yyyy-MM-dd')}T${s.time}:00`).getTime()>Date.now()).map(s=><Button key={s.time} variant="outline" size="sm" onClick={()=>void previewShift(s.time)}>Preview shift {s.time}</Button>)}</div>}
          {shiftMoves.length > 0 && <div className="space-y-2 border-t border-border pt-3"><Label>Appointments included in this confirmed shift</Label>{shiftMoves.map(m=><p key={m.appointment_id} className="text-sm">{format(new Date(m.expected_start),'h:mm a')} → {format(new Date(m.start_time),'h:mm a')} · {m.appointment_id===appointment.id ? appointment.patientName : 'Existing appointment'}</p>)}</div>}

          {/* Selected Summary */}
          {selectedDate && selectedTime && (
            <div className="flex items-center gap-2 p-3 bg-accent border border-border rounded-lg">
              <CheckCircle className="h-4 w-4 text-primary" />
              <span className="text-sm text-accent-foreground">
                New appointment: {format(selectedDate, 'EEEE, MMMM d')} at {selectedTime}
              </span>
            </div>
          )}
        </div>

        {/* Footer pinned to bottom */}
        {mode !== 'rebook' && <div className="flex items-center gap-2"><Checkbox id="notify-shift" checked={notifyPatient} disabled={submitting || !appointmentClinic || workflowLoading || !!workflowError} onCheckedChange={v => setNotifyPatient(v === true)} /><Label htmlFor="notify-shift">Notify affected patients via WhatsApp</Label></div>}
        <SheetFooter className="pt-4 border-t mt-auto">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button 
            id="rebook-confirm-btn"
            onClick={handleRebook} 
            disabled={!selectedDate || !selectedTime || loading || submitting}
          >
            {submitting ? 'Saving...' : shiftMoves.length ? `Confirm ${shiftMoves.length} appointment shifts` : mode === 'rebook' ? 'Rebook Appointment' : 'Confirm Move'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};
