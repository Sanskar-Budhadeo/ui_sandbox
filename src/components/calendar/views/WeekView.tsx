import React, { useMemo } from 'react';
import { useAppointmentStatuses } from '@/hooks/useAppointmentStatuses';
import { Button } from '@/components/ui/button';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { addDays, format, startOfWeek } from 'date-fns';
import { cn } from '@/lib/utils';
import { SchedulerAppointment } from '../types';

interface Props {
  selectedDate: Date;
  /** Full scheduler appointments for the visible week (same data as Day view). */
  appointments: SchedulerAppointment[];
  orientation: 'vertical' | 'horizontal';
  onAppointmentClick?: (appointment: SchedulerAppointment) => void;
}



export const WeekView: React.FC<Props> = ({ selectedDate, appointments, orientation, onAppointmentClick }) => {
  const { getStatusColors, getStatusLabel } = useAppointmentStatuses();
  const weekStart = useMemo(() => startOfWeek(selectedDate, { weekStartsOn: 1 }), [selectedDate]);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);

  const byDay = useMemo(() => {
    const m = new Map<string, SchedulerAppointment[]>();
    days.forEach((d) => m.set(format(d, 'yyyy-MM-dd'), []));
    appointments
      .filter((a) => a.status !== 'cancelled')
      .slice()
      .sort((a, b) => a.startTime.getTime() - b.startTime.getTime())
      .forEach((a) => {
        const k = format(a.startTime, 'yyyy-MM-dd');
        m.get(k)?.push(a);
      });
    return m;
  }, [appointments, days]);

  const renderDayCell = (d: Date) => {
    const k = format(d, 'yyyy-MM-dd');
    const list = byDay.get(k) || [];
    const isToday = format(new Date(), 'yyyy-MM-dd') === k;
    return (
      <div
        key={k}
        className={cn(
          'flex flex-col min-w-0',
          orientation === 'vertical'
            ? 'border-r border-border/30 last:border-r-0 flex-1'
            : 'border-b border-border/30 last:border-b-0'
        )}
      >
        <div className={cn(
          'px-3 py-2 text-xs font-semibold sticky top-0 z-10 bg-card border-b border-border/30',
          isToday && 'text-primary bg-primary/5'
        )}>
          <div>{format(d, 'EEE')}</div>
          <div className="text-base font-bold">{format(d, 'd MMM')}</div>
          <div className="text-[10px] text-muted-foreground font-normal">
            {list.length} appt{list.length === 1 ? '' : 's'}
          </div>
        </div>
        <div className="p-2 space-y-1.5 overflow-y-auto flex-1">
          {list.length === 0 ? (
            <div className="text-[11px] text-muted-foreground/60 text-center py-4">—</div>
          ) : (
            list.map((a) => {
              const c = getStatusColors(a.status);
              return (
                <HoverCard key={a.id} openDelay={200} closeDelay={800}>
                <HoverCardTrigger asChild>
                <Button variant="ghost"
                  data-appointment-id={a.id}
                  onClick={() => onAppointmentClick?.(a)}
                  className={cn(
                    'h-auto block w-full text-left px-2 py-1.5 rounded-md border border-l-4 transition-shadow hover:shadow-md',
                    c.bg, c.border, c.text
                  )}
                >
                  <div className="text-[11px] font-bold">{format(a.startTime, 'h:mm a')}</div>
                  <div className="text-[11px] font-medium truncate">{a.patientName || 'Unknown'}</div>
                  {a.serviceName && <div className="text-[10px] opacity-80 truncate">{a.serviceName}</div>}
                  <div className="text-[9px] uppercase tracking-wide font-semibold opacity-80">{getStatusLabel(a.status)}</div>
                </Button>
                </HoverCardTrigger>
                <HoverCardContent className="w-64 text-xs space-y-1">
                  <div className="font-semibold text-sm">{a.patientName || 'Unknown'}{a.patientCode ? ` · ${a.patientCode}` : ''}</div>
                  {a.patientPhone && <div className="text-muted-foreground">{a.patientPhone}</div>}
                  <div>{format(a.startTime, 'EEE d MMM, h:mm a')}</div>
                  {a.serviceName && <div>Service: {a.serviceName}</div>}
                  {a.providerName && <div>Doctor: {a.providerName}</div>}
                  {a.resourceName && <div>Room: {a.resourceName}</div>}
                  <div>Status: {getStatusLabel(a.status)}</div>
                </HoverCardContent>
                </HoverCard>
              );
            })
          )}
        </div>
      </div>
    );
  };

  return (
    <div className={cn('flex-1 bg-background/50 overflow-auto', orientation === 'vertical' ? 'flex' : 'flex flex-col')}>
      {days.map(renderDayCell)}
    </div>
  );
};
