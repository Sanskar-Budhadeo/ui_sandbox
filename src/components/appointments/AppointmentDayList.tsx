import { allowedAppointmentStatuses } from '@/lib/appointments/statusFlow';
import { useClinic } from '@/hooks/useClinic';
import React, { useMemo, useState } from 'react';
import { addDays, format, isToday } from 'date-fns';
import {
  CalendarIcon, ChevronLeft, ChevronRight, Search, RefreshCw,
  Calendar as CalIcon, Syringe, FileText, Footprints, Stethoscope,
  ChevronDown, ChevronUp, IndianRupee, User,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuTrigger, DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAppointmentStatuses } from '@/hooks/useAppointmentStatuses';
import type { ClinicAppointmentActivity } from '@/hooks/useClinicAppointmentsByDate';
import AppointmentDetailPanel from '@/components/patient-profile/tabs/AppointmentDetailPanel';

type TypeFilter = 'all' | 'appointment' | 'walkin' | 'procedure' | 'session';

const typeIcon: Record<ClinicAppointmentActivity['type'], React.ElementType> = {
  appointment: CalIcon,
  walkin: Footprints,
  procedure: Syringe,
  session: FileText,
};

const typeColors: Record<ClinicAppointmentActivity['type'], string> = {
  appointment: 'text-category-cosmetic bg-category-cosmetic-light',
  walkin: 'text-scoring-average bg-scoring-average/10',
  procedure: 'text-category-medicine bg-category-medicine-light',
  session: 'text-category-skin bg-category-skin-light',
};

const STATUS_FLOW = [
  'booked', 'checked_in', 'ai_scan', 'scan_done',
  'consultation_started', 'in_progress', 'pay_pending', 'completed',
];
const TERMINAL_STATUSES = ['completed', 'cancelled', 'no_show', 'dropped', 'voided'];

export interface AppointmentDayListProps {
  clinicId?: string;
  activities: ClinicAppointmentActivity[];
  isLoading?: boolean;
  isFetching?: boolean;
  date: Date;
  onDateChange: (date: Date) => void;
  onRefresh?: () => void;
  showDoctorColumn?: boolean;
  /** Base route used for patient / case-sheet links (e.g. '/staff', '/doctor') */
  patientBasePath?: string;
  onCreateInvoice?: (activity: ClinicAppointmentActivity) => void;
  onViewInvoice?: (activity: ClinicAppointmentActivity) => void;
  onCollectPayment?: (activity: ClinicAppointmentActivity) => void;
  onJumpToCalendar?: (activity: ClinicAppointmentActivity) => void;
  invalidateQueryKey?: string;
}

export const AppointmentDayList: React.FC<AppointmentDayListProps> = ({
  clinicId: explicitClinicId,
  activities,
  isLoading,
  isFetching,
  date,
  onDateChange,
  onRefresh,
  showDoctorColumn = false,
  patientBasePath,
  onCreateInvoice,
  onViewInvoice,
  onCollectPayment,
  onJumpToCalendar,
  invalidateQueryKey = 'clinic-appointments-by-date',
}) => {
  const { getStatusColors, getStatusLabel, statuses } = useAppointmentStatuses();
  const qc = useQueryClient();
  const { clinic } = useClinic();
  const clinicId = explicitClinicId || clinic?.id;

  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activities.filter(a => {
      if (typeFilter !== 'all' && a.type !== typeFilter) return false;
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (
        q &&
        !a.patientName.toLowerCase().includes(q) &&
        !(a.doctorName || '').toLowerCase().includes(q) &&
        !(a.patientCode || '').toLowerCase().includes(q)
      ) return false;
      return true;
    });
  }, [activities, typeFilter, statusFilter, search]);

  const typeCounts = useMemo(() => {
    const c: Record<string, number> = { all: activities.length, appointment: 0, walkin: 0, procedure: 0, session: 0 };
    activities.forEach(a => { c[a.type] = (c[a.type] || 0) + 1; });
    return c;
  }, [activities]);

  const colCount = showDoctorColumn ? 8 : 7;

  const openInNewTab = (url: string) => window.open(url, '_blank', 'noopener,noreferrer');

  const patientProfileUrl = (patientId?: string) => {
    if (!patientBasePath || !patientId) return null;
    return patientBasePath === '/staff' || patientBasePath === '/clinic-admin'
      ? `${patientBasePath}/patient-profile/${patientId}`
      : `${patientBasePath}/patient/${patientId}`;
  };

  const dermaSheetUrl = (a: ClinicAppointmentActivity) => {
    if (!patientBasePath || !a.patientId) return null;
    const base = `${patientBasePath}/case-sheet/${a.patientId}`;
    if (a.type === 'appointment' || a.type === 'walkin') {
      return `${base}?appointmentId=${a.id}`;
    }
    if (a.type === 'procedure') {
      return `${base}?procedureSessionId=${a.id}`;
    }
    return base;
  };

  const normalizeScanType = (t?: string) => {
    const v = (t || '').toLowerCase();
    if (v.includes('hair')) return 'hair';
    if (v.includes('skin')) return 'skin';
    return 'facial';
  };

  const scanReportUrl = (a: ClinicAppointmentActivity) => {
    if (!a.scanReport || !a.patientId) return null;
    const params = new URLSearchParams({ patientId: a.patientId });
    if (a.scanReport.sessionId) params.set('sessionId', a.scanReport.sessionId);
    if (a.scanReport.appointmentId || a.id) params.set('appointmentId', a.scanReport.appointmentId || a.id);
    const reportId = a.scanReport.analysisId || a.scanReport.sessionId || a.id;
    return `/doctor/report/${normalizeScanType(a.scanReport.type)}/${reportId}?${params.toString()}`;
  };

  const updateApptStatus = async (id: string, newStatus: string) => {
    if (!clinicId) { toast.error('Select a clinic'); return; }
    const updateData: Record<string, any> = { status: newStatus, room_overlap_confirmed: true };
    const now = new Date().toISOString();
    if (newStatus === 'checked_in') updateData.checked_in_at = now;
    if (newStatus === 'completed') {
      updateData.service_completed_at = now;
    } else {
      updateData.service_completed_at = null;
      if (newStatus === 'booked' || newStatus === 'scheduled') {
        updateData.checked_in_at = null;
        updateData.service_started_at = null;
      }
    }

    const { error } = await supabase.from('appointments').update(updateData as any).eq('id', id).eq('clinic_id', clinicId);
    if (error) {
      toast.error('Failed to update status', { description: error.message });
      return;
    }
    toast.success(`Status updated to ${getStatusLabel(newStatus)}`);
    qc.invalidateQueries({ queryKey: [invalidateQueryKey] });
  };

  const getAllowedNextStatusCodes = allowedAppointmentStatuses;

  const renderStatusBadge = (a: ClinicAppointmentActivity) => {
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

  const primaryActionFor = (a: ClinicAppointmentActivity) => {
    if (a.type !== 'appointment' && a.type !== 'walkin') return null;
    const status = a.status || 'booked';
    if (status === 'booked') {
      return (
        <Button size="sm" className="h-8 gap-1.5" onClick={() => updateApptStatus(a.id, 'checked_in')}>
          <Stethoscope className="h-3.5 w-3.5" /> Check In
        </Button>
      );
    }
    if (status === 'pay_pending' && onCollectPayment) {
      return (
        <Button size="sm" className="h-8 gap-1.5" onClick={() => onCollectPayment(a)}>
          <IndianRupee className="h-3.5 w-3.5" /> Collect
        </Button>
      );
    }
    return null;
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {isToday(date) ? "Today's schedule" : format(date, 'EEEE, MMM d, yyyy')}
          {' • '}{filtered.length} of {activities.length} items
        </p>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" size="icon" onClick={() => onDateChange(addDays(date, -1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="min-w-[170px] justify-start">
                <CalendarIcon className="h-4 w-4 mr-2" />
                {format(date, 'EEE, MMM d, yyyy')}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0 z-popup bg-popover" align="end">
              <Calendar
                mode="single"
                selected={date}
                onSelect={(d) => d && onDateChange(d)}
                initialFocus
                className={cn('p-3 pointer-events-auto')}
              />
            </PopoverContent>
          </Popover>
          <Button variant="outline" size="icon" onClick={() => onDateChange(addDays(date, 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => onDateChange(new Date())}>Today</Button>
          {onRefresh && (
            <Button aria-label="Refresh" variant="ghost" size="icon" onClick={onRefresh} disabled={isFetching}>
              <RefreshCw className={cn('h-4 w-4', isFetching && 'animate-spin')} />
            </Button>
          )}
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
            placeholder="Search patient or doctor..."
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
            <TableHeader className="sticky top-0 z-10 bg-card shadow-sm">
              <TableRow>
                <TableHead className="w-[90px]">Time</TableHead>
                <TableHead>Patient</TableHead>
                {showDoctorColumn && <TableHead>Doctor</TableHead>}
                <TableHead>Type</TableHead>
                <TableHead>Details</TableHead>
                <TableHead className="w-[90px]">Duration</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(a => {
                const Icon = typeIcon[a.type];
                const expandable = a.type === 'appointment' || a.type === 'walkin';
                const isExpanded = expandable && expandedId === a.id;
                const allowedCodes = getAllowedNextStatusCodes(a.status);
                const allowedStatuses = statuses.filter(s => allowedCodes.includes(s.status_code));
                return (
                  <React.Fragment key={`${a.type}-${a.id}`}>
                    <TableRow
                      className={cn(expandable && 'cursor-pointer', isExpanded && 'border-b-0 bg-muted/30')}
                      onClick={() => expandable && setExpandedId(isExpanded ? null : a.id)}
                    >
                      <TableCell className="text-sm font-medium whitespace-nowrap">
                        {format(new Date(a.time), 'h:mm a')}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-0.5">
                          {patientProfileUrl(a.patientId) ? (
                            <button
                              className="text-sm font-medium hover:underline text-left"
                              onClick={(e) => { e.stopPropagation(); openInNewTab(patientProfileUrl(a.patientId)!); }}
                            >
                              {a.patientName}
                            </button>
                          ) : (
                            <span className="text-sm font-medium">{a.patientName}</span>
                          )}
                          {a.patientCode ? (
                            <span className="font-mono text-xs text-muted-foreground flex items-center gap-1">
                              <span className="px-1.5 py-0.5 rounded bg-muted text-[11px] font-semibold text-foreground border border-border/60">
                                #{a.patientCode}
                              </span>
                            </span>
                          ) : null}
                        </div>
                      </TableCell>
                      {showDoctorColumn && (
                        <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                          {a.doctorName || '—'}
                        </TableCell>
                      )}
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
                      <TableCell className="text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          {primaryActionFor(a)}
                          {patientProfileUrl(a.patientId) && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 px-2.5 text-xs gap-1.5 shrink-0"
                              onClick={() => openInNewTab(patientProfileUrl(a.patientId)!)}
                            >
                              <User className="h-3.5 w-3.5" />
                              Profile
                            </Button>
                          )}
                          {dermaSheetUrl(a) && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 px-2.5 text-xs gap-1.5 shrink-0"
                              onClick={() => openInNewTab(dermaSheetUrl(a)!)}
                            >
                              <FileText className="h-3.5 w-3.5" />
                              DermaSheet
                            </Button>
                          )}
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button size="sm" variant="ghost" className="h-8 px-2.5 text-xs shrink-0">More</Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="z-popup bg-popover">
                              {patientProfileUrl(a.patientId) && (
                                <DropdownMenuItem onClick={() => openInNewTab(patientProfileUrl(a.patientId)!)}>
                                  Open patient
                                </DropdownMenuItem>
                              )}
                              {dermaSheetUrl(a) && (
                                <DropdownMenuItem onClick={() => openInNewTab(dermaSheetUrl(a)!)}>
                                  Open DermaSheet
                                </DropdownMenuItem>
                              )}
                              {onJumpToCalendar && (
                                <DropdownMenuItem onClick={() => onJumpToCalendar(a)}>
                                  Show in calendar
                                </DropdownMenuItem>
                              )}
                              {onViewInvoice && (a.invoiceId || a.paymentStatus === 'paid') ? (
                                <DropdownMenuItem onClick={() => onViewInvoice(a)}>
                                  View invoice
                                </DropdownMenuItem>
                              ) : (
                                onCreateInvoice && (
                                  <DropdownMenuItem onClick={() => onCreateInvoice(a)}>
                                    Create invoice
                                  </DropdownMenuItem>
                                )
                              )}
                              {onCollectPayment && (
                                <DropdownMenuItem onClick={() => onCollectPayment(a)}>
                                  Collect payment
                                </DropdownMenuItem>
                              )}
                              {scanReportUrl(a) && (
                                <DropdownMenuItem
                                  onClick={() => openInNewTab(scanReportUrl(a) || '')}
                                >
                                  View scan report
                                </DropdownMenuItem>
                              )}
                              {(a.type === 'appointment' || a.type === 'walkin') && allowedStatuses.length > 0 && (
                                <>
                                  <DropdownMenuSeparator />
                                  {allowedStatuses.map(s => (
                                    <DropdownMenuItem key={s.id} onClick={() => updateApptStatus(a.id, s.status_code)}>
                                      Mark as {s.status_name}
                                    </DropdownMenuItem>
                                  ))}
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                          {expandable ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 shrink-0"
                              onClick={(e) => { e.stopPropagation(); setExpandedId(isExpanded ? null : a.id); }}
                            >
                              {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                            </Button>
                          ) : (
                            <span className="w-7 shrink-0" aria-hidden="true" />
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                    {isExpanded && a.patientId && (
                      <TableRow>
                        <TableCell colSpan={colCount} className="p-0 bg-muted/20">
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
    </div>
  );
};

export default AppointmentDayList;
