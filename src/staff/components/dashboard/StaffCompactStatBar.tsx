import React from 'react';
import { Calendar, Users, Clock, CheckCircle, FlaskConical, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StatItem {
  label: string;
  value: string | number;
  icon: React.ElementType;
  highlight?: boolean;
}

interface StaffCompactStatBarProps {
  todayAppointments: number;
  checkedIn: number;
  pendingLabOrders: number;
  waitingQueue: number;
  completed: number;
}

export const StaffCompactStatBar: React.FC<StaffCompactStatBarProps> = ({
  todayAppointments,
  checkedIn,
  pendingLabOrders,
  waitingQueue,
  completed,
}) => {
  const stats: StatItem[] = [
    { label: 'Appointments', value: todayAppointments, icon: Calendar, highlight: true },
    { label: 'Checked In', value: checkedIn, icon: Users },
    { label: 'Pending Labs', value: pendingLabOrders, icon: FlaskConical },
    { label: 'Waiting', value: waitingQueue, icon: Clock },
    { label: 'Completed', value: completed, icon: CheckCircle },
  ];

  return (
    <div className="bg-card rounded-xl border border-border/50 p-3 shadow-sm">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className={cn(
                'flex items-center gap-3 p-2.5 rounded-lg transition-all',
                stat.highlight && 'bg-primary/5 border border-primary/10'
              )}
            >
              <div className={cn(
                'w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0',
                stat.highlight ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
              )}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium truncate">
                  {stat.label}
                </p>
                <span className={cn(
                  'text-lg font-bold',
                  stat.highlight ? 'text-primary' : 'text-foreground'
                )}>
                  {stat.value}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
