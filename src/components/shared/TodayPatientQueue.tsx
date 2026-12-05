import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { appointmentRef } from '@/lib/displayRef';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { useAppointmentStatuses } from '@/hooks/useAppointmentStatuses';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import {
  Search,
  Clock,
  Phone,
  RefreshCw,
  FileText,
  Stethoscope,
  Activity,
  CheckCircle2,
  ScanLine,
  Users,
  Filter,
  Printer,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ThermalTokenPrinter, TokenSlipData } from '@/staff/components/checkin/ThermalTokenPrinter';

type StaffRole =
  | 'front_desk'
  | 'receptionist'
  | 'paramedic'
  | 'nurse'
  | 'lab_technician'
  | 'pharmacist'
  | 'technician'
  | 'billing_staff'
  | 'marketing'
  | 'customer_support'
  | 'counsellor'
  | 'therapist'
  | 'branch_admin';

interface TodayPatientQueueProps {
  branchId: string;
  staffRole: StaffRole;
  /** Callback when "Record Vitals" is clicked; receives patientId */
  onRecordVitals?: (patientId: string, appointmentId: string) => void;
  className?: string;
}

interface TodayAppointment {
  id: string;
  appointment_date: string;
  status: string;
  ai_scan_status: string | null;
  linked_analysis_id: string | null;
  checked_in_at: string | null;
  patient_id: string;
  doctor_id: string;
  appointment_type: string;
  patient: { full_name: string; phone: string | null } | null;
  doctor: { full_name: string } | null;
}

const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'waiting', label: 'Waiting' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
];

// Which roles can do what
const ROLE_ACTIONS: Record<StaffRole, {
  canCheckIn: boolean;
  canViewDermaSheet: boolean;
  canViewAIReport: boolean;
  canRecordVitals: boolean;
}> = {
  front_desk:      { canCheckIn: true,  canViewDermaSheet: false, canViewAIReport: false, canRecordVitals: false },
  receptionist:    { canCheckIn: true,  canViewDermaSheet: false, canViewAIReport: false, canRecordVitals: false },
  nurse:           { canCheckIn: true,  canViewDermaSheet: true,  canViewAIReport: true,  canRecordVitals: true },
  paramedic:       { canCheckIn: true,  canViewDermaSheet: false, canViewAIReport: true,  canRecordVitals: true },
  lab_technician:  { canCheckIn: false, canViewDermaSheet: true,  canViewAIReport: true,  canRecordVitals: false },
  pharmacist:      { canCheckIn: false, canViewDermaSheet: true,  canViewAIReport: false, canRecordVitals: false },
  technician:      { canCheckIn: false, canViewDermaSheet: true,  canViewAIReport: true,  canRecordVitals: false },
  billing_staff:   { canCheckIn: false, canViewDermaSheet: false, canViewAIReport: false, canRecordVitals: false },
  marketing:       { canCheckIn: false, canViewDermaSheet: false, canViewAIReport: false, canRecordVitals: false },
  customer_support:{ canCheckIn: false, canViewDermaSheet: false, canViewAIReport: false, canRecordVitals: false },
  counsellor:      { canCheckIn: false, canViewDermaSheet: false, canViewAIReport: true,  canRecordVitals: false },
  therapist:       { canCheckIn: true,  canViewDermaSheet: true,  canViewAIReport: true,  canRecordVitals: true  },
  branch_admin:    { canCheckIn: true,  canViewDermaSheet: true,  canViewAIReport: true,  canRecordVitals: true },
};

// Map status to filter group
function statusToFilterGroup(status: string): string {
  switch (status) {
    case 'scheduled':
    case 'confirmed':
      return 'waiting';
    case 'checked_in':
    case 'ai_scan':
    case 'scan_done':
    case 'in_progress':
      return 'in_progress';
    case 'completed':
    case 'cancelled':
    case 'no_show':
    case 'pay_pending':
      return 'completed';
    default:
      return 'waiting';
  }
}

export const TodayPatientQueue: React.FC<TodayPatientQueueProps> = ({
  branchId,
  staffRole,
  onRecordVitals,
  className,
}) => {
  const navigate = useNavigate();
  const { getStatusColors, getStatusLabel } = useAppointmentStatuses();
  const { searchInput, setSearchInput, debouncedValue } = useDebouncedSearch(250);
  const [statusFilter, setStatusFilter] = useState('all');
  const [appointments, setAppointments] = useState<TodayAppointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [printerOpen, setPrinterOpen] = useState(false);
  const [selectedToken, setSelectedToken] = useState<TokenSlipData | null>(null);

  const openPrintToken = (apt: TodayAppointment) => {
    setSelectedToken({
      tokenNumber: (apt as any).token_number || appointmentRef((apt as any).start_time || (apt as any).appointment_date, 'T'),
      patientName: apt.patient?.full_name || 'Valued Patient',
      doctorName: apt.doctor?.full_name ? `Dr. ${apt.doctor.full_name}` : 'Attending Specialist',
      roomName: 'Consultation Suite 1',
      clinicName: 'Aurora Clinic',
      arrivalTime: apt.checked_in_at || apt.appointment_date,
      estimatedWaitMinutes: 10,
    });
    setPrinterOpen(true);
  };

  const actions = ROLE_ACTIONS[staffRole] || ROLE_ACTIONS.front_desk;

  const fetchTodayAppointments = useCallback(async () => {
    try {
      const today = format(new Date(), 'yyyy-MM-dd');
      const { data: br } = await supabase.from('clinic_branches').select('clinic_id').eq('id', branchId).maybeSingle();
      const clinicIdForBranch = (br as any)?.clinic_id as string | undefined;
      const { data, error } = await supabase
        .from('appointments')
        .select(`
          id,
          appointment_date,
          status,
          ai_scan_status,
          linked_analysis_id,
          checked_in_at,
          patient_id,
          doctor_id,
          appointment_type,
          patient:profiles!appointments_patient_id_fkey ( full_name, phone ),
          doctor:profiles!appointments_doctor_id_fkey ( full_name )
        `)
        // Also show today's bookings made without a branch (admin / doctor bookings) for this clinic.
        .or(clinicIdForBranch ? `branch_id.eq.${branchId},and(branch_id.is.null,clinic_id.eq.${clinicIdForBranch})` : `branch_id.eq.${branchId}`)
        .gte('appointment_date', `${today}T00:00:00`)
        .lte('appointment_date', `${today}T23:59:59`)
        .is('deleted_at', null)
        .order('appointment_date', { ascending: true });

      if (error) throw error;
      setAppointments((data as unknown as TodayAppointment[]) || []);
    } catch (err) {
      console.error('TodayPatientQueue fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [branchId]);

  // Initial + auto-refresh every 30s
  useEffect(() => {
    fetchTodayAppointments();
    const interval = setInterval(fetchTodayAppointments, 30000);
    return () => clearInterval(interval);
  }, [fetchTodayAppointments]);

  // Filter
  const filtered = useMemo(() => {
    let list = appointments;
    if (statusFilter !== 'all') {
      list = list.filter(a => statusToFilterGroup(a.status) === statusFilter);
    }
    if (debouncedValue) {
      const q = debouncedValue.toLowerCase();
      list = list.filter(a => a.patient?.full_name?.toLowerCase().includes(q));
    }
    return list;
  }, [appointments, statusFilter, debouncedValue]);

  // Counts
  const counts = useMemo(() => ({
    all: appointments.length,
    waiting: appointments.filter(a => statusToFilterGroup(a.status) === 'waiting').length,
    in_progress: appointments.filter(a => statusToFilterGroup(a.status) === 'in_progress').length,
    completed: appointments.filter(a => statusToFilterGroup(a.status) === 'completed').length,
  }), [appointments]);

  const handleCheckIn = async (appointmentId: string) => {
    await supabase
      .from('appointments')
      .update({ status: 'checked_in', checked_in_at: new Date().toISOString(), room_overlap_confirmed: true })
      .eq('id', appointmentId);
    fetchTodayAppointments();
  };

  const getTimeSinceCheckIn = (checkedInAt: string): string => {
    const diff = Math.floor((Date.now() - new Date(checkedInAt).getTime()) / 60000);
    if (diff < 1) return 'Just now';
    if (diff < 60) return `${diff}m`;
    return `${Math.floor(diff / 60)}h ${diff % 60}m`;
  };

  if (loading) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-5 w-5" /> Today's Patients
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-16 w-full" />)}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-5 w-5" />
            Today's Patients
            <Badge variant="secondary" className="ml-1">{counts.all}</Badge>
          </CardTitle>
          <Button variant="ghost" size="icon-sm" onClick={fetchTodayAppointments} title="Refresh">
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>

        {/* Search + Filter */}
        <div className="flex items-center gap-2 mt-3">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search patient..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-8 h-9 text-sm"
            />
          </div>
          <div className="flex gap-1">
            {STATUS_FILTER_OPTIONS.map(opt => (
              <Button
                key={opt.value}
                variant={statusFilter === opt.value ? 'default' : 'ghost'}
                size="sm"
                className="text-xs h-9 px-2.5"
                onClick={() => setStatusFilter(opt.value)}
              >
                {opt.label}
                {opt.value !== 'all' && (
                  <span className="ml-1 text-[10px] opacity-70">
                    {counts[opt.value as keyof typeof counts]}
                  </span>
                )}
              </Button>
            ))}
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        <ScrollArea className="max-h-[600px]">
          {filtered.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Users className="h-10 w-10 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No patients found</p>
            </div>
          ) : (
            <div className="space-y-2">
              {filtered.map(apt => {
                const statusColors = getStatusColors(apt.status);
                const statusLabel = getStatusLabel(apt.status);
                const isScheduled = apt.status === 'scheduled' || apt.status === 'confirmed';

                return (
                  <div
                    key={apt.id}
                    className="flex items-center gap-3 p-3 rounded-lg border bg-card hover:shadow-sm transition-shadow"
                  >
                    {/* Avatar */}
                    <Avatar className="h-9 w-9 shrink-0">
                      <AvatarFallback className="text-xs font-semibold bg-primary/10 text-primary">
                        {apt.patient?.full_name?.split(' ').map(n => n[0]).join('').slice(0, 2) || '?'}
                      </AvatarFallback>
                    </Avatar>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm truncate">
                          {apt.patient?.full_name || 'Unknown'}
                        </span>
                        <Badge className={cn('text-[10px] px-1.5 py-0', statusColors.bg, statusColors.text, statusColors.border)}>
                          {statusLabel}
                        </Badge>
                        {apt.ai_scan_status === 'completed' && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-green-300 text-green-700 bg-green-50">
                            <ScanLine className="h-3 w-3 mr-0.5" /> AI Done
                          </Badge>
                        )}
                        {apt.ai_scan_status === 'failed' && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-scoring-critical/40 text-scoring-critical bg-scoring-critical/10">
                            <ScanLine className="h-3 w-3 mr-0.5" /> No Report ✕
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {format(new Date(apt.appointment_date), 'h:mm a')}
                        </span>
                        {apt.patient?.phone && (
                          <span className="flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            {apt.patient.phone}
                          </span>
                        )}
                        {apt.checked_in_at && (
                          <span className="flex items-center gap-1 text-green-600">
                            <CheckCircle2 className="h-3 w-3" />
                            {getTimeSinceCheckIn(apt.checked_in_at)}
                          </span>
                        )}
                        {apt.doctor?.full_name && (
                          <span className="truncate">Dr. {apt.doctor.full_name}</span>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      {actions.canCheckIn && isScheduled && (
                        <Button size="sm" className="h-7 text-xs" onClick={() => handleCheckIn(apt.id)}>
                          Check In
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs gap-1"
                        onClick={() => openPrintToken(apt)}
                        title="Print 80mm Thermal Token Slip"
                      >
                        <Printer className="h-3 w-3" />
                        Slip
                      </Button>
                      {actions.canViewDermaSheet && !isScheduled && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs gap-1"
                          onClick={() => navigate(`${window.location.pathname.startsWith('/staff') ? '/staff' : '/doctor'}/case-sheet/${apt.patient_id}?appointmentId=${apt.id}`)}
                        >
                          <Stethoscope className="h-3 w-3" />
                          Sheet
                        </Button>
                      )}
                      {actions.canViewAIReport && apt.linked_analysis_id && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs gap-1"
                          onClick={() => navigate(`/doctor/report/facial/${apt.linked_analysis_id}?patientId=${apt.patient_id}`)}
                        >
                          <FileText className="h-3 w-3" />
                          Report
                        </Button>
                      )}
                      {actions.canRecordVitals && !isScheduled && onRecordVitals && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs gap-1"
                          onClick={() => onRecordVitals(apt.patient_id, apt.id)}
                        >
                          <Activity className="h-3 w-3" />
                          Vitals
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ScrollArea>
      </CardContent>

      <ThermalTokenPrinter
        open={printerOpen}
        onOpenChange={setPrinterOpen}
        tokenData={selectedToken}
      />
    </Card>
  );
};
