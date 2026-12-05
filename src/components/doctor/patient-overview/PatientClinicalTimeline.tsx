import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  Camera, 
  FileText, 
  Receipt, 
  Syringe,
  Clock,
  CheckCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';

interface TimelineEvent {
  id: string;
  type: 'session' | 'prescription' | 'invoice' | 'procedure' | 'package_session';
  title: string;
  date: string;
  details?: string;
  status?: string;
}

interface PatientClinicalTimelineProps {
  events: TimelineEvent[];
  patientCreatedAt: string;
}

const FILTER_OPTIONS = [
  { key: 'all', label: 'All' },
  { key: 'session', label: 'Sessions' },
  { key: 'prescription', label: 'Rx' },
  { key: 'procedure', label: 'Procedures' },
  { key: 'invoice', label: 'Billing' },
] as const;

type FilterKey = typeof FILTER_OPTIONS[number]['key'];

export const PatientClinicalTimeline: React.FC<PatientClinicalTimelineProps> = ({
  events,
  patientCreatedAt,
}) => {
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');

  const getEventIcon = (type: TimelineEvent['type']) => {
    switch (type) {
      case 'session': return Camera;
      case 'prescription': return FileText;
      case 'invoice': return Receipt;
      case 'procedure': return Syringe;
      case 'package_session': return CheckCircle;
      default: return Clock;
    }
  };

  const getEventColor = (type: TimelineEvent['type']) => {
    switch (type) {
      case 'session': return 'bg-primary/10 text-primary';
      case 'prescription': return 'bg-category-medicine-light text-category-medicine';
      case 'invoice': return 'bg-success/10 text-success';
      case 'procedure': return 'bg-category-cosmetic-light text-category-cosmetic';
      case 'package_session': return 'bg-scoring-excellent/10 text-scoring-excellent';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const getStatusBadge = (status?: string) => {
    if (!status) return null;
    
    const statusConfig: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'outline'; label: string }> = {
      paid: { variant: 'default', label: 'Paid' },
      pending: { variant: 'secondary', label: 'Pending' },
      overdue: { variant: 'destructive', label: 'Overdue' },
      dispensed: { variant: 'default', label: 'Dispensed' },
      active: { variant: 'default', label: 'Active' },
      completed: { variant: 'secondary', label: 'Completed' },
      confirmed: { variant: 'default', label: 'Confirmed' },
      cancelled: { variant: 'destructive', label: 'Cancelled' },
    };

    const config = statusConfig[status.toLowerCase()] || { variant: 'outline', label: status };
    return <Badge variant={config.variant} className="text-xs ml-2">{config.label}</Badge>;
  };

  // Add "Patient Added" as first event, then filter
  const allEvents: TimelineEvent[] = useMemo(() => {
    const combined: TimelineEvent[] = [
      ...events,
      {
        id: 'created',
        type: 'session' as const,
        title: 'Patient Added',
        date: patientCreatedAt,
      }
    ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    if (activeFilter === 'all') return combined;
    if (activeFilter === 'procedure') {
      return combined.filter(e => e.type === 'procedure' || e.type === 'package_session');
    }
    return combined.filter(e => e.type === activeFilter);
  }, [events, patientCreatedAt, activeFilter]);

  return (
    <Card className="border-border/50 h-full">
      <CardHeader className="pb-2 pt-4 px-4">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Clock className="w-4 h-4 text-primary" />
          Clinical Timeline
        </CardTitle>
        <div className="flex flex-wrap gap-1 mt-2">
          {FILTER_OPTIONS.map(opt => (
            <Badge
              key={opt.key}
              variant={activeFilter === opt.key ? 'default' : 'outline'}
              className="cursor-pointer text-xs px-2 py-0.5"
              onClick={() => setActiveFilter(opt.key)}
            >
              {opt.label}
            </Badge>
          ))}
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-4">
        <ScrollArea className="h-[320px] pr-2">
          <div className="relative">
            {/* Timeline line */}
            <div className="absolute left-4 top-4 bottom-4 w-0.5 bg-border" />
            
            <div className="space-y-1">
              {allEvents.slice(0, 15).map((event) => {
                const Icon = getEventIcon(event.type);
                const colorClass = getEventColor(event.type);
                
                return (
                  <div 
                    key={event.id}
                    className="flex items-start gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors relative"
                  >
                    <div className={cn('p-1.5 rounded-full shrink-0 z-10', colorClass)}>
                      <Icon className="w-3 h-3" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center flex-wrap">
                        <p className="text-sm font-medium text-foreground truncate">
                          {event.title}
                        </p>
                        {getStatusBadge(event.status)}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                        <span>{formatDistanceToNow(new Date(event.date), { addSuffix: true })}</span>
                        {event.details && (
                          <>
                            <span>•</span>
                            <span className="font-medium">{event.details}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          
          {allEvents.length === 0 && (
            <div className="text-center py-8">
              <Clock className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No clinical events yet</p>
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
};
