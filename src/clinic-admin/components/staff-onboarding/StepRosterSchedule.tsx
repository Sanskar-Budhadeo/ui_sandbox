import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Calendar } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { OnboardingFormData, RosterEntry } from './types';

const DAYS = [
  { value: 0, label: 'Sunday', short: 'Sun' },
  { value: 1, label: 'Monday', short: 'Mon' },
  { value: 2, label: 'Tuesday', short: 'Tue' },
  { value: 3, label: 'Wednesday', short: 'Wed' },
  { value: 4, label: 'Thursday', short: 'Thu' },
  { value: 5, label: 'Friday', short: 'Fri' },
  { value: 6, label: 'Saturday', short: 'Sat' },
];

interface Props {
  formData: OnboardingFormData;
  updateFormData: (updates: Partial<OnboardingFormData>) => void;
  branches: Array<{ id: string; branch_name: string; branch_code: string }>;
}

export const StepRosterSchedule = ({ formData, updateFormData, branches }: Props) => {
  // Initialize from existing entries or defaults
  const getEntryForDay = (dayOfWeek: number): RosterEntry => {
    const existing = formData.roster_entries.find(e => e.day_of_week === dayOfWeek);
    return existing || { day_of_week: dayOfWeek, start_time: '09:00', end_time: '18:00', enabled: dayOfWeek >= 1 && dayOfWeek <= 6 };
  };

  const allDayEntries = DAYS.map(d => ({ ...d, entry: getEntryForDay(d.value) }));

  const updateDayEntry = (dayOfWeek: number, updates: Partial<RosterEntry>) => {
    const current = getEntryForDay(dayOfWeek);
    const updated = { ...current, ...updates };
    const newEntries = formData.roster_entries.filter(e => e.day_of_week !== dayOfWeek);
    if (updated.enabled) {
      newEntries.push(updated);
    }
    updateFormData({ roster_entries: newEntries });
  };

  const applyToAll = () => {
    const mondayEntry = getEntryForDay(1);
    const newEntries: RosterEntry[] = [];
    for (let i = 1; i <= 6; i++) {
      newEntries.push({ day_of_week: i, start_time: mondayEntry.start_time, end_time: mondayEntry.end_time, enabled: true });
    }
    updateFormData({ roster_entries: newEntries });
  };

  const selectedBranch = branches.find(b => b.id === formData.branch_id);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10">
            <Calendar className="h-5 w-5 text-primary" />
          </div>
          <div>
            <CardTitle className="text-lg">Weekly Roster Schedule</CardTitle>
            <CardDescription>
              Set the weekly work schedule at {selectedBranch?.branch_name || 'assigned branch'}
            </CardDescription>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs">Optional — can be configured later in Staff Rosters</Badge>
          <button
            onClick={applyToAll}
            className="text-xs text-primary hover:underline ml-auto"
          >
            Apply Monday's timing to all weekdays
          </button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {allDayEntries.map(({ value, label, short, entry }) => (
            <div
              key={value}
              className={cn(
                'flex items-center gap-4 p-3 rounded-lg border transition-colors',
                entry.enabled ? 'bg-background border-border' : 'bg-muted/50 border-transparent'
              )}
            >
              <Switch
                checked={entry.enabled}
                onCheckedChange={(checked) => updateDayEntry(value, { enabled: checked })}
              />
              <span className={cn(
                'w-24 text-sm font-medium',
                !entry.enabled && 'text-muted-foreground'
              )}>
                {label}
              </span>
              {entry.enabled ? (
                <div className="flex items-center gap-2 flex-1">
                  <div className="flex items-center gap-2">
                    <Label className="text-xs text-muted-foreground">Start</Label>
                    <Input
                      type="time"
                      value={entry.start_time}
                      onChange={(e) => updateDayEntry(value, { start_time: e.target.value })}
                      className="w-[120px] h-8 text-sm"
                    />
                  </div>
                  <span className="text-muted-foreground">→</span>
                  <div className="flex items-center gap-2">
                    <Label className="text-xs text-muted-foreground">End</Label>
                    <Input
                      type="time"
                      value={entry.end_time}
                      onChange={(e) => updateDayEntry(value, { end_time: e.target.value })}
                      className="w-[120px] h-8 text-sm"
                    />
                  </div>
                </div>
              ) : (
                <span className="text-sm text-muted-foreground italic">Day off</span>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
