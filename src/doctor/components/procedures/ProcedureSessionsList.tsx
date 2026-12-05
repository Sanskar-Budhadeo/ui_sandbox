import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';
import { Calendar, CheckCircle2, Circle, AlertCircle } from 'lucide-react';

// Session status matches database constraint: scheduled, checked_in, completed, missed, rescheduled
type SessionStatus = 'scheduled' | 'checked_in' | 'completed' | 'missed' | 'rescheduled';

interface Session {
  id: string;
  session_number: number;
  scheduled_date: string;
  status: SessionStatus;
  completion_notes?: string;
}

interface ProcedureSessionsListProps {
  sessions: Session[];
  procedureName: string;
  onCompleteSession?: (sessionId: string) => void;
}

export const ProcedureSessionsList: React.FC<ProcedureSessionsListProps> = ({
  sessions,
  procedureName,
  onCompleteSession
}) => {
  const getStatusIcon = (status: SessionStatus) => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className="w-5 h-5 text-scoring-good" />;
      case 'missed':
        return <AlertCircle className="w-5 h-5 text-scoring-critical" />;
      case 'checked_in':
        return <CheckCircle2 className="w-5 h-5 text-blue-500" />;
      case 'rescheduled':
        return <Circle className="w-5 h-5 text-amber-500" />;
      case 'scheduled':
      default:
        return <Circle className="w-5 h-5 text-muted-foreground" />;
    }
  };

  const getStatusColor = (status: SessionStatus) => {
    switch (status) {
      case 'completed':
        return 'bg-scoring-good/10 text-scoring-good border-scoring-good/20';
      case 'missed':
        return 'bg-scoring-critical/10 text-scoring-critical border-scoring-critical/20';
      case 'checked_in':
        return 'bg-blue-500/10 text-blue-600 border-blue-500/20';
      case 'rescheduled':
        return 'bg-amber-500/10 text-amber-600 border-amber-500/20';
      case 'scheduled':
      default:
        return 'bg-muted text-muted-foreground border-border';
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {procedureName} - Sessions
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {sessions.map((session, index) => (
            <div
              key={session.id}
              className="flex items-center justify-between p-3 border border-border rounded-lg hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                {getStatusIcon(session.status)}
                <div>
                  <p className="font-medium">Session {session.session_number}</p>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="w-3 h-3" />
                    {format(new Date(session.scheduled_date), 'MMM dd, yyyy')}
                  </div>
                </div>
              </div>
              
              <div className="flex items-center gap-2">
                <Badge variant="outline" className={getStatusColor(session.status)}>
                  {session.status}
                </Badge>
                
                {(session.status === 'scheduled' || session.status === 'checked_in') && onCompleteSession && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onCompleteSession(session.id)}
                  >
                    Mark Complete
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
