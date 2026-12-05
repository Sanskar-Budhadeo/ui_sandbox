import React, { useMemo } from 'react';
import { useAppointmentStatuses } from '@/hooks/useAppointmentStatuses';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { SchedulerAppointment, Resource } from '../types';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { assignLanes } from '../utils/laneLayout';

interface Props {
  appointments: SchedulerAppointment[];
  resources: Resource[];
  startHour: number;
  endHour: number;
  slotInterval: number;
  onAppointmentClick?: (a: SchedulerAppointment, e: React.MouseEvent) => void;
  onAppointmentContextMenu?: (e: React.MouseEvent, a: SchedulerAppointment) => void;
  viewMode: 'by_provider' | 'by_room';
  scrollRef?: React.Ref<HTMLDivElement>;
}

const HOUR_WIDTH = 80;

export const HorizontalDayView: React.FC<Props> = ({
  appointments, resources, startHour, endHour, slotInterval,
  onAppointmentClick, onAppointmentContextMenu, viewMode, scrollRef,
}) => {
  const { getStatusColors } = useAppointmentStatuses();
  const totalMinutes = (endHour - startHour) * 60;
  const totalWidth = (endHour - startHour) * HOUR_WIDTH;

  const hours = useMemo(
    () => Array.from({ length: endHour - startHour }, (_, i) => startHour + i),
    [startHour, endHour]
  );

  const apptsByResource = useMemo(() => {
    const m = new Map<string, SchedulerAppointment[]>();
    resources.forEach((r) => m.set(r.id, []));
    appointments.forEach((a) => {
      const key = viewMode === 'by_provider' ? a.providerId : (a.resourceId || '');
      if (m.has(key)) m.get(key)!.push(a);
    });
    return m;
  }, [appointments, resources, viewMode]);

  if (resources.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">
        No {viewMode === 'by_provider' ? 'providers' : 'rooms'} available
      </div>
    );
  }

  return (
    <div ref={scrollRef} className="flex-1 overflow-auto bg-background/50">
      <div style={{ minWidth: totalWidth + 200 }}>
        {/* Time header */}
        <div className="sticky top-0 z-20 flex bg-card border-b border-border/40 shadow-sm">
          <div className="w-[200px] flex-shrink-0 border-r border-border/40 px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            {viewMode === 'by_provider' ? 'Provider' : 'Room'}
          </div>
          <div className="relative flex-1" style={{ width: totalWidth }}>
            <div className="flex">
              {hours.map((h) => (
                <div
                  key={h}
                  className="border-r border-border/30 px-2 py-2 text-[11px] font-semibold text-foreground/70"
                  style={{ width: HOUR_WIDTH, minWidth: HOUR_WIDTH }}
                >
                  {format(new Date().setHours(h, 0, 0, 0), 'h a')}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Rows */}
        {resources.map((r) => {
          const appts = apptsByResource.get(r.id) || [];
          return (
            <div key={r.id} className="flex border-b border-border/30 hover:bg-muted/20 transition-colors">
              {/* Resource label */}
              <div className="w-[200px] flex-shrink-0 border-r border-border/40 px-3 py-3 flex items-center gap-2">
                <Avatar className="w-7 h-7 ring-1 ring-border">
                  <AvatarImage src={r.avatarUrl} />
                  <AvatarFallback className="text-[10px] bg-primary/10 text-primary font-bold">
                    {r.name.split(' ').map((n) => n[0]).join('').slice(0, 2)}
                  </AvatarFallback>
                </Avatar>
                <div className="text-sm font-semibold truncate flex-1">{r.name}</div>
                {appts.length > 0 && (
                  <span className="text-[10px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded-full flex-shrink-0">
                    {appts.length}
                  </span>
                )}
              </div>

              {/* Timeline */}
              <div className="relative flex-1" style={{ width: totalWidth, height: 64 }}>
                {/* Hour gridlines */}
                <div className="absolute inset-0 flex pointer-events-none">
                  {hours.map((h) => (
                    <div
                      key={h}
                      className="border-r border-border/20"
                      style={{ width: HOUR_WIDTH, minWidth: HOUR_WIDTH }}
                    />
                  ))}
                </div>

                {/* Appointments */}
                {(() => {
                  const laneMap = assignLanes(appts);
                  const ROW_HEIGHT = 64;
                  return appts.map((a) => {
                    const minutesFromStart =
                      (a.startTime.getHours() - startHour) * 60 + a.startTime.getMinutes();
                    const left = (minutesFromStart / 60) * HOUR_WIDTH;
                    const width = Math.max((a.durationMinutes / 60) * HOUR_WIDTH - 2, 30);
                    if (left < 0 || left > totalWidth) return null;
                    const isCancelled = a.status === 'cancelled';
                    const lane = laneMap.get(a.id);
                    const laneCount = lane?.laneCount || 1;
                    const laneIndex = lane?.laneIndex || 0;
                    const laneHeight = (ROW_HEIGHT - 8) / laneCount;
                    const laneTop = 4 + laneIndex * laneHeight;
                    return (
                      <Button variant="ghost"
                        key={a.id}
                        onClick={(e) => { e.stopPropagation(); onAppointmentClick?.(a, e); }}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          onAppointmentContextMenu?.(e, a);
                        }}
                        className={cn(
                          'absolute block rounded-md border-l-4 px-2 py-1 text-left overflow-hidden transition-all',
                          'hover:shadow-md hover:z-10',
                          getStatusColors(a.status).bg, getStatusColors(a.status).text, getStatusColors(a.status).border,
                          isCancelled && 'line-through'
                        )}
                        style={{ left, width, top: laneTop, height: laneHeight - 2 }}
                        title={`${a.patientName} • ${format(a.startTime, 'h:mm a')} • ${a.durationMinutes}m`}
                      >
                        <div className="text-[11px] font-bold truncate leading-tight">
                          {a.patientName || 'Unknown'}{a.patientCode ? ` · ${a.patientCode}` : ''}
                        </div>
                        {laneHeight > 28 && (
                          <div className="text-[10px] text-muted-foreground truncate">
                            {format(a.startTime, 'h:mm a')} · {a.durationMinutes}m
                          </div>
                        )}
                      </Button>
                    );
                  });
                })()}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
