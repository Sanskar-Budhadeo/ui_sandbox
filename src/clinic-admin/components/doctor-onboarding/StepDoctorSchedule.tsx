import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Calendar } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { DoctorOnboardingFormData, RosterEntry } from './types';

const DAYS = [
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
];

interface Props {
  formData: DoctorOnboardingFormData;
  updateFormData: (updates: Partial<DoctorOnboardingFormData>) => void;
  branches: Array<{ id: string; branch_name: string; branch_code: string }>;
}

export const StepDoctorSchedule = ({ formData, updateFormData, branches }: Props) => {
  const getEntryForDay = (dayOfWeek: number): RosterEntry => {
    const existing = formData.roster_entries.find(e => e.day_of_week === dayOfWeek);
    return existing || { day_of_week: dayOfWeek, start_time: '09:00', end_time: '18:00', enabled: dayOfWeek >= 1 && dayOfWeek <= 6 };
  };

  const updateDayEntry = (dayOfWeek: number, updates: Partial<RosterEntry>) => {
    const current = getEntryForDay(dayOfWeek);
    const updated = { ...current, ...updates };
    const newEntries = formData.roster_entries.filter(e => e.day_of_week !== dayOfWeek);
    if (updated.enabled) newEntries.push(updated);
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
            <CardTitle className="text-lg">Weekly Schedule</CardTitle>
            <CardDescription>
              Set consultation hours at {selectedBranch?.branch_name || 'assigned branch'}
            </CardDescription>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="outline" className="text-xs">Optional — can be configured later</Badge>
          <button onClick={applyToAll} className="text-xs text-primary hover:underline ml-auto">
            Apply Monday's timing to all weekdays
          </button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label>Consultation Slot Duration</Label>
          <Select value={formData.slot_duration_minutes} onValueChange={(v) => updateFormData({ slot_duration_minutes: v })}>
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="10">10 minutes</SelectItem>
              <SelectItem value="15">15 minutes</SelectItem>
              <SelectItem value="20">20 minutes</SelectItem>
              <SelectItem value="30">30 minutes</SelectItem>
              <SelectItem value="45">45 minutes</SelectItem>
              <SelectItem value="60">60 minutes</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-3">
          {DAYS.map(({ value, label }) => {
            const entry = getEntryForDay(value);
            return (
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
                <span className={cn('w-24 text-sm font-medium', !entry.enabled && 'text-muted-foreground')}>
                  {label}
                </span>
                {entry.enabled ? (
                  <div className="flex items-center gap-2 flex-1">
                    <Label className="text-xs text-muted-foreground">Start</Label>
                    <Input
                      type="time"
                      value={entry.start_time}
                      onChange={(e) => updateDayEntry(value, { start_time: e.target.value })}
                      className="w-[120px] h-8 text-sm"
                    />
                    <span className="text-muted-foreground">→</span>
                    <Label className="text-xs text-muted-foreground">End</Label>
                    <Input
                      type="time"
                      value={entry.end_time}
                      onChange={(e) => updateDayEntry(value, { end_time: e.target.value })}
                      className="w-[120px] h-8 text-sm"
                    />
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground italic">Day off</span>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};
