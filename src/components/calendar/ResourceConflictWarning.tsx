import React from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Clock, Users, Laptop } from 'lucide-react';
import { ResourceConflict } from '@/hooks/useResourceConflictCheck';
import { format } from 'date-fns';

interface ResourceConflictWarningProps {
  conflicts: ResourceConflict[];
  suggestions?: { startTime: Date; endTime: Date }[];
  onSelectAlternative?: (startTime: Date) => void;
  onProceedAnyway?: () => void;
}

const resourceTypeIcons = {
  doctor: Users,
  room: Laptop,
  equipment: Laptop,
};

const resourceTypeLabels = {
  doctor: 'Doctor',
  room: 'Room',
  equipment: 'Equipment',
};

export const ResourceConflictWarning: React.FC<ResourceConflictWarningProps> = ({
  conflicts,
  suggestions = [],
  onSelectAlternative,
  onProceedAnyway,
}) => {
  if (conflicts.length === 0) return null;

  const hasMultipleConflicts = conflicts.length > 1;

  return (
    <div className="space-y-4">
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>
          {hasMultipleConflicts 
            ? `${conflicts.length} Resource Conflicts Detected` 
            : 'Resource Conflict Detected'}
        </AlertTitle>
        <AlertDescription>
          The selected time slot has scheduling conflicts that must be resolved.
        </AlertDescription>
      </Alert>

      <div className="space-y-2">
        {conflicts.map((conflict, index) => {
          const Icon = resourceTypeIcons[conflict.resourceType];
          return (
            <div
              key={index}
              className="p-3 bg-destructive/5 border border-destructive/20 rounded-lg"
            >
              <div className="flex items-start gap-3">
                <Icon className="h-5 w-5 text-destructive mt-0.5" />
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium">{conflict.resourceName}</span>
                    <Badge variant="outline" className="text-xs">
                      {resourceTypeLabels[conflict.resourceType]}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Booked for <strong>{conflict.conflictingAppointment.patientName}</strong>
                    {' '}({conflict.conflictingAppointment.serviceName})
                  </p>
                  <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                    <Clock className="h-3 w-3" />
                    {format(conflict.conflictingAppointment.startTime, 'h:mm a')} - 
                    {format(conflict.conflictingAppointment.endTime, 'h:mm a')}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {suggestions.length > 0 && onSelectAlternative && (
        <div className="space-y-2">
          <p className="text-sm font-medium">Available Alternatives:</p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((slot, index) => (
              <Button
                key={index}
                variant="outline"
                size="sm"
                onClick={() => onSelectAlternative(slot.startTime)}
              >
                {format(slot.startTime, 'h:mm a')}
              </Button>
            ))}
          </div>
        </div>
      )}

      {onProceedAnyway && (
        <div className="pt-2 border-t">
          <Button
            variant="ghost"
            size="sm"
            onClick={onProceedAnyway}
            className="text-muted-foreground"
          >
            Proceed anyway (not recommended)
          </Button>
        </div>
      )}
    </div>
  );
};
