import React from 'react';
import { Calendar, Users, Activity, IndianRupee, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useNavigate } from 'react-router-dom';

interface StatItem {
  label: string;
  value: string | number;
  change?: string;
  changeType?: 'positive' | 'negative' | 'neutral';
  icon: React.ElementType;
  onClick?: () => void;
}

interface CompactStatBarProps {
  todaysSessions: number;
  sessionsChange: string;
  sessionsChangeType: 'positive' | 'negative' | 'neutral';
  activePatients: number;
  todaysProcedures: number;
  todaysRevenue: number;
  monthlyRevenue: number;
  revenueChange: string;
  revenueChangeType: 'positive' | 'negative' | 'neutral';
}

const formatCurrency = (value: number): string => {
  if (value >= 100000) {
    return `₹${(value / 100000).toFixed(1)}L`;
  }
  if (value >= 1000) {
    return `₹${(value / 1000).toFixed(1)}K`;
  }
  return `₹${value.toLocaleString('en-IN')}`;
};

export const CompactStatBar: React.FC<CompactStatBarProps> = ({
  todaysSessions,
  sessionsChange,
  sessionsChangeType,
  activePatients,
  todaysProcedures,
  todaysRevenue,
  monthlyRevenue,
  revenueChange,
  revenueChangeType
}) => {
  const navigate = useNavigate();

  const stats: StatItem[] = [
    {
      label: 'Sessions',
      value: todaysSessions,
      change: sessionsChange,
      changeType: sessionsChangeType,
      icon: Calendar,
      onClick: () => navigate('/doctor/sessions')
    },
    {
      label: 'Patients',
      value: activePatients,
      icon: Users,
      onClick: () => navigate('/doctor/patients')
    },
    {
      label: 'Procedures',
      value: todaysProcedures,
      icon: Activity,
      onClick: () => navigate('/doctor/calendar')
    },
    {
      label: 'Today',
      value: formatCurrency(todaysRevenue),
      icon: IndianRupee,
      onClick: () => navigate('/doctor/reports')
    },
    {
      label: 'Month',
      value: formatCurrency(monthlyRevenue),
      change: revenueChange,
      changeType: revenueChangeType,
      icon: TrendingUp,
      onClick: () => navigate('/doctor/reports')
    }
  ];

  const TrendIcon = (type: 'positive' | 'negative' | 'neutral') => {
    if (type === 'positive') return TrendingUp;
    if (type === 'negative') return TrendingDown;
    return Minus;
  };

  return (
    <div className="bg-card rounded-xl border border-border/50 p-3 shadow-sm">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          const ChangeIcon = stat.changeType ? TrendIcon(stat.changeType) : null;
          
          return (
            <div
              key={stat.label}
              onClick={stat.onClick}
              className={cn(
                'flex items-center gap-3 p-2.5 rounded-lg transition-all cursor-pointer',
                'hover:bg-muted/50 active:scale-[0.98]',
                index === 0 && 'bg-primary/5 border border-primary/10'
              )}
            >
              <div className={cn(
                'w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0',
                index === 0 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
              )}>
                <Icon className="w-4 h-4" />
              </div>
              
              <div className="min-w-0 flex-1">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium truncate">
                  {stat.label}
                </p>
                <div className="flex items-center gap-1.5">
                  <span className={cn(
                    'text-lg font-bold',
                    index === 0 ? 'text-primary' : 'text-foreground'
                  )}>
                    {stat.value}
                  </span>
                  {stat.change && ChangeIcon && (
                    <span className={cn(
                      'text-[10px] font-semibold flex items-center gap-0.5',
                      stat.changeType === 'positive' && 'text-scoring-good',
                      stat.changeType === 'negative' && 'text-scoring-poor',
                      stat.changeType === 'neutral' && 'text-muted-foreground'
                    )}>
                      <ChangeIcon className="w-2.5 h-2.5" />
                      {stat.change}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
