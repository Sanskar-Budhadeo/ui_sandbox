import React from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const ScheduleBranchesTab: React.FC<{ schedules: any[] }> = ({ schedules }) => {
  const byBranch: Record<string, any[]> = {};
  schedules.forEach(s => {
    const k = s.branches?.branch_name || s.branch_id;
    if (!byBranch[k]) byBranch[k] = [];
    byBranch[k].push(s);
  });
  const entries = Object.entries(byBranch);
  if (!entries.length) return <p className="text-sm text-muted-foreground">No active schedules assigned.</p>;
  return (
    <div className="space-y-4">
      {entries.map(([branch, slots]) => (
        <Card key={branch} className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold">{branch}</h3>
            <Badge variant="outline">{slots.length} shift{slots.length !== 1 && 's'}</Badge>
          </div>
          <div className="grid grid-cols-7 gap-2 text-center">
            {DAYS.map((d, i) => {
              const daySlots = slots.filter(s => s.day_of_week === i);
              return (
                <div key={d} className="border rounded p-2">
                  <p className="text-xs font-semibold text-muted-foreground">{d}</p>
                  {daySlots.length ? daySlots.map((s, idx) => (
                    <p key={idx} className="text-[10px] mt-1">{s.start_time?.slice(0,5)}–{s.end_time?.slice(0,5)}</p>
                  )) : <p className="text-[10px] text-muted-foreground mt-1">Off</p>}
                </div>
              );
            })}
          </div>
        </Card>
      ))}
    </div>
  );
};
