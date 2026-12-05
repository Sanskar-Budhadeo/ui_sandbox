import { useClinic } from '@/hooks/useClinic';
import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { format } from 'date-fns';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Phone, Clock, User, Stethoscope, CalendarCheck, ExternalLink, Loader2, ScanLine, UserCheck, Play, CheckCircle2, IndianRupee, MoreHorizontal, Pill } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { SchedulerAppointment } from './types';
import { PatientReportSharePicker } from '@/components/reports/PatientReportSharePicker';

interface Props {
  appointment: SchedulerAppointment | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Open the full appointment details / actions dialog */
  onOpenDetails: () => void;
  /** Run a calendar action (check_in, start_service, complete_service, payment, start_ai_scan_external) */
  onAction?: (action: string) => void;
}

interface Visit { id: string; appointment_date: string; status: string | null; appointment_type?: string | null }

export const PatientGlanceSheet: React.FC<Props> = ({ appointment, open, onOpenChange, onOpenDetails, onAction }) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const portal = pathname.startsWith('/clinic-admin') ? 'clinic-admin' : pathname.startsWith('/staff') ? 'staff' : 'doctor';
  const profileUrl = (tab?: string) => {
    const q = new URLSearchParams({ ...(tab ? { tab } : {}), ...(appointment ? { appointmentId: appointment.id } : {}) }).toString();
    return portal === 'doctor'
      ? `/doctor/patient/${appointment?.patientId}?${q}`
      : `/${portal}/patient-profile/${appointment?.patientId}?${q}`;
  };
  const run = (a: string) => { onOpenChange(false); onAction?.(a); };
  const [profile, setProfile] = useState<any>(null);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setProfile(null);
    setVisits([]);
    setLoading(false);
    if (!open || !appointment?.patientId || !clinicId) return;
    let cancelled = false;
    setLoading(true);
    (async () => {
      const [{ data: p }, { data: v }] = await Promise.all([
        supabase.from('profiles').select('full_name, phone, email, birth_date, gender').eq('id', appointment.patientId).maybeSingle(),
        supabase.from('appointments').select('id, appointment_date, status, appointment_type')
          .eq('patient_id', appointment.patientId).eq('clinic_id', clinicId).order('appointment_date', { ascending: false }).limit(4),
      ]);
      if (cancelled) return;
      setProfile(p);
      setVisits(((v as any[]) || []).filter(x => x.id !== appointment.id).slice(0, 3));
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [open, appointment?.patientId, appointment?.id, clinicId]);

  if (!appointment) return null;
  const age = profile?.birth_date
    ? Math.floor((Date.now() - new Date(profile.birth_date).getTime()) / 3.15576e10)
    : null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-sm flex flex-col gap-4 overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center">
              <User className="h-4 w-4 text-primary" />
            </div>
            <span className="truncate">{appointment.patientName}</span>
          </SheetTitle>
        </SheetHeader>

        <div className="flex flex-wrap gap-1.5 text-xs">
          <Badge variant="secondary">{appointment.consultationType === 'new' ? 'New patient' : 'Follow-up'}</Badge>
          <Badge variant="outline" className="capitalize">{String(appointment.status).replace(/_/g, ' ')}</Badge>
          {age !== null && <Badge variant="outline">{age} yrs{profile?.gender ? ` · ${profile.gender}` : ''}</Badge>}
        </div>

        <div className="rounded-xl border border-border/60 p-3 space-y-2 text-sm">
          <div className="flex items-center gap-2"><Clock className="h-4 w-4 text-primary" />
            {format(appointment.startTime, 'EEE dd MMM, h:mm a')} · {appointment.durationMinutes} min</div>
          <div className="flex items-center gap-2"><Stethoscope className="h-4 w-4 text-primary" />
            <span className="truncate">{appointment.serviceName || appointment.serviceType}</span></div>
          {(profile?.phone || appointment.patientPhone) && (
            <a href={`tel:${profile?.phone || appointment.patientPhone}`} className="flex items-center gap-2 text-primary">
              <Phone className="h-4 w-4" />{profile?.phone || appointment.patientPhone}</a>
          )}
          {appointment.notes && <p className="text-xs text-muted-foreground border-t border-border/50 pt-2">{appointment.notes}</p>}
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Recent visits</p>
          {loading ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /> :
            visits.length === 0 ? <p className="text-sm text-muted-foreground">No earlier visits</p> :
            visits.map(v => (
              <div key={v.id} className="flex items-center justify-between text-sm rounded-lg bg-muted/50 px-3 py-2">
                <span className="flex items-center gap-2"><CalendarCheck className="h-3.5 w-3.5 text-primary" />
                  {format(new Date(v.appointment_date), 'dd MMM yyyy')}</span>
                <span className="text-xs text-muted-foreground capitalize">{(v.status || '').replace(/_/g, ' ')}</span>
              </div>
            ))}
        </div>

        {onAction && (() => {
          const st = String(appointment.status);
          const next =
            ['booked', 'tentative', 'confirmed', 'scheduled'].includes(st) ? { a: 'check_in', label: 'Check in', Icon: UserCheck } :
            ['checked_in', 'arrived', 'waiting'].includes(st) ? { a: 'start_service', label: 'Start visit', Icon: Play } :
            ['in_progress', 'in_service', 'started'].includes(st) ? { a: 'complete_service', label: 'Complete visit', Icon: CheckCircle2 } : null;
          return (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Next step</p>
              <div className="grid grid-cols-2 gap-2">
                {next && (
                  <Button className="h-10 gap-1.5" onClick={() => run(next.a)}>
                    <next.Icon className="h-3.5 w-3.5" /> {next.label}
                  </Button>
                )}
                <Button variant="outline" className="h-10 gap-1.5" onClick={() => run('payment')}>
                  <IndianRupee className="h-3.5 w-3.5" /> Collect payment
                </Button>
                <Button variant="outline" className="h-10 gap-1.5" onClick={() => run('start_ai_scan_external')}>
                  <ScanLine className="h-3.5 w-3.5" /> Start AI scan
                </Button>
                {appointment.status !== 'cancelled' && <Button variant="outline" className="h-10 gap-1.5" onClick={() => run('add_medicine')}>
                  <Pill className="h-3.5 w-3.5" /> Add medicine
                </Button>}
              </div>
            </div>
          );
        })()}

        <div className="mt-auto grid gap-2">
          {clinicId && <PatientReportSharePicker
            patientId={appointment.patientId}
            patientName={appointment.patientName}
            patientPhone={appointment.patientPhone}
            clinicId={clinicId}
            branchId={appointment.branchId}
          />}
          <div className="grid grid-cols-3 gap-2">
            <Button variant="outline" className="h-10 gap-1.5 px-2" onClick={() => navigate(profileUrl())}>
              <ExternalLink className="h-3.5 w-3.5" /> Profile
            </Button>
            <Button variant="outline" className="h-10 gap-1.5 px-2" onClick={() => navigate(profileUrl('scans'))}>
              <ScanLine className="h-3.5 w-3.5" /> Scans
            </Button>
            {portal === 'doctor' ? (
              <Button variant="outline" className="h-10 gap-1.5 px-2" onClick={() => navigate(`/doctor/case-sheet/${appointment.patientId}?appointmentId=${appointment.id}`)}>
                <Stethoscope className="h-3.5 w-3.5" /> DermaSheet
              </Button>
            ) : (
              <Button variant="outline" className="h-10 gap-1.5 px-2" onClick={() => navigate(profileUrl('dermasheets'))}>
                <Stethoscope className="h-3.5 w-3.5" /> Case sheet
              </Button>
            )}
          </div>
          <Button variant="ghost" className="h-10 gap-1.5" onClick={() => { onOpenChange(false); onOpenDetails(); }}>
            <MoreHorizontal className="h-4 w-4" /> All actions & billing
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default PatientGlanceSheet;
