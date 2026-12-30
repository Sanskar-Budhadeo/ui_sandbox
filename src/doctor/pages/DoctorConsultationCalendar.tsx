import { doctorClinicId, NO_CLINIC_ID } from '@/lib/doctorClinic';
import { filterArchivedPatients } from '@/lib/reportListFilters';
import { requestArrivalOtp } from '@/components/procedures/requestArrivalOtp';
import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { useBranchContext } from '@/contexts/BranchContext';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useResourceScheduler } from '@/components/calendar/useResourceScheduler';
import { SchedulerAppointment, AppointmentStatus, ViewMode } from '@/components/calendar/types';
import { AIScanBadgeLarge, AIScanStatus } from '@/components/calendar/AIScanBadge';
import { useAppointmentStatuses } from '@/hooks/useAppointmentStatuses';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { ensureConsentBeforeProcedure } from '@/hooks/useProcedureConsentGate';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { 
  Stethoscope, 
  Clock, 
  Phone, 
  RefreshCw,
  User,
  ScanLine,
  FileText,
  AlertCircle,
  CheckCircle2,
  Users,
  Loader2,
  IndianRupee,
  Pill,
  Building2,
  Camera,
  Trash2,
  ArchiveRestore,
  Syringe,
  Search
} from 'lucide-react';
import { AllPatientsView } from '@/doctor/components/AllPatientsView';
import { QuickPrescriptionDialog } from '@/doctor/components/QuickPrescriptionDialog';
import { DocumentCaptureDialog } from '@/doctor/components/DermaSheet/DocumentCaptureDialog';
import { useDocumentUpload } from '@/doctor/hooks/useDocumentUpload';
import { useClinic } from '@/hooks/useClinic';

// Filter for checked-in / in-consultation patients
const CHECKED_IN_STATUSES: AppointmentStatus[] = [
  'checked_in',
  'ai_scan',
  'scan_done',
  'in_progress',
  'consultation_started',
];

// Payment Status Badge Component
const PaymentStatusBadge: React.FC<{ status?: string }> = ({ status }) => {
  const normalizedStatus = status?.toLowerCase() || 'pending';
  
  const config = {
    paid: { label: 'Paid', className: 'bg-green-100 text-green-700 border-green-200' },
    partial: { label: 'Partial', className: 'bg-amber-100 text-amber-700 border-amber-200' },
    pending: { label: 'Pending', className: 'bg-red-100 text-red-700 border-red-200' },
  };
  
  const { label, className } = config[normalizedStatus as keyof typeof config] || config.pending;
  
  return (
    <Badge variant="outline" className={cn('text-[10px] gap-0.5 px-1.5 py-0', className)}>
      <IndianRupee size={10} />
      {label}
    </Badge>
  );
};

export const DoctorConsultationCalendar: React.FC = () => {
  const navigate = useNavigate();
  const { selectedBranchId } = useBranchContext();
  const { user, doctorProfile } = useDoctorAuth();
  const { clinic } = useClinic();
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [viewMode] = useState<ViewMode>('by_provider');
  const [serviceFilter, setServiceFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'queue' | 'all' | 'archived'>('queue');
  const [appointmentSubTab, setAppointmentSubTab] = useState<'clinical' | 'procedure'>('clinical');
  const [selectedRxAppointment, setSelectedRxAppointment] = useState<SchedulerAppointment | null>(null);
  const [selectedBcaAppointment, setSelectedBcaAppointment] = useState<SchedulerAppointment | null>(null);

  // Archived patients state
  const [archivedPatients, setArchivedPatients] = useState<Array<{
    id: string;
    patient_id: string;
    full_name: string;
    phone?: string;
    deleted_at: string;
  }>>([]);
  const [archivedLoading, setArchivedLoading] = useState(false);
  const archivedFiltered = useMemo(() => filterArchivedPatients(archivedPatients, searchQuery), [archivedPatients, searchQuery]);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const { getStatusColors, getStatusLabel } = useAppointmentStatuses();
  const { uploadDocument, isUploading } = useDocumentUpload();

  const doctorId = user?.id || doctorProfile?.user_id;
  const branchId = selectedBranchId === 'all' ? undefined : selectedBranchId;

  // Get current branch name from doctorProfile or default
  const currentBranchName = useMemo(() => {
    if (selectedBranchId === 'all') return 'All Branches';
    return doctorProfile?.clinic_name || 'Current Branch';
  }, [selectedBranchId, doctorProfile?.clinic_name]);

  const { 
    appointments, 
    loading, 
    fetchAppointments 
  } = useResourceScheduler({
    selectedDate,
    viewMode,
    branchId,
    doctorId
  });

  // Extract unique service types for filter
  const serviceTypes = useMemo(() => {
    const types = new Set<string>();
    appointments.forEach(apt => {
      if (apt.mergedServiceNames && apt.mergedServiceNames.length > 0) {
        apt.mergedServiceNames.forEach(s => types.add(s));
      } else if (apt.serviceName) {
        types.add(apt.serviceName);
      }
    });
    return Array.from(types).sort();
  }, [appointments]);

  // Filter to only checked-in patients assigned to this doctor
  const checkedInAppointments = useMemo(() => {
    let filtered = appointments.filter(apt => 
      CHECKED_IN_STATUSES.includes(apt.status) &&
      apt.providerId === doctorId
    );

    // Apply service filter
    if (serviceFilter !== 'all') {
      filtered = filtered.filter(apt => {
        if (apt.mergedServiceNames && apt.mergedServiceNames.length > 0) {
          return apt.mergedServiceNames.some(s => s === serviceFilter);
        }
        return apt.serviceName === serviceFilter;
      });
    }

    // Apply search query
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      filtered = filtered.filter(apt =>
        apt.patientName?.toLowerCase().includes(q) ||
        apt.patientPhone?.toLowerCase().includes(q)
      );
    }

    return filtered;
  }, [appointments, doctorId, serviceFilter, searchQuery]);

  // Group by AI scan status. A scan only counts as complete when a report
  // (linked_analysis_id) actually exists, not merely a status flag.
  const groupedAppointments = useMemo(() => {
    const needsScan = checkedInAppointments.filter(
      apt => !apt.aiScanStatus || apt.aiScanStatus === 'failed' || (apt.aiScanStatus === 'completed' && !apt.linkedAnalysisId)
    );
    const scanPending = checkedInAppointments.filter(
      apt => apt.aiScanStatus === 'pending' || apt.aiScanStatus === 'in_progress'
    );
    const scanComplete = checkedInAppointments.filter(
      apt => apt.aiScanStatus === 'completed' && !!apt.linkedAnalysisId
    );

    return { needsScan, scanPending, scanComplete };
  }, [checkedInAppointments]);

  const handleOpenDermaSheet = (appointment: SchedulerAppointment) => {
    window.open(`/doctor/case-sheet/${appointment.patientId}?appointmentId=${appointment.id}`, '_blank', 'noopener,noreferrer');
  };

  const handleStartProcedure = async (appointment: SchedulerAppointment) => {
    // Resolve the procedure_id from the linked procedure session.
    let procedureId: string | null = null;
    if (appointment.procedureSessionId) {
      const { data } = await supabase
        .from('procedure_sessions')
        .select('procedure_bookings(procedure_id)')
        .eq('id', appointment.procedureSessionId)
        .maybeSingle();
      procedureId = (data as any)?.procedure_bookings?.procedure_id ?? null;
    }
    const ok = await ensureConsentBeforeProcedure({
      procedureId,
      patientId: appointment.patientId,
      procedureSessionId: appointment.procedureSessionId ?? null,
    });
    if (!ok) return;
    const arrived = await requestArrivalOtp({
      referenceId: appointment.procedureSessionId || appointment.id,
      patientId: appointment.patientId,
      patientName: (appointment as any).patientName,
      procedureName: appointment.serviceName,
      when: format(appointment.startTime, 'dd MMM yyyy, h:mm a'),
      location: (appointment as any).roomName || (appointment as any).branchName || undefined,
    });
    if (!arrived) return;
    if (appointment.procedureSessionId) {
      await supabase.from('procedure_sessions')
        .update({ status: 'checked_in', checked_in_at: new Date().toISOString(), room_overlap_confirmed: true } as any)
        .eq('id', appointment.procedureSessionId).in('status', ['scheduled', 'booked', 'pending']);
    }
    const qs = appointment.procedureSessionId
      ? `procedureSessionId=${appointment.procedureSessionId}`
      : `appointmentId=${appointment.id}`;
    window.open(`/doctor/case-sheet/${appointment.patientId}?${qs}`, '_blank', 'noopener,noreferrer');
  };

  const handleStartScan = (appointment: SchedulerAppointment) => {
    window.open(`/doctor/scan?patientId=${appointment.patientId}&appointmentId=${appointment.id}`, '_blank', 'noopener,noreferrer');
  };

  const handleViewReport = async (appointment: SchedulerAppointment) => {
    const analysisId = appointment.linkedAnalysisId;
    if (!analysisId) return;
    // Open the tab synchronously so pop-up blockers don't stop it, then point it at the right report.
    const win = window.open('about:blank', '_blank');
    let type: 'facial' | 'hair' | 'skin' = 'facial';
    const checks: Array<['facial' | 'hair' | 'skin', string]> = [
      ['facial', 'comprehensive_facial_analysis'],
      ['hair', 'comprehensive_hair_analysis'],
      ['skin', 'targeted_skin_analysis'],
    ];
    for (const [t, table] of checks) {
      const { data } = await (supabase as any).from(table).select('id').eq('id', analysisId).maybeSingle();
      if (data) { type = t; break; }
    }
    if (type === 'facial') {
      const { data: unified } = await (supabase as any)
        .from('analysis_results').select('analysis_type').eq('id', analysisId).maybeSingle();
      const at = String(unified?.analysis_type || '').toLowerCase();
      if (at.includes('hair')) type = 'hair';
      else if (at.includes('skin') || at.includes('targeted')) type = 'skin';
    }
    const url = `/doctor/report/${type}/${analysisId}?patientId=${appointment.patientId}&appointmentId=${appointment.id}&from=reports`;
    if (win) win.location.href = url; else window.open(url, '_blank');
  };

  const handleQuickRx = (appointment: SchedulerAppointment) => {
    setSelectedRxAppointment(appointment);
  };

  const handleBcaCapture = async (file: File, appointment: SchedulerAppointment) => {
    if (!doctorId) return;
    await uploadDocument(file, {
      patientId: appointment.patientId,
      doctorId,
      clinicId: clinic?.id,
    }, 'bca_report');
  };

  const formatPhone = (phone?: string): string => {
    if (!phone) return '';
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length === 10) {
      return `+91 ${cleaned.slice(0, 5)} ${cleaned.slice(5)}`;
    }
    return phone;
  };

  const getTimeSinceCheckIn = (checkedInAt?: string): string => {
    if (!checkedInAt) return '';
    const checkInTime = new Date(checkedInAt);
    const now = new Date();
    const diffMins = Math.floor((now.getTime() - checkInTime.getTime()) / 60000);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins} min ago`;
    const hours = Math.floor(diffMins / 60);
    return `${hours}h ${diffMins % 60}m ago`;
  };

  const PatientCard: React.FC<{ appointment: SchedulerAppointment }> = ({ appointment }) => {
    const rawAiStatus = appointment.aiScanStatus as AIScanStatus;
    const aiStatus = (rawAiStatus === 'completed' && !appointment.linkedAnalysisId ? null : rawAiStatus) as AIScanStatus;
    const needsScan = !aiStatus || aiStatus === 'failed';

    return (
      <div
        className={cn(
          'rounded-xl border border-neutral-200 bg-white p-4 transition-all duration-150 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:border-neutral-400 hover:shadow-[0_4px_12px_rgba(0,0,0,0.05)] border-l-[3.5px]',
          needsScan ? 'border-l-amber-500' :
          aiStatus === 'completed' ? 'border-l-emerald-600' : 'border-l-sky-500'
        )}
      >
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5 xl:gap-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 md:gap-4 min-w-0 flex-1">
            {/* 1. Patient Identity */}
            <div className="flex items-center gap-3.5 min-w-0 md:w-[210px] shrink-0">
              <Avatar className="h-11 w-11 shrink-0 ring-1 ring-neutral-200">
                <AvatarFallback className="text-sm font-bold bg-[#FAF8F4] text-neutral-900">
                  {appointment.patientName.split(' ').map(n => n[0]).join('').slice(0, 2)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h4 className="font-semibold text-[15px] text-neutral-950 truncate">{appointment.patientName}</h4>
                  {appointment.hasPriorDoctorVisit && (
                    <Badge variant="outline" className="text-[10px] gap-0.5 px-1.5 py-0 border-neutral-300 text-neutral-700 shrink-0">
                      <FileText size={10} />
                      Prior Rx
                    </Badge>
                  )}
                </div>
                {appointment.patientPhone && (
                  <div className="flex items-center gap-1.5 text-xs text-neutral-500 mt-0.5 tabular-nums">
                    <Phone size={11} className="shrink-0" />
                    <span className="truncate">{formatPhone(appointment.patientPhone)}</span>
                  </div>
                )}
              </div>
            </div>

            {/* 2. Service & Time */}
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Service</div>
              <div className="text-sm font-medium text-neutral-900 truncate mt-0.5">
                {appointment.mergedServiceNames && appointment.mergedServiceNames.length > 1
                  ? appointment.mergedServiceNames.join(' + ')
                  : appointment.serviceName}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-500 mt-1 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Clock size={12} className="text-neutral-400" />
                  {format(appointment.startTime, 'h:mm a')}
                </span>
                {appointment.checkedInAt && (
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <CheckCircle2 size={12} />
                    Checked in {getTimeSinceCheckIn(String(appointment.checkedInAt))}
                  </span>
                )}
              </div>
            </div>

            {/* 3. Scan, Payment & Check-in Status */}
            <div className="flex flex-wrap items-center md:justify-end gap-1.5 shrink-0">
              <AIScanBadgeLarge
                status={aiStatus}
                onStartScan={() => handleStartScan(appointment)}
                onRetryScan={() => handleStartScan(appointment)}
              />
              <PaymentStatusBadge status={appointment.paymentStatus} />
              {(() => {
                const sc = getStatusColors(appointment.status);
                const sl = getStatusLabel(appointment.status);
                return (
                  <Badge variant="outline" className={cn('text-[10px] px-2 py-0.5 font-semibold', sc.bg, sc.text, sc.border)}>
                    {sl}
                  </Badge>
                );
              })()}
            </div>
          </div>

          {/* 4. Action Buttons */}
          <div className="flex flex-wrap items-center xl:justify-end gap-1.5 pt-3 xl:pt-0 border-t xl:border-t-0 border-neutral-100 shrink-0">
            {appointment.appointmentCategory === 'procedure' || appointment.procedureSessionId ? (
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  handleStartProcedure(appointment);
                }}
                className="h-8 px-3.5 rounded-lg gap-1.5 bg-neutral-950 text-white hover:bg-neutral-800 hover:shadow-md hover:-translate-y-[0.5px] active:translate-y-0 transition-all duration-150 text-xs font-semibold"
                title="Consent must be signed before starting"
              >
                <Syringe size={13} />
                Start Procedure
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenDermaSheet(appointment);
                }}
                className="h-8 px-3.5 rounded-lg gap-1.5 bg-neutral-950 text-white hover:bg-neutral-800 hover:shadow-md hover:-translate-y-[0.5px] active:translate-y-0 transition-all duration-150 text-xs font-semibold"
              >
                <Stethoscope size={13} />
                Start Consultation
              </Button>
            )}

            <Button
              size="sm"
              variant="outline"
              onClick={(e) => {
                e.stopPropagation();
                handleQuickRx(appointment);
              }}
              className="h-8 px-2.5 rounded-lg gap-1 border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 hover:shadow-sm transition-all duration-150 text-xs font-medium"
              title="Quick Prescription"
            >
              <Pill size={13} />
              Rx
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedBcaAppointment(appointment);
              }}
              className="h-8 px-2.5 rounded-lg gap-1 border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 hover:shadow-sm transition-all duration-150 text-xs font-medium"
              title="Capture BCA Report"
            >
              <Camera size={13} />
              BCA
            </Button>

            {needsScan ? (
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  handleStartScan(appointment);
                }}
                className="h-8 px-2.5 rounded-lg gap-1 border-amber-300 bg-white text-amber-800 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 hover:shadow-sm transition-all duration-150 text-xs font-medium"
              >
                <ScanLine size={13} />
                Scan
              </Button>
            ) : appointment.linkedAnalysisId ? (
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  handleViewReport(appointment);
                }}
                className="h-8 px-2.5 rounded-lg gap-1 border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 hover:shadow-sm transition-all duration-150 text-xs font-medium"
              >
                <FileText size={13} />
                Report
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    );
  };

  const SectionHeader: React.FC<{
    title: string;
    count: number;
    icon: React.ReactNode;
    variant: 'warning' | 'info' | 'success';
  }> = ({ title, count, icon, variant }) => (
    <div className="flex items-center gap-2.5 pb-2 mb-3 border-b border-neutral-200">
      <div className={cn(
        'h-7 w-7 rounded-lg flex items-center justify-center shrink-0',
        variant === 'warning' && 'bg-amber-50 text-amber-700 border border-amber-200/70',
        variant === 'info' && 'bg-sky-50 text-sky-700 border border-sky-200/70',
        variant === 'success' && 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
      )}>
        {icon}
      </div>
      <span className="font-semibold text-sm text-neutral-950">{title}</span>
      <span className="inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full bg-neutral-100 text-neutral-700 text-xs font-semibold tabular-nums ml-auto">
        {count}
      </span>
    </div>
  );

  // Archived patients logic
  const loadArchivedPatients = useCallback(async () => {
    if (!doctorId) return;
    try {
      setArchivedLoading(true);
      const { data, error } = await supabase
        .from('clinic_patient_relationships')
        .select(`
          id,
          patient_id,
          deleted_at,
          patient:profiles!clinic_patient_relationships_patient_id_fkey(
            full_name,
            phone
          )
        `)
        .eq('clinic_id', await doctorClinicId(doctorId))
        .not('deleted_at', 'is', null)
        .order('deleted_at', { ascending: false });

      if (error) throw error;

      setArchivedPatients((data || []).map((r: any) => ({
        id: r.id,
        patient_id: r.patient_id,
        full_name: r.patient?.full_name || 'Unknown',
        phone: r.patient?.phone,
        deleted_at: r.deleted_at,
      })));
    } catch (err) {
      console.error('Error loading archived patients:', err);
    } finally {
      setArchivedLoading(false);
    }
  }, [doctorId]);

  const handleRestorePatient = async (patientId: string) => {
    if (!doctorId) return;
    try {
      setRestoringId(patientId);
      await supabase
        .from('clinic_patient_relationships')
        .update({ deleted_at: null } as any)
        .eq('clinic_id', await doctorClinicId(doctorId))
        .eq('patient_id', patientId);
      await loadArchivedPatients();
    } catch (err) {
      console.error('Error restoring patient:', err);
    } finally {
      setRestoringId(null);
    }
  };

  useEffect(() => {
    if (activeTab === 'archived') {
      loadArchivedPatients();
    }
  }, [activeTab, loadArchivedPatients]);

  // Filter appointments by sub-tab (clinical vs procedure)
  const filteredCheckedInAppointments = useMemo(() => {
    const isProcedure = (apt: SchedulerAppointment) => {
      const names = apt.mergedServiceNames || (apt.serviceName ? [apt.serviceName] : []);
      return names.some(s => s.toLowerCase().includes('procedure'));
    };

    if (appointmentSubTab === 'procedure') {
      return checkedInAppointments.filter(isProcedure);
    }
    // clinical = everything that's not procedure
    return checkedInAppointments.filter(apt => !isProcedure(apt));
  }, [checkedInAppointments, appointmentSubTab]);

  // Re-group based on filtered appointments
  const filteredGroupedAppointments = useMemo(() => {
    const needsScan = filteredCheckedInAppointments.filter(
      apt => !apt.aiScanStatus || apt.aiScanStatus === 'failed' || (apt.aiScanStatus === 'completed' && !apt.linkedAnalysisId)
    );
    const scanPending = filteredCheckedInAppointments.filter(
      apt => apt.aiScanStatus === 'pending' || apt.aiScanStatus === 'in_progress'
    );
    const scanComplete = filteredCheckedInAppointments.filter(
      apt => apt.aiScanStatus === 'completed' && !!apt.linkedAnalysisId
    );
    return { needsScan, scanPending, scanComplete };
  }, [filteredCheckedInAppointments]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-white dark:bg-background -m-2 md:-m-3 lg:-m-4 p-3 md:p-4 lg:p-5">
      {/* Top Tabs + Quick Stats Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-neutral-200">
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'queue' | 'all' | 'archived')}>
          <TabsList className="h-auto p-1 bg-neutral-100 border border-neutral-200 rounded-xl flex flex-wrap gap-1">
            <TabsTrigger
              value="queue"
              className="gap-1.5 text-xs rounded-lg px-3 py-1.5 font-medium transition-all duration-150 hover:text-neutral-950 data-[state=active]:bg-neutral-950 data-[state=active]:text-white data-[state=active]:shadow-sm"
            >
              <Stethoscope size={13} />
              Today's Appointments
            </TabsTrigger>
            <TabsTrigger
              value="all"
              className="gap-1.5 text-xs rounded-lg px-3 py-1.5 font-medium transition-all duration-150 hover:text-neutral-950 data-[state=active]:bg-neutral-950 data-[state=active]:text-white data-[state=active]:shadow-sm"
            >
              <Users size={13} />
              All Patients
            </TabsTrigger>
            <TabsTrigger
              value="archived"
              className="gap-1.5 text-xs rounded-lg px-3 py-1.5 font-medium transition-all duration-150 hover:text-neutral-950 data-[state=active]:bg-neutral-950 data-[state=active]:text-white data-[state=active]:shadow-sm"
            >
              <Trash2 size={13} />
              Archived
              {archivedFiltered.length > 0 && (
                <Badge variant="secondary" className="ml-1 h-4 px-1 text-[10px]">
                  {archivedFiltered.length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {activeTab === 'queue' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF8F4] border border-neutral-200 text-neutral-900 font-semibold tabular-nums">
              <Users className="w-3.5 h-3.5 text-neutral-700" />
              {filteredCheckedInAppointments.length} Waiting
            </div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200/70 text-amber-800 font-medium tabular-nums">
              <AlertCircle size={13} />
              {filteredGroupedAppointments.needsScan.length} Need Scan
            </div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200/70 text-emerald-800 font-medium tabular-nums">
              <CheckCircle2 size={13} />
              {filteredGroupedAppointments.scanComplete.length} Ready
            </div>
          </div>
        )}
      </div>

      {activeTab === 'all' && doctorId ? (
        <AllPatientsView doctorId={doctorId} />
      ) : activeTab === 'archived' ? (
        <div className="p-4 flex-1 overflow-auto">
          {archivedLoading ? (
            <div className="flex items-center justify-center h-32">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : archivedFiltered.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
              <ArchiveRestore className="w-12 h-12 mb-3 opacity-30" />
              <p className="text-sm">No archived patients</p>
              <p className="text-xs mt-1">Deleted patients will appear here for restoration</p>
            </div>
          ) : (
            <div className="space-y-2">
              {archivedFiltered.map((patient) => (
                <Card key={patient.id} className="border-l-4 border-l-muted">
                  <CardContent className="p-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-9 w-9 bg-muted">
                        <AvatarFallback className="text-xs">
                          {patient.full_name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-medium">{patient.full_name}</p>
                        <p className="text-xs text-muted-foreground">
                          Archived {format(new Date(patient.deleted_at), 'dd MMM yyyy')}
                          {patient.phone && ` • ${patient.phone}`}
                        </p>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleRestorePatient(patient.patient_id)}
                      disabled={restoringId === patient.patient_id}
                      className="gap-1.5"
                    >
                      <ArchiveRestore size={14} />
                      {restoringId === patient.patient_id ? 'Restoring...' : 'Restore'}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Controls & Filters Toolbar */}
          <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2.5 py-3 border-b border-neutral-200 bg-white">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={format(selectedDate, 'yyyy-MM-dd')}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v) setSelectedDate(new Date(v + 'T00:00:00'));
                }}
                className="h-8 rounded-lg border border-neutral-300 bg-white px-2.5 text-xs font-medium text-neutral-900 hover:border-neutral-400 transition-colors"
                aria-label="Select date"
              />
              <div className="bg-neutral-100 border border-neutral-200 p-0.5 rounded-lg flex text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setAppointmentSubTab('clinical')}
                  className={cn(
                    'px-3 py-1 rounded-md transition-all duration-150 flex items-center gap-1.5',
                    appointmentSubTab === 'clinical'
                      ? 'bg-neutral-950 text-white shadow-sm'
                      : 'text-neutral-600 hover:bg-neutral-200/80 hover:text-neutral-950'
                  )}
                >
                  <Stethoscope size={12} />
                  Clinical
                </button>
                <button
                  type="button"
                  onClick={() => setAppointmentSubTab('procedure')}
                  className={cn(
                    'px-3 py-1 rounded-md transition-all duration-150 flex items-center gap-1.5',
                    appointmentSubTab === 'procedure'
                      ? 'bg-neutral-950 text-white shadow-sm'
                      : 'text-neutral-600 hover:bg-neutral-200/80 hover:text-neutral-950'
                  )}
                >
                  <Syringe size={12} />
                  Procedure
                </button>
              </div>
            </div>

            {/* Filters & Refresh */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-500" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search patient or phone…"
                  className="pl-8 h-8 text-xs w-[210px] sm:w-[230px] rounded-lg border-neutral-300 bg-white"
                />
              </div>

              <div className="hidden md:flex items-center gap-1.5 text-xs text-neutral-700 bg-neutral-100 border border-neutral-200 px-2.5 py-1.5 rounded-lg whitespace-nowrap font-medium">
                <Building2 size={12} />
                <span className="truncate max-w-[140px]">{currentBranchName}</span>
              </div>

              <Select value={serviceFilter} onValueChange={setServiceFilter}>
                <SelectTrigger className="w-[150px] h-8 text-xs rounded-lg border-neutral-300 bg-white hover:border-neutral-400 transition-colors">
                  <SelectValue placeholder="All Services" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Services</SelectItem>
                  {serviceTypes.map(type => (
                    <SelectItem key={type} value={type}>{type}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Button
                variant="outline"
                size="sm"
                onClick={() => fetchAppointments()}
                className="h-8 rounded-lg whitespace-nowrap border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 hover:shadow-sm transition-all duration-150 text-xs font-medium"
              >
                <RefreshCw size={13} className="mr-1.5" />
                Refresh
              </Button>
            </div>
          </div>

          {/* Patient List */}
          <ScrollArea className="flex-1 min-h-0 pt-4 [&_[data-radix-scroll-area-thumb]]:bg-muted-foreground/40">
            {filteredCheckedInAppointments.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-neutral-200 bg-[#FAF8F4]/50 py-12 px-4 text-center">
                <User className="w-10 h-10 mb-3 text-neutral-400" />
                <p className="text-sm font-semibold text-neutral-900">No checked-in patients at the moment</p>
                <p className="text-xs text-neutral-500 mt-1 mb-3">Patients will appear here after check-in</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveTab('all')}
                  className="gap-1.5 h-8 rounded-lg border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 transition-all duration-150 text-xs font-medium"
                >
                  <Users size={13} />
                  View All Patients
                </Button>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Needs Scan Section */}
                {filteredGroupedAppointments.needsScan.length > 0 && (
                  <div>
                    <SectionHeader
                      title="Needs AI Scan"
                      count={filteredGroupedAppointments.needsScan.length}
                      icon={<AlertCircle size={15} />}
                      variant="warning"
                    />
                    <div className="space-y-2.5">
                      {filteredGroupedAppointments.needsScan.map(apt => (
                        <PatientCard key={apt.id} appointment={apt} />
                      ))}
                    </div>
                  </div>
                )}

                {/* Scan In Progress */}
                {filteredGroupedAppointments.scanPending.length > 0 && (
                  <div>
                    <SectionHeader
                      title="Scan In Progress"
                      count={filteredGroupedAppointments.scanPending.length}
                      icon={<Loader2 size={15} className="animate-spin" />}
                      variant="info"
                    />
                    <div className="space-y-2.5">
                      {filteredGroupedAppointments.scanPending.map(apt => (
                        <PatientCard key={apt.id} appointment={apt} />
                      ))}
                    </div>
                  </div>
                )}

                {/* Scan Complete - Ready for Consultation */}
                {filteredGroupedAppointments.scanComplete.length > 0 && (
                  <div>
                    <SectionHeader
                      title="Ready for Consultation"
                      count={filteredGroupedAppointments.scanComplete.length}
                      icon={<CheckCircle2 size={15} />}
                      variant="success"
                    />
                    <div className="space-y-2.5">
                      {filteredGroupedAppointments.scanComplete.map(apt => (
                        <PatientCard key={apt.id} appointment={apt} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </ScrollArea>
        </>
      )}
      {/* Quick Prescription Dialog */}
      {selectedRxAppointment && doctorId && (
        <QuickPrescriptionDialog
          open={!!selectedRxAppointment}
          onOpenChange={(open) => !open && setSelectedRxAppointment(null)}
          patientId={selectedRxAppointment.patientId}
          patientName={selectedRxAppointment.patientName}
          doctorId={doctorId}
          appointmentId={selectedRxAppointment.id}
        />
      )}

      {/* BCA Capture Dialog */}
      {selectedBcaAppointment && (
        <DocumentCaptureDialog
          open={!!selectedBcaAppointment}
          onClose={() => setSelectedBcaAppointment(null)}
          onCapture={(file) => handleBcaCapture(file, selectedBcaAppointment)}
          title="Capture BCA Report"
        />
      )}
    </div>
  );
};

export default DoctorConsultationCalendar;