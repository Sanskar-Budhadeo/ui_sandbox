import React from 'react';
import { Badge } from '@/components/ui/badge';
import { 
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger 
} from '@/components/ui/tooltip';
import { Calendar, Layers, Syringe } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface TreatmentPlanInfo {
  planName: string;
  sessionNumber: number;
  totalSessions: number;
  planStatus: string;
  planId: string;
}

export interface ProcedureSessionInfo {
  procedureName: string;
  sessionNumber: number;
  totalSessions: number;
  bookingStatus: string;
}

interface TreatmentPlanBadgeProps {
  planInfo?: TreatmentPlanInfo | null;
  procedureInfo?: ProcedureSessionInfo | null;
  compact?: boolean;
  className?: string;
}

/**
 * Badge component to display treatment plan or procedure session info on appointment cards
 */
export const TreatmentPlanBadge: React.FC<TreatmentPlanBadgeProps> = ({
  planInfo,
  procedureInfo,
  compact = false,
  className
}) => {
  // Treatment plan badge
  if (planInfo) {
    const { planName, sessionNumber, totalSessions, planStatus } = planInfo;
    
    const statusColors: Record<string, string> = {
      active: 'bg-green-100 text-green-700 border-green-300',
      completed: 'bg-gray-100 text-gray-600 border-gray-300',
      paused: 'bg-amber-100 text-amber-700 border-amber-300',
      cancelled: 'bg-red-100 text-red-600 border-red-300'
    };
    
    const colorClass = statusColors[planStatus] || statusColors.active;
    
    if (compact) {
      return (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Badge 
                variant="outline" 
                className={cn(
                  "text-[9px] px-1 py-0 h-4 gap-0.5",
                  colorClass,
                  className
                )}
              >
                <Layers size={10} />
                {sessionNumber}/{totalSessions}
              </Badge>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-xs">
              <div className="space-y-1">
                <div className="font-semibold">{planName}</div>
                <div>Session {sessionNumber} of {totalSessions}</div>
                <div className="text-muted-foreground capitalize">Status: {planStatus}</div>
              </div>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
    }
    
    return (
      <div className={cn("flex items-center gap-1.5", className)}>
        <Layers size={14} className="text-muted-foreground" />
        <div className="text-xs">
          <span className="font-medium">{planName}</span>
          <Badge 
            variant="outline" 
            className={cn("ml-1.5 text-[10px] px-1 py-0", colorClass)}
          >
            {sessionNumber}/{totalSessions}
          </Badge>
        </div>
      </div>
    );
  }
  
  // Procedure session badge
  if (procedureInfo) {
    const { procedureName, sessionNumber, totalSessions, bookingStatus } = procedureInfo;
    
    const statusColors: Record<string, string> = {
      scheduled: 'bg-blue-100 text-blue-700 border-blue-300',
      in_progress: 'bg-purple-100 text-purple-700 border-purple-300',
      completed: 'bg-gray-100 text-gray-600 border-gray-300',
      cancelled: 'bg-red-100 text-red-600 border-red-300'
    };
    
    const colorClass = statusColors[bookingStatus] || statusColors.scheduled;
    
    if (compact) {
      return (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Badge 
                variant="outline" 
                className={cn(
                  "text-[9px] px-1 py-0 h-4 gap-0.5",
                  colorClass,
                  className
                )}
              >
                <Syringe size={10} />
                {sessionNumber}/{totalSessions}
              </Badge>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-xs">
              <div className="space-y-1">
                <div className="font-semibold">{procedureName}</div>
                <div>Session {sessionNumber} of {totalSessions}</div>
                <div className="text-muted-foreground capitalize">Status: {bookingStatus.replace('_', ' ')}</div>
              </div>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
    }
    
    return (
      <div className={cn("flex items-center gap-1.5", className)}>
        <Syringe size={14} className="text-purple-600" />
        <div className="text-xs">
          <span className="font-medium">{procedureName}</span>
          <Badge 
            variant="outline" 
            className={cn("ml-1.5 text-[10px] px-1 py-0", colorClass)}
          >
            {sessionNumber}/{totalSessions}
          </Badge>
        </div>
      </div>
    );
  }
  
  return null;
};

/**
 * Inline session indicator for compact display
 */
export const SessionIndicator: React.FC<{
  sessionNumber: number;
  totalSessions: number;
  type: 'plan' | 'procedure';
}> = ({ sessionNumber, totalSessions, type }) => {
  const Icon = type === 'plan' ? Layers : Syringe;
  const bgColor = type === 'plan' ? 'bg-green-100' : 'bg-purple-100';
  const textColor = type === 'plan' ? 'text-green-700' : 'text-purple-700';
  
  return (
    <span className={cn(
      "inline-flex items-center gap-0.5 px-1 py-0.5 rounded text-[10px] font-medium",
      bgColor,
      textColor
    )}>
      <Icon size={10} />
      {sessionNumber}/{totalSessions}
    </span>
  );
};
