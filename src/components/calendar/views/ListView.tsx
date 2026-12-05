import React, { useMemo } from 'react';
import { useAppointmentStatuses } from '@/hooks/useAppointmentStatuses';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { SchedulerAppointment, Resource } from '../types';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Phone, Clock, User, Stethoscope } from 'lucide-react';

interface Props {
  appointments: SchedulerAppointment[];
  resources: Resource[];
  onAppointmentClick?: (a: SchedulerAppointment, e: React.MouseEvent) => void;
  onAppointmentContextMenu?: (e: React.MouseEvent, a: SchedulerAppointment) => void;
}

export const ListView: React.FC<Props> = ({
  appointments, resources, onAppointmentClick, onAppointmentContextMenu,
}) => {
  const { getStatusColors, getStatusLabel } = useAppointmentStatuses();
  const sorted = useMemo(
    () => [...appointments].sort(
      (a, b) => a.startTime.getTime() - b.startTime.getTime()
    ),
    [appointments]
  );

  const resourceMap = useMemo(() => {
    const m = new Map<string, Resource>();
    resources.forEach((r) => m.set(r.id, r));
    return m;
  }, [resources]);

  if (sorted.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-muted-foreground gap-2">
        <Clock className="w-8 h-8 opacity-40" />
        <span className="text-sm">No appointments for the selected date</span>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto bg-background/50 px-4 py-3">
      <div className="w-full space-y-2">
        <div className="flex items-center justify-between mb-2 px-1">
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Appointments
          </h3>
          <span className="text-[11px] font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
            {sorted.length}
          </span>
        </div>
        {sorted.map((apt, idx) => {
          const provider = resourceMap.get(apt.providerId);
          const room = apt.resourceId ? resourceMap.get(apt.resourceId) : undefined;
          const endTime = new Date(apt.startTime.getTime() + apt.durationMinutes * 60000);
          const colors = getStatusColors(apt.status);
          return (
            <div
              key={apt.id}
              onClick={(e) => onAppointmentClick?.(apt, e)}
              onContextMenu={(e) => {
                e.preventDefault();
                onAppointmentContextMenu?.(e, apt);
              }}
              style={{ animationDelay: `${Math.min(idx, 20) * 25}ms` }}
              className="card-minimal flex items-center gap-3 p-3 hover:shadow-md hover:border-primary/30 transition-all cursor-pointer animate-in fade-in slide-in-from-bottom-1 duration-300"
            >
              {/* Time */}
              <div className="w-20 flex-shrink-0 text-center">
                <div className="text-sm font-bold text-foreground">
                  {format(apt.startTime, 'h:mm a')}
                </div>
                <div className="text-[10px] text-muted-foreground">
                  {format(endTime, 'h:mm a')}
                </div>
              </div>

              {/* Patient */}
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <Avatar className="w-9 h-9 ring-1 ring-border">
                  <AvatarFallback className="text-xs bg-primary/10 text-primary font-bold">
                    {apt.patientName?.split(' ').map((n) => n[0]).join('').slice(0, 2) || '?'}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-foreground truncate">
                    {apt.patientName || 'Unknown'}
                  </div>
                  {apt.patientPhone && (
                    <div className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <Phone className="w-3 h-3" />
                      {apt.patientPhone}
                    </div>
                  )}
                </div>
              </div>

              {/* Provider */}
              {provider && (
                <div className="hidden md:flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
                  <Stethoscope className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className="truncate">{provider.name}</span>
                </div>
              )}

              {/* Room */}
              {room && (
                <div className="hidden lg:flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
                  <User className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className="truncate">{room.name}</span>
                </div>
              )}

              {/* Duration */}
              <div className="text-xs text-muted-foreground hidden sm:block">
                {apt.durationMinutes}m
              </div>

              {/* Status badge */}
              <span
                className={cn(
                  'text-[10px] font-semibold uppercase tracking-wide px-2 py-1 rounded-full border',
                  colors.bg, colors.text, colors.border
                )}
              >
                {getStatusLabel(apt.status)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
