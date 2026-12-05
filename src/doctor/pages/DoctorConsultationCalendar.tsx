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
      <Card 
        className={cn(
          'hover:shadow-md transition-all border-l-4',
          needsScan ? 'border-l-amber-500 bg-amber-50/30' : 
          aiStatus === 'completed' ? 'border-l-green-500' : 'border-l-blue-500'
        )}
      >
        <CardContent className="p-4">
          {/* Header: Name + Badges */}
          <div className="flex items-start justify-between gap-2 mb-3">
            <div className="flex items-center gap-3">
              <Avatar className="h-10 w-10 bg-primary/10">
                <AvatarFallback className="text-sm font-semibold text-primary">
                  {appointment.patientName.split(' ').map(n => n[0]).join('').slice(0, 2)}
                </AvatarFallback>
              </Avatar>
              <div>
                <h4 className="font-semibold text-sm">{appointment.patientName}</h4>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  {appointment.patientPhone && (
                    <>
                      <Phone size={10} />
                      <span>{formatPhone(appointment.patientPhone)}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
            <div className="flex flex-col items-end gap-1">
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
                  <Badge variant="outline" className={cn('text-[10px] px-1.5 py-0', sc.bg, sc.text, sc.border)}>
                    {sl}
                  </Badge>
                );
              })()}
            </div>
              {/* Prior Doctor Visit Badge */}
              {appointment.hasPriorDoctorVisit && (
                <Badge variant="outline" className="text-[10px] gap-0.5 px-1.5 py-0 bg-category-medicine/10 text-category-medicine border-category-medicine/30">
                  <FileText size={10} />
                  Prior Rx
                </Badge>
              )}
            </div>

          {/* Services */}
          <div className="mb-3">
            <div className="text-xs font-medium text-muted-foreground mb-1">Services</div>
            <div className="text-sm">
              {appointment.mergedServiceNames && appointment.mergedServiceNames.length > 1
                ? appointment.mergedServiceNames.join(' + ')
                : appointment.serviceName}
            </div>
          </div>

          {/* Time Info */}
          <div className="flex items-center gap-4 text-xs text-muted-foreground mb-3">
            <div className="flex items-center gap-1">
              <Clock size={12} />
              <span>{format(appointment.startTime, 'h:mm a')}</span>
            </div>
            {appointment.checkedInAt && (
              <div className="flex items-center gap-1">
                <CheckCircle2 size={12} className="text-green-500" />
                <span>Checked in {getTimeSinceCheckIn(String(appointment.checkedInAt))}</span>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            {appointment.appointmentCategory === 'procedure' || appointment.procedureSessionId ? (
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  handleStartProcedure(appointment);
                }}
                className="flex-1 gap-1 bg-category-medicine hover:bg-category-medicine/90"
                title="Consent must be signed before starting"
              >
                <Syringe size={14} />
                Start Procedure
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenDermaSheet(appointment);
                }}
                className="flex-1 gap-1"
              >
                <Stethoscope size={14} />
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
              className="gap-1"
              title="Quick Prescription"
            >
              <Pill size={14} />
              Rx
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedBcaAppointment(appointment);
              }}
              className="gap-1"
              title="Capture BCA Report"
            >
              <Camera size={14} />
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
                className="gap-1 border-amber-300 text-amber-700 hover:bg-amber-50"
              >
                <ScanLine size={14} />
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
                className="gap-1"
              >
                <FileText size={14} />
                Report
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>
    );
  };

  const SectionHeader: React.FC<{ 
    title: string; 
    count: number; 
    icon: React.ReactNode;
    variant: 'warning' | 'info' | 'success';
  }> = ({ title, count, icon, variant }) => (
    <div className={cn(
      'flex items-center gap-2 py-2 px-3 rounded-lg mb-3',
      variant === 'warning' && 'bg-amber-100 text-amber-800',
      variant === 'info' && 'bg-blue-100 text-blue-800',
      variant === 'success' && 'bg-green-100 text-green-800'
    )}>
      {icon}
      <span className="font-semibold text-sm">{title}</span>
      <Badge variant="secondary" className="ml-auto">
        {count}
      </Badge>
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
    <div className="h-full flex flex-col">
      {/* Tab Toggle */}
      <div className="px-4 pt-4 pb-0">
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'queue' | 'all' | 'archived')}>
          <TabsList className="grid w-full max-w-md h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-3">
            <TabsTrigger value="queue" className="gap-1.5 text-xs">
              <Stethoscope size={14} />
              Today's Appointments
            </TabsTrigger>
            <TabsTrigger value="all" className="gap-1.5 text-xs">
              <Users size={14} />
              All Patients
            </TabsTrigger>
            <TabsTrigger value="archived" className="gap-1.5 text-xs">
              <Trash2 size={14} />
              Archived
              {archivedFiltered.length > 0 && (
                <Badge variant="secondary" className="ml-1 h-4 px-1 text-[10px]">
                  {archivedFiltered.length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>
        </Tabs>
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
          {/* Header Stats */}
          <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 px-4 py-3 border-b bg-card">
            <input
              type="date"
              value={format(selectedDate, 'yyyy-MM-dd')}
              onChange={(e) => {
                const v = e.target.value;
                if (v) setSelectedDate(new Date(v + 'T00:00:00'));
              }}
              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
              aria-label="Select date"
            />
            <div className="flex flex-wrap items-center gap-3">
              <div className="bg-muted p-0.5 rounded-md flex text-xs font-medium">
                <button 
                  onClick={() => setAppointmentSubTab('clinical')}
                  className={cn(
                    'px-3 py-1.5 rounded transition-all flex items-center gap-1.5',
                    appointmentSubTab === 'clinical' 
                      ? 'bg-background text-primary shadow-sm' 
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Stethoscope size={12} />
                  Clinical
                </button>
                <button 
                  onClick={() => setAppointmentSubTab('procedure')}
                  className={cn(
                    'px-3 py-1.5 rounded transition-all flex items-center gap-1.5',
                    appointmentSubTab === 'procedure' 
                      ? 'bg-background text-primary shadow-sm' 
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Syringe size={12} />
                  Procedure
                </button>
              </div>

              <Separator orientation="vertical" className="h-6 hidden sm:block" />

              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-primary" />
                <span className="text-sm font-medium whitespace-nowrap">
                  {filteredCheckedInAppointments.length} Patients Waiting
                </span>
              </div>

              <Separator orientation="vertical" className="h-6 hidden sm:block" />

              <div className="flex items-center gap-4 text-xs">
                <span className="flex items-center gap-1 text-amber-600 whitespace-nowrap">
                  <AlertCircle size={14} />
                  {filteredGroupedAppointments.needsScan.length} Need Scan
                </span>
                <span className="flex items-center gap-1 text-green-600 whitespace-nowrap">
                  <CheckCircle2 size={14} />
                  {filteredGroupedAppointments.scanComplete.length} Ready
                </span>
              </div>
            </div>

            {/* Filters & Actions (right-aligned) */}
            <div className="flex flex-nowrap items-center gap-2 ml-auto">
              <div className="relative">
                <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search patient name or phone…"
                  className="pl-7 h-8 text-xs w-[220px]"
                />
              </div>

              <div className="hidden md:flex items-center gap-1.5 text-xs text-muted-foreground bg-muted/50 px-2 py-1 rounded-md whitespace-nowrap">
                <Building2 size={12} />
                <span className="truncate max-w-[140px]">{currentBranchName}</span>
              </div>

              <Select value={serviceFilter} onValueChange={setServiceFilter}>
                <SelectTrigger className="w-[150px] h-8 text-xs">
                  <SelectValue placeholder="All Services" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Services</SelectItem>
                  {serviceTypes.map(type => (
                    <SelectItem key={type} value={type}>{type}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Button variant="outline" size="sm" onClick={() => fetchAppointments()} className="whitespace-nowrap">
                <RefreshCw size={14} className="mr-1" />
                Refresh
              </Button>
            </div>
          </div>

          {/* Patient List */}
          <ScrollArea className="flex-1 min-h-0 p-4 [&_[data-radix-scroll-area-thumb]]:bg-muted-foreground/40">
            {filteredCheckedInAppointments.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
                <User className="w-12 h-12 mb-3 opacity-30" />
                <p className="text-sm">No checked-in patients at the moment</p>
                <p className="text-xs mt-1 mb-3">Patients will appear here after check-in</p>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setActiveTab('all')}
                  className="gap-1.5"
                >
                  <Users size={14} />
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
                      icon={<AlertCircle size={16} />}
                      variant="warning"
                    />
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
                      icon={<Loader2 size={16} className="animate-spin" />}
                      variant="info"
                    />
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
                      icon={<CheckCircle2 size={16} />}
                      variant="success"
                    />
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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