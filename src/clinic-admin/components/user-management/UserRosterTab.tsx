import { useMemo } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import type { UnifiedUser } from './UserListPanel';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface UserRosterTabProps {
  user: UnifiedUser;
  clinicId: string | null;
  rosterData: any;
}

export function UserRosterTab({ user, clinicId, rosterData }: UserRosterTabProps) {
  const userRosters = useMemo(() => {
    if (!rosterData?.rosters) return [];
    return rosterData.rosters.filter((r: any) => r.staff_id === user.id && r.staff_type === user.type);
  }, [rosterData?.rosters, user.id, user.type]);

  const userExceptions = useMemo(() => {
    if (!rosterData?.exceptions) return [];
    return rosterData.exceptions.filter((e: any) => e.staff_id === user.id && e.staff_type === user.type);
  }, [rosterData?.exceptions, user.id, user.type]);

  // Build weekly grid
  const weeklyGrid = useMemo(() => {
    return DAY_LABELS.map((label, dayIndex) => {
      const shifts = userRosters.filter((r: any) => r.day_of_week === dayIndex);
      return { label, dayIndex, shifts };
    });
  }, [userRosters]);

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold">Weekly Schedule</h3>
      
      {/* Weekly Grid */}
      <div className="grid grid-cols-7 gap-1">
        {weeklyGrid.map(day => (
          <div key={day.dayIndex} className="border rounded-md p-2 min-h-[80px]">
            <p className="text-xs font-medium text-muted-foreground mb-1">{day.label}</p>
            {day.shifts.length === 0 ? (
              <p className="text-[10px] text-muted-foreground italic">Off</p>
            ) : (
              day.shifts.map((shift: any) => (
                <div key={shift.id} className="bg-primary/10 rounded px-1.5 py-1 mb-1">
                  <p className="text-[10px] font-medium text-primary">
                    {shift.start_time?.slice(0, 5)} - {shift.end_time?.slice(0, 5)}
                  </p>
                  {shift.branch?.branch_name && (
                    <p className="text-[10px] text-muted-foreground truncate">{shift.branch.branch_name}</p>
                  )}
                </div>
              ))
            )}
          </div>
        ))}
      </div>

      {/* Exceptions */}
      {userExceptions.length > 0 && (
        <Card className="p-3">
          <h4 className="text-xs font-semibold mb-2">Upcoming Exceptions</h4>
          <div className="space-y-1.5">
            {userExceptions.slice(0, 5).map((exc: any) => (
              <div key={exc.id} className="flex items-center justify-between text-xs">
                <span>{exc.exception_date}</span>
                <Badge variant="outline" className="text-[10px]">
                  {exc.exception_type}
                </Badge>
                {exc.reason && <span className="text-muted-foreground truncate max-w-[120px]">{exc.reason}</span>}
              </div>
            ))}
          </div>
        </Card>
      )}

      {userRosters.length === 0 && userExceptions.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-6">No roster assigned yet</p>
      )}
    </div>
  );
}
