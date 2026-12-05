import React from 'react';
import { useAppointmentStatuses } from '@/hooks/useAppointmentStatuses';

interface StatusLegendBarProps {
  className?: string;
}

export const StatusLegendBar: React.FC<StatusLegendBarProps> = ({ className }) => {
  const { legendItems, isLoading } = useAppointmentStatuses();

  if (isLoading) {
    return (
      <div className={`h-8 bg-muted/50 border-b flex items-center px-6 ${className}`}>
        <div className="h-3 w-48 bg-muted animate-pulse rounded" />
      </div>
    );
  }

  return (
    <div className={`h-8 bg-muted/50 border-b flex items-center px-6 gap-4 text-[10px] uppercase font-semibold tracking-wider text-muted-foreground ${className}`}>
      {legendItems.map(status => (
        <div key={status.label} className="flex items-center gap-1.5">
          <div className={`w-2.5 h-2.5 rounded ${status.color}`} />
          {status.label}
        </div>
      ))}
    </div>
  );
};
