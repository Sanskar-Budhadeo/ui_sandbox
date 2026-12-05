import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  Syringe, 
  Calendar,
  AlertCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { format, isPast, differenceInDays } from 'date-fns';

interface ActiveProcedure {
  id: string;
  packageName: string;
  procedureName: string;
  totalSessions: number;
  sessionsUsed: number;
  validUntil: string;
  status: string;
}

interface PatientActiveProceduresProps {
  procedures: ActiveProcedure[];
}

export const PatientActiveProcedures: React.FC<PatientActiveProceduresProps> = ({
  procedures,
}) => {
  const getProgressColor = (used: number, total: number) => {
    const percent = total > 0 ? (used / total) * 100 : 0;
    if (percent >= 100) return 'bg-scoring-excellent';
    if (percent >= 50) return 'bg-scoring-good';
    return 'bg-primary';
  };

  const getExpiryStatus = (validUntil: string) => {
    const daysUntil = differenceInDays(new Date(validUntil), new Date());
    if (isPast(new Date(validUntil))) {
      return { label: 'Expired', variant: 'destructive' as const };
    }
    if (daysUntil <= 7) {
      return { label: `${daysUntil}d left`, variant: 'destructive' as const };
    }
    if (daysUntil <= 30) {
      return { label: `${daysUntil}d left`, variant: 'secondary' as const };
    }
    return { label: format(new Date(validUntil), 'MMM d'), variant: 'outline' as const };
  };

  if (procedures.length === 0) {
    return (
      <Card className="border-border/50 h-full">
        <CardHeader className="pb-2 pt-4 px-4">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Syringe className="w-4 h-4 text-category-cosmetic" />
            Active Procedures
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <div className="text-center py-6">
            <div className="w-10 h-10 bg-muted rounded-full flex items-center justify-center mx-auto mb-2">
              <Syringe className="w-5 h-5 text-muted-foreground" />
            </div>
            <p className="text-sm text-muted-foreground">No active procedures</p>
            <p className="text-xs text-muted-foreground mt-1">
              Create a treatment plan to add procedure packages
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border/50 h-full">
      <CardHeader className="pb-2 pt-4 px-4">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Syringe className="w-4 h-4 text-category-cosmetic" />
          Active Procedures
          <Badge variant="secondary" className="text-xs ml-auto">
            {procedures.length}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-4 space-y-3">
        {procedures.slice(0, 4).map((procedure) => {
          const progress = (procedure.sessionsUsed / procedure.totalSessions) * 100;
          const expiryStatus = getExpiryStatus(procedure.validUntil);
          const isExpired = isPast(new Date(procedure.validUntil));
          
          return (
            <div 
              key={procedure.id}
              className={cn(
                'p-3 rounded-lg border',
                isExpired ? 'bg-destructive/5 border-destructive/20' : 'bg-muted/30 border-border/50'
              )}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground truncate">
                    {procedure.procedureName}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {procedure.packageName}
                  </p>
                </div>
                <Badge variant={expiryStatus.variant} className="text-xs shrink-0 ml-2">
                  <Calendar className="w-3 h-3 mr-1" />
                  {expiryStatus.label}
                </Badge>
              </div>
              
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Sessions</span>
                  <span className="font-medium">
                    {procedure.sessionsUsed} / {procedure.totalSessions}
                  </span>
                </div>
                <Progress 
                  value={progress} 
                  className={cn('h-2', getProgressColor(procedure.sessionsUsed, procedure.totalSessions))}
                />
              </div>

              {isExpired && (
                <div className="flex items-center gap-1 mt-2 text-xs text-destructive">
                  <AlertCircle className="w-3 h-3" />
                  Package expired
                </div>
              )}
            </div>
          );
        })}

        {procedures.length > 4 && (
          <p className="text-xs text-center text-muted-foreground">
            +{procedures.length - 4} more procedures
          </p>
        )}
      </CardContent>
    </Card>
  );
};
