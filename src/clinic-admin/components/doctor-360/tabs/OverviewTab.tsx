import React from 'react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Calendar, CheckCircle2, XCircle, Clock, Users, IndianRupee, TrendingUp, UserPlus } from 'lucide-react';
import { cn } from '@/lib/utils';

const Kpi = ({ icon: Icon, label, value, sub, tone = 'default' }: any) => (
  <Card className="p-4">
    <div className="flex items-start justify-between">
      <div>
        <p className="text-xs text-muted-foreground uppercase tracking-wide">{label}</p>
        <p className={cn("text-2xl font-bold mt-1", tone === 'good' && 'text-scoring-excellent', tone === 'bad' && 'text-scoring-poor')}>{value}</p>
        {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
      </div>
      <Icon className="w-5 h-5 text-muted-foreground" />
    </div>
  </Card>
);

export const OverviewTab: React.FC<{ metrics: any; loading: boolean }> = ({ metrics, loading }) => {
  if (loading || !metrics) return <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">{Array.from({length:8}).map((_,i)=><Skeleton key={i} className="h-24"/>)}</div>;
  const m = metrics;
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <Kpi icon={Calendar} label="Total Appointments" value={m.total} sub={`${m.scheduled} upcoming`} />
      <Kpi icon={CheckCircle2} label="Completed" value={m.completed} tone="good" sub={`${m.total ? Math.round(m.completed/m.total*100) : 0}% rate`} />
      <Kpi icon={XCircle} label="No-show / Cancelled" value={`${m.noShow} / ${m.cancelled}`} tone="bad" />
      <Kpi icon={Clock} label="Avg Duration" value={`${m.avgDuration}m`} sub={`${m.onTimePct}% on-time`} />
      <Kpi icon={Users} label="Unique Patients" value={m.uniquePatients} />
      <Kpi icon={UserPlus} label="New vs Follow-up" value={`${m.newCount} / ${m.followup}`} />
      <Kpi icon={IndianRupee} label="Revenue" value={`₹${m.revenue.toLocaleString()}`} />
      <Kpi icon={TrendingUp} label="Avg Ticket" value={`₹${m.avgTicket.toLocaleString()}`} />
    </div>
  );
};
