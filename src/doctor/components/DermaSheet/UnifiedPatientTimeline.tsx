import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  Layers, 
  Syringe, 
  ScanLine, 
  ChevronDown, 
  ChevronUp,
  Calendar,
  FileText,
  Receipt,
  CheckCircle2,
  Clock,
  AlertCircle
} from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { useUnifiedSessionTimeline, UnifiedSession } from '@/hooks/useUnifiedSessionTimeline';

interface UnifiedPatientTimelineProps {
  patientId: string;
  doctorId: string;
  currentAppointmentId?: string;
  onSessionSelect?: (session: UnifiedSession) => void;
  maxHeight?: string;
}

const getSessionTypeConfig = (sessionType: string) => {
  switch (sessionType) {
    case 'plan_session':
      return {
        icon: Layers,
        label: 'Treatment Plan',
        bgColor: 'bg-green-100',
        textColor: 'text-green-700',
        borderColor: 'border-green-300'
      };
    case 'procedure_session':
      return {
        icon: Syringe,
        label: 'Procedure',
        bgColor: 'bg-purple-100',
        textColor: 'text-purple-700',
        borderColor: 'border-purple-300'
      };
    default:
      return {
        icon: ScanLine,
        label: 'Scan Session',
        bgColor: 'bg-blue-100',
        textColor: 'text-blue-700',
        borderColor: 'border-blue-300'
      };
  }
};

const getStatusConfig = (status: string) => {
  switch (status?.toLowerCase()) {
    case 'completed':
    case 'checked_in':
      return { icon: CheckCircle2, color: 'text-green-600', label: 'Completed' };
    case 'scheduled':
    case 'pending':
      return { icon: Clock, color: 'text-amber-600', label: 'Scheduled' };
    case 'cancelled':
    case 'missed':
      return { icon: AlertCircle, color: 'text-red-600', label: 'Cancelled' };
    default:
      return { icon: Clock, color: 'text-muted-foreground', label: status || 'Unknown' };
  }
};

export const UnifiedPatientTimeline: React.FC<UnifiedPatientTimelineProps> = ({
  patientId,
  doctorId,
  currentAppointmentId,
  onSessionSelect,
  maxHeight = '400px'
}) => {
  const { sessions, isLoading, fetchPatientTimeline } = useUnifiedSessionTimeline();
  const [expanded, setExpanded] = useState(true);
  const [groupedSessions, setGroupedSessions] = useState<Record<string, UnifiedSession[]>>({});

  useEffect(() => {
    if (patientId && doctorId) {
      fetchPatientTimeline(patientId, doctorId);
    }
  }, [patientId, doctorId, fetchPatientTimeline]);

  // Group sessions by month
  useEffect(() => {
    const grouped = sessions.reduce((acc, session) => {
      const monthKey = format(new Date(session.session_date), 'MMMM yyyy');
      if (!acc[monthKey]) {
        acc[monthKey] = [];
      }
      acc[monthKey].push(session);
      return acc;
    }, {} as Record<string, UnifiedSession[]>);
    setGroupedSessions(grouped);
  }, [sessions]);

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="py-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            Patient Timeline
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {[1, 2, 3].map(i => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  if (sessions.length === 0) {
    return (
      <Card>
        <CardHeader className="py-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            Patient Timeline
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-4">
            No session history found for this patient.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="py-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            Patient Timeline
            <Badge variant="secondary" className="text-[10px]">
              {sessions.length} sessions
            </Badge>
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setExpanded(!expanded)}
            className="h-6 w-6 p-0"
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </div>
      </CardHeader>
      
      {expanded && (
        <CardContent className="pt-0">
          <ScrollArea style={{ maxHeight }} className="pr-2">
            <div className="space-y-4">
              {Object.entries(groupedSessions).map(([month, monthSessions]) => (
                <div key={month}>
                  <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                    {month}
                  </div>
                  <div className="space-y-2 relative">
                    {/* Timeline line */}
                    <div className="absolute left-[11px] top-2 bottom-2 w-0.5 bg-border" />
                    
                    {monthSessions.map((session) => {
                      const typeConfig = getSessionTypeConfig(session.session_type);
                      const statusConfig = getStatusConfig(session.status);
                      const TypeIcon = typeConfig.icon;
                      const StatusIcon = statusConfig.icon;
                      const isCurrentSession = session.appointment_id === currentAppointmentId;
                      
                      return (
                        <div
                          key={session.id}
                          onClick={() => onSessionSelect?.(session)}
                          className={cn(
                            'relative flex items-start gap-3 p-2 rounded-md transition-all',
                            onSessionSelect && 'cursor-pointer hover:bg-muted/50',
                            isCurrentSession && 'bg-primary/10 ring-1 ring-primary'
                          )}
                        >
                          {/* Timeline dot */}
                          <div className={cn(
                            'relative z-10 w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0',
                            typeConfig.bgColor,
                            'border-2 bg-background',
                            typeConfig.borderColor
                          )}>
                            <TypeIcon className={cn('h-3 w-3', typeConfig.textColor)} />
                          </div>
                          
                          {/* Session content */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-medium truncate">
                                {session.sub_type || typeConfig.label}
                              </span>
                              {session.session_number && (
                                <Badge variant="outline" className="text-[10px] px-1 py-0">
                                  Session {session.session_number}
                                </Badge>
                              )}
                              {isCurrentSession && (
                                <Badge className="text-[10px] px-1 py-0 bg-primary">
                                  Current
                                </Badge>
                              )}
                            </div>
                            
                            <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                              <span>{format(new Date(session.session_date), 'MMM d, h:mm a')}</span>
                              <span className="flex items-center gap-0.5">
                                <StatusIcon className={cn('h-3 w-3', statusConfig.color)} />
                                {statusConfig.label}
                              </span>
                            </div>
                            
                            {/* Linked entities */}
                            <div className="flex items-center gap-2 mt-1">
                              {session.analysis_id && (
                                <Badge variant="outline" className="text-[9px] px-1 py-0">
                                  <FileText className="h-2.5 w-2.5 mr-0.5" />
                                  Analysis
                                </Badge>
                              )}
                              {session.invoice_id && (
                                <Badge variant="outline" className="text-[9px] px-1 py-0">
                                  <Receipt className="h-2.5 w-2.5 mr-0.5" />
                                  Invoice
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      )}
    </Card>
  );
};
