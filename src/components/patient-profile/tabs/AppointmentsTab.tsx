import { useClinicAdminAuth } from '@/shared/hooks/useClinicAdminAuth';
import React, { useState, useEffect } from 'react';
import { useTabListControls, TabFilterBar, TabPager, countBy } from '../components/TabListControls';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import AppointmentDetailPanel from './AppointmentDetailPanel';
import { useVisitCompleteness } from '../hooks/useVisitCompleteness';
import VisitCompletenessBadge from '../components/VisitCompletenessBadge';
import { appointmentServiceLabel, rebookingOrigin } from '@/lib/bookedServiceEntries';

interface Props { patientId: string; appointmentId?: string | null; }

const AppointmentsTab: React.FC<Props> = ({ patientId, appointmentId }) => {
  const { clinicId } = useClinicAdminAuth();
  const [expandedId, setExpandedId] = useState<string | null>(appointmentId || null);

  useEffect(() => {
    if (appointmentId) {
      setExpandedId(appointmentId);
      setTimeout(() => {
        document.getElementById(`appt-row-${appointmentId}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }, 150);
    }
  }, [appointmentId]);

  const { data: appointments, isLoading } = useQuery({
    queryKey: ['patient-appointments-tab', patientId, clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase
        .from('appointments')
        .select('id, appointment_date, appointment_type, notes, status, duration_minutes, doctor_id, profiles!appointments_doctor_id_fkey(full_name), appointment_services(service_name, price, procedure_id)')
        .eq('patient_id', patientId).eq('clinic_id', clinicId)
        .order('appointment_date', { ascending: false })
        .limit(100);
      return data || [];
    },
  });

  const statusColors: Record<string, string> = {
    booked: 'bg-scoring-average/10 text-scoring-average',
    checked_in: 'bg-scoring-good/10 text-scoring-good',
    in_progress: 'bg-category-cosmetic/10 text-category-cosmetic',
    completed: 'bg-scoring-excellent/10 text-scoring-excellent',
    cancelled: 'bg-muted text-muted-foreground',
    no_show: 'bg-scoring-poor/10 text-scoring-poor',
  };

  const { data: completeness, isLoading: completenessLoading } = useVisitCompleteness(
    patientId,
    appointments?.filter((a: any) => a.status === 'completed').map((a: any) => ({ id: a.id, appointment_date: a.appointment_date }))
  );

  const c = useTabListControls<any>(appointments, { getSearchText: (a) => `${appointmentServiceLabel(a)} ${rebookingOrigin(a.notes)} ${a.profiles?.full_name || ''}`, getStatus: (a) => a.status });

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading appointments...</div>;

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-foreground">Appointments ({appointments?.length || 0})</h3>
      {(() => {
        const list: any[] = appointments || [];
        const today = new Date(); today.setHours(0, 0, 0, 0);
        const upcoming = list
          .filter((a) => a.appointment_date && new Date(a.appointment_date) >= today && !['cancelled', 'no_show', 'completed'].includes(a.status))
          .sort((a, b) => String(a.appointment_date).localeCompare(String(b.appointment_date)));
        const next = upcoming[0];
        const done = list.filter((a) => a.status === 'completed').length;
        const noShow = list.filter((a) => a.status === 'no_show').length;
        return (
          <div className="grid gap-3 md:grid-cols-3">
            <div className="relative overflow-hidden rounded-2xl bg-[#0a0a0a] p-5 shadow-xl md:col-span-2">
              <div className="absolute -top-8 -right-8 h-32 w-32 rounded-full bg-emerald-500/25 blur-3xl animate-pulse" />
              <p className="relative text-xs uppercase tracking-[0.3em] text-emerald-400">Next visit</p>
              {next ? (
                <div className="relative mt-2">
                  <p className="text-2xl font-bold text-primary-foreground">
                    {format(new Date(next.appointment_date), 'EEE, dd MMM yyyy')}{' · '}{format(new Date(next.appointment_date), 'hh:mm a')}
                  </p>
                  <p className="text-sm text-primary-foreground/60 capitalize">
                    {appointmentServiceLabel(next)}{next.profiles?.full_name ? ` with ${next.profiles.full_name}` : ''}
                  </p>
                  {rebookingOrigin(next.notes) && <p className="mt-1 text-xs text-primary-foreground/60">{rebookingOrigin(next.notes)}</p>}
                  {upcoming.length > 1 && <p className="mt-2 text-xs text-emerald-400">+{upcoming.length - 1} more upcoming</p>}
                </div>
              ) : (
                <p className="relative mt-2 text-sm text-primary-foreground/60">No upcoming visit booked</p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Completed</p><p className="text-xl font-bold">{done}</p></div>
              <div className="rounded-2xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">No-shows</p><p className={`text-xl font-bold ${noShow > 0 ? 'text-destructive' : ''}`}>{noShow}</p></div>
            </div>
          </div>
        );
      })()}
      <TabFilterBar search={c.search} onSearch={c.setSearch} placeholder="Search type or provider" status={c.status} onStatus={c.setStatus} statusOptions={[{value:'booked',label:'Booked'},{value:'completed',label:'Completed'},{value:'cancelled',label:'Cancelled'},{value:'no_show',label:'No show'}]} counts={countBy(appointments, (a: any) => a.status)} />
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Time</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Provider</TableHead>
            <TableHead>Duration</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Completeness</TableHead>
            <TableHead></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {c.paginatedData.map((appt: any) => {
            const apptDate = appt.appointment_date ? new Date(appt.appointment_date) : null;
            const isExpanded = expandedId === appt.id;
            return (
              <React.Fragment key={appt.id}>
                <TableRow id={`appt-row-${appt.id}`} className={`cursor-pointer ${appt.id === appointmentId ? 'bg-primary/5' : ''} ${isExpanded ? 'border-b-0' : ''}`} onClick={() => setExpandedId(isExpanded ? null : appt.id)}>
                  <TableCell className="text-sm">{apptDate ? format(apptDate, 'dd MMM yyyy') : '-'}</TableCell>
                  <TableCell className="text-sm">{apptDate ? format(apptDate, 'hh:mm a') : '-'}</TableCell>
                  <TableCell className="text-sm font-medium">
                    {appointmentServiceLabel(appt)}
                    {rebookingOrigin(appt.notes) && <p className="mt-1 text-xs font-normal text-muted-foreground">{rebookingOrigin(appt.notes)}</p>}
                  </TableCell>
                  <TableCell className="text-sm">{appt.profiles?.full_name || '-'}</TableCell>
                  <TableCell className="text-sm">{appt.duration_minutes ? `${appt.duration_minutes} min` : '-'}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={`text-xs capitalize ${statusColors[appt.status] || ''}`}>
                      {appt.status?.replace(/_/g, ' ')}
                    </Badge>
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    {appt.status === 'completed'
                      ? <VisitCompletenessBadge row={completeness?.[appt.id]} loading={completenessLoading} />
                      : <span className="text-xs text-muted-foreground">-</span>}
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon" className="h-7 w-7" title={isExpanded ? 'Collapse' : 'Expand'} onClick={(e) => { e.stopPropagation(); setExpandedId(isExpanded ? null : appt.id); }}>
                      {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </Button>
                  </TableCell>
                </TableRow>
                {isExpanded && (
                  <TableRow>
                    <TableCell colSpan={8} className="p-0">
                      <AppointmentDetailPanel
                        appointmentId={appt.id}
                        patientId={patientId}
                        appointmentDate={appt.appointment_date}
                      />
                    </TableCell>
                  </TableRow>
                )}
              </React.Fragment>
            );
          })}
          {!c.filtered.length && (
            <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">No appointments found</TableCell></TableRow>
          )}
        </TableBody>
      </Table>
      <TabPager currentPage={c.currentPage} pageSize={c.pageSize} totalItems={c.totalItems} onPageChange={c.setCurrentPage} />
    </div>
  );
};

export default AppointmentsTab;
