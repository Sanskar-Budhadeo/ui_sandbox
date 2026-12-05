import React from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Users, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useWalkIns } from '@/staff/hooks/useWalkIns';

interface WalkInCalendarStripProps {
  clinicId?: string | null;
  branchId?: string | null;
}

/** Slim strip above the calendar showing walk-ins still waiting to be booked. */
export const WalkInCalendarStrip: React.FC<WalkInCalendarStripProps> = ({ clinicId, branchId }) => {
  const { walkIns } = useWalkIns({ clinicId, branchId, days: 2 });
  const waiting = walkIns.filter(w => w.status === 'new' || w.status === 'contacted');

  if (waiting.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2">
      <span className="flex items-center gap-1.5 text-xs font-medium text-foreground">
        <Users className="h-3.5 w-3.5 text-primary" />
        Walk-ins waiting
        <Badge variant="secondary" className="ml-1 text-xs">{waiting.length}</Badge>
      </span>
      <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
        {waiting.slice(0, 6).map(w => (
          <Badge key={w.id} variant="outline" className="max-w-[180px] truncate text-xs font-normal">
            {w.full_name}
            {w.phone ? ` · ${w.phone}` : ''}
          </Badge>
        ))}
      </div>
      <Button asChild variant="ghost" size="sm" className="h-7 text-xs">
        <Link to="/staff/walk-ins">
          Open tracker
          <ArrowRight className="ml-1 h-3.5 w-3.5" />
        </Link>
      </Button>
    </div>
  );
};
