import { allowedAppointmentStatuses } from '@/lib/appointments/statusFlow';
import { useClinic } from '@/hooks/useClinic';
import React, { useMemo, useState } from 'react';
import { addDays, format, isToday } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import {
  CalendarIcon, ChevronLeft, ChevronRight, Search, RefreshCw,
  Calendar as CalIcon, Syringe, FileText, Footprints,
  ChevronDown, ChevronUp, Stethoscope,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useBranchContext } from '@/contexts/BranchContext';
import { useAppointmentStatuses } from '@/hooks/useAppointmentStatuses';
import { useDoctorAppointmentsByDate, AppointmentActivity } from '@/doctor/hooks/useDoctorAppointmentsByDate';
import AppointmentDetailPanel from '@/components/patient-profile/tabs/AppointmentDetailPanel';
import StartVisitDrawer from '@/components/visit-workflow/StartVisitDrawer';
import { ensureConsentBeforeProcedure } from '@/hooks/useProcedureConsentGate';
import { ProcedureCheckInDialog } from '@/doctor/components/procedures/ProcedureCheckInDialog';
import { ensureSessionForAppointment, loadProcedureSession } from '@/lib/procedureSession';

type TypeFilter = 'all' | 'appointment' | 'walkin' | 'procedure' | 'session';

const typeIcon: Record<AppointmentActivity['type'], React.ElementType> = {
  appointment: CalIcon,
  walkin: Footprints,
  procedure: Syringe,
  session: FileText,
};

const typeColors: Record<AppointmentActivity['type'], string> = {
  appointment: 'text-category-cosmetic bg-category-cosmetic-light',
  walkin: 'text-scoring-average bg-scoring-average/10',
  procedure: 'text-category-medicine bg-category-medicine-light',
  session: 'text-category-skin bg-category-skin-light',
};

// Forward-only status workflow (mirrors calendar STATUS_WORKFLOW order)
const STATUS_FLOW = [
  'booked', 'checked_in', 'ai_scan', 'scan_done',
  'consultation_started', 'in_progress', 'pay_pending', 'completed',
];
const TERMINAL_STATUSES = ['completed', 'cancelled', 'no_show', 'dropped', 'voided'];
const VISIT_PRE = ['booked', 'checked_in', 'ai_scan', 'scan_done', 'consultation_started'];
const VISIT_IN = ['in_progress', 'pay_pending'];

export default function DoctorAppointmentsToday() {
  const navigate = useNavigate();
  const { user } = useDoctorAuth();
  const { selectedBranchId } = useBranchContext();
  const { getStatusColors, getStatusLabel, statuses } = useAppointmentStatuses();
  const qc = useQueryClient();

  const [date, setDate] = useState<Date>(new Date());
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [visitDrawer, setVisitDrawer] = useState<{
    open: boolean; appointmentId: string; patientId: string;
    appointmentDate: string; appointmentType?: string; patientName?: string;
  } | null>(null);

  const { clinic: currentClinic } = useClinic();
  const [checkInSession, setCheckInSession] = useState<any>(null);
  const openCheckIn = (sess: any) => { if (sess) setCheckInSession(sess); };

  const { data: activities = [], isLoading, refetch, isFetching } =
    useDoctorAppointmentsByDate(user?.id, selectedBranchId || 'all', date, currentClinic?.id);

  const filtered = useMemo(() => {
    return activities.filter(a => {
      if (typeFilter !== 'all' && a.type !== typeFilter) return false;
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (search && !a.patientName.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    }).sort((x, y) => new Date(x.time).getTime() - new Date(y.time).getTime());
  }, [activities, typeFilter, statusFilter, search]);

  const typeCounts = useMemo(() => {
    const c = { all: activities.length, appointment: 0, walkin: 0, procedure: 0, session: 0 } as Record<string, number>;
    activities.forEach(a => { c[a.type] = (c[a.type] || 0) + 1; });
    return c;
  }, [activities]);

  const updateApptStatus = async (id: string, newStatus: string) => {
    if (!currentClinic?.id) { toast.error('Select a clinic'); return; }
    const updateData: Record<string, any> = { status: newStatus, room_overlap_confirmed: true };
    const now = new Date().toISOString();
    if (newStatus === 'checked_in') updateData.checked_in_at = now;
    if (newStatus === 'completed') updateData.service_completed_at = now;

    const { error } = await supabase.from('appointments').update(updateData as any).eq('id', id).eq('clinic_id', currentClinic.id);
    if (error) {
      toast.error('Failed to update status', { description: error.message });
      return;
    }
    toast.success(`Status updated to ${getStatusLabel(newStatus)}`);
    qc.invalidateQueries({ queryKey: ['doctor-appointments-by-date'] });
  };

  const getAllowedNextStatusCodes = allowedAppointmentStatuses;

  const renderStatusBadge = (a: AppointmentActivity) => {
    if (!a.status) return <Badge variant="outline">—</Badge>;
    if (a.type === 'appointment' || a.type === 'walkin') {
      const c = getStatusColors(a.status);
      return (
        <Badge variant="outline" className={cn(c.bg, c.text, c.border, 'capitalize')}>
          {getStatusLabel(a.status)}
        </Badge>
      );
    }
    return <Badge variant="outline" className="capitalize">{a.status.replace(/_/g, ' ')}</Badge>;
  };

  const openInNewTab = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const normalizeScanType = (t?: string) => {
    const v = (t || '').toLowerCase();
    if (v.includes('hair')) return 'hair';
    if (v.includes('skin')) return 'skin';
    return 'facial';
  };

  const scanReportUrl = (a: AppointmentActivity) => {
    if (!a.scanReport || !a.patientId) return null;
    const params = new URLSearchParams({ patientId: a.patientId });
    if (a.scanReport.sessionId) params.set('sessionId', a.scanReport.sessionId);
    if (a.scanReport.appointmentId || a.id) params.set('appointmentId', a.scanReport.appointmentId || a.id);
    const reportId = a.scanReport.analysisId || a.scanReport.sessionId || a.id;
    return `/doctor/report/${normalizeScanType(a.scanReport.type)}/${reportId}?${params.toString()}`;
  };

  const visitButtonFor = (a: AppointmentActivity) => {
    if (!a.patientId) return null;

    // ─── Procedure: Start Procedure (gated by consent) ───
    if (a.type === 'procedure') {
      const status = a.status || 'scheduled';
      if (status === 'completed' || status === 'cancelled') {
        return (
          <Button size="sm" variant="outline" className="h-8 gap-1.5"
            onClick={(e) => { e.stopPropagation(); openInNewTab(`/doctor/case-sheet/${a.patientId}?procedureSessionId=${a.id}`); }}>
            <Syringe className="h-3.5 w-3.5" /> Review
          </Button>
        );
      }
      const isResume = status === 'in_progress' || status === 'checked_in';
      const label = isResume ? 'Resume Procedure' : 'Start Procedure';

      const onClick = async (e: React.MouseEvent) => {
        e.stopPropagation();
        // Start and Resume both use the step-by-step procedure flow;
        // it opens at the step the session is waiting on.
        const sess = await loadProcedureSession(a.id);
        if (!sess) { toast.error('Could not load this procedure session'); return; }
        openCheckIn(sess);
      };

      return (
        <Button size="sm" variant="default" className="h-8 gap-1.5 bg-category-medicine hover:bg-category-medicine/90" onClick={onClick}>
          <Syringe className="h-3.5 w-3.5" /> {label}
        </Button>
      );
    }

    // ─── Appointment / Walk-in: Start Consultation ───
    if (a.type !== 'appointment' && a.type !== 'walkin') return null;
    const status = a.status || 'booked';
    if (TERMINAL_STATUSES.includes(status) && status !== 'completed') return null;

    const isResume = VISIT_IN.includes(status) || status === 'consultation_started';
    const isReview = status === 'completed';
    const label = isReview ? 'Review' : status === 'pay_pending' ? 'Collect payment' : isResume ? 'Resume' : 'Start Consultation';

    const onClick = async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!isReview && status !== 'pay_pending' && /procedure|package|session/i.test(a.description || '')) {
        try {
          const sess = await ensureSessionForAppointment(a.id);
          if (sess) { openCheckIn(sess); return; }
        } catch { /* fall back to consultation flow */ }
      }
      // Resume opens the step the visit is actually waiting on: a visit that is
      // only waiting for payment goes to the patient's invoices, not the case sheet.
      const url = status === 'pay_pending'
        ? `/doctor/patient/${a.patientId}?tab=invoices&appointmentId=${a.id}`
        : `/doctor/case-sheet/${a.patientId}?appointmentId=${a.id}`;
      if (!isResume && !isReview) {
        if (!currentClinic?.id) { toast.error('Select a clinic'); return; }
        // Forward status to consultation_started
        const { error } = await supabase
          .from('appointments')
          .update({ status: 'consultation_started' })
          .eq('id', a.id).eq('clinic_id', currentClinic.id);
        if (error) {
          toast.error('Failed to start consultation', { description: error.message });
          return;
        }
        qc.invalidateQueries({ queryKey: ['doctor-appointments-by-date'] });
      }
      openInNewTab(url);
    };

    return (
      <Button size="sm" variant="default" className="h-8 gap-1.5" onClick={onClick}>
        <Stethoscope className="h-3.5 w-3.5" /> {label}
      </Button>
    );
  };

  return (
    <div className="p-4 space-y-4">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">
            {isToday(date) ? "Today's schedule" : format(date, 'EEEE, MMM d, yyyy')}
            {' • '}
            {filtered.length} of {activities.length} items
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => setDate(addDays(date, -1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="min-w-[180px] justify-start">
                <CalendarIcon className="h-4 w-4 mr-2" />
                {format(date, 'EEE, MMM d, yyyy')}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <Calendar
                mode="single"
                selected={date}
                onSelect={(d) => d && setDate(d)}
                initialFocus
                className={cn('p-3 pointer-events-auto')}
              />
            </PopoverContent>
          </Popover>
          <Button variant="outline" size="icon" onClick={() => setDate(addDays(date, 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setDate(new Date())}>Today</Button>
          <Button variant="ghost" size="icon" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={cn('h-4 w-4', isFetching && 'animate-spin')} />
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl border bg-card">
        {(['all', 'appointment', 'walkin', 'procedure', 'session'] as TypeFilter[]).map(t => (
          <Button
            key={t}
            size="sm"
            variant={typeFilter === t ? 'default' : 'outline'}
            onClick={() => setTypeFilter(t)}
            className="capitalize"
          >
            {t === 'all' ? 'All' : t === 'walkin' ? 'Walk-in' : t}
            <span className="ml-1.5 text-xs opacity-70">({typeCounts[t] || 0})</span>
          </Button>
        ))}
        <div className="h-6 w-px bg-border mx-1" />
        <select
          className="h-9 rounded-md border bg-background px-3 text-sm"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All Statuses</option>
          {statuses.map(s => (
            <option key={s.id} value={s.status_code}>{s.status_name}</option>
          ))}
        </select>
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search patient..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="space-y-2">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-14 rounded-lg bg-muted animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border bg-card p-12 text-center text-muted-foreground">
          <CalIcon className="h-10 w-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm font-medium">No appointments match the current filters</p>
        </div>
      ) : (
        <div className="rounded-xl border bg-card overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[90px]">Time</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Details</TableHead>
                <TableHead className="w-[90px]">Duration</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[260px] text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(a => {
                const Icon = typeIcon[a.type];
                const expandable = a.type === 'appointment';
                const isExpanded = expandable && expandedId === a.id;
                const allowedCodes = getAllowedNextStatusCodes(a.status);
                const allowedStatuses = statuses.filter(s => allowedCodes.includes(s.status_code));
                return (
                  <React.Fragment key={`${a.type}-${a.id}`}>
                    <TableRow
                      className={cn(expandable && 'cursor-pointer', isExpanded && 'border-b-0 bg-muted/30')}
                      onClick={() => expandable && setExpandedId(isExpanded ? null : a.id)}
                    >
                      <TableCell className="text-sm font-medium">
                        {format(new Date(a.time), 'h:mm a')}
                      </TableCell>
                      <TableCell>
                        <button
                          className="text-sm font-medium hover:underline text-left"
                          onClick={(e) => { e.stopPropagation(); a.patientId && openInNewTab(`/doctor/patient/${a.patientId}`); }}
                        >
                          {a.patientName}
                        </button>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={cn('gap-1 capitalize', typeColors[a.type])}>
                          <Icon className="h-3 w-3" />
                          {a.type === 'walkin' ? 'Walk-in' : a.type}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground capitalize">
                        {a.description}
                      </TableCell>
                      <TableCell className="text-sm whitespace-nowrap">
                        {a.durationMinutes ? `${a.durationMinutes} min` : '—'}
                      </TableCell>

                      <TableCell>{renderStatusBadge(a)}</TableCell>
                      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-1 justify-end">
                          {visitButtonFor(a)}
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button size="sm" variant="ghost">More</Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {a.patientId && (
                                <DropdownMenuItem onClick={() => openInNewTab(`/doctor/patient/${a.patientId}`)}>
                                  Open patient
                                </DropdownMenuItem>
                              )}
                              {a.patientId && (a.type === 'appointment' || a.type === 'walkin') && (
                                <>
                                  <DropdownMenuItem
                                    onClick={() => openInNewTab(`/doctor/case-sheet/${a.patientId}?appointmentId=${a.id}`)}
                                  >
                                    Open DermaSheet
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => setVisitDrawer({
                                      open: true,
                                      appointmentId: a.id,
                                      patientId: a.patientId!,
                                      appointmentDate: a.time,
                                      appointmentType: a.description,
                                      patientName: a.patientName,
                                    })}
                                  >
                                    Visit checklist
                                  </DropdownMenuItem>
                                </>
                              )}
                              {a.patientId && a.type === 'procedure' && (
                                <DropdownMenuItem
                                  onClick={() => openInNewTab(`/doctor/case-sheet/${a.patientId}?procedureSessionId=${a.id}&tab=consent`)}
                                >
                                  Open Consent
                                </DropdownMenuItem>
                              )}
                              {scanReportUrl(a) && (
                                <DropdownMenuItem
                                  onClick={() => openInNewTab(scanReportUrl(a) || '')}
                                >
                                  View Scan Report
                                </DropdownMenuItem>
                              )}
                              {(a.type === 'appointment' || a.type === 'walkin') && allowedStatuses.length > 0 && (
                                <>
                                  <DropdownMenuSeparator />
                                  {allowedStatuses.map(s => (
                                    <DropdownMenuItem
                                      key={s.id}
                                      onClick={() => updateApptStatus(a.id, s.status_code)}
                                    >
                                      Mark as {s.status_name}
                                    </DropdownMenuItem>
                                  ))}
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                          {expandable && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={(e) => { e.stopPropagation(); setExpandedId(isExpanded ? null : a.id); }}
                            >
                              {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                    {isExpanded && a.patientId && (
                      <TableRow>
                        <TableCell colSpan={7} className="p-0 bg-muted/20">
                          <AppointmentDetailPanel
                            appointmentId={a.id}
                            patientId={a.patientId}
                            appointmentDate={a.time}
                          />
                        </TableCell>
                      </TableRow>
                    )}
                  </React.Fragment>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {checkInSession && (
        <ProcedureCheckInDialog
          open={!!checkInSession}
          onOpenChange={(o) => { if (!o) { setCheckInSession(null); qc.invalidateQueries({ queryKey: ['doctor-appointments-by-date'] }); } }}
          onCheckInSuccess={() => qc.invalidateQueries({ queryKey: ['doctor-appointments-by-date'] })}
          session={checkInSession}
        />
      )}

      {visitDrawer && (
        <StartVisitDrawer
          open={visitDrawer.open}
          onOpenChange={(o) => setVisitDrawer(o ? visitDrawer : null)}
          appointmentId={visitDrawer.appointmentId}
          patientId={visitDrawer.patientId}
          appointmentDate={visitDrawer.appointmentDate}
          appointmentType={visitDrawer.appointmentType}
          patientName={visitDrawer.patientName}
        />
      )}
    </div>
  );
}
