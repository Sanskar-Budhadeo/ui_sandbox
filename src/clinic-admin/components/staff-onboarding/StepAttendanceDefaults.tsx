import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Clock, Timer, AlertTriangle } from 'lucide-react';
import type { OnboardingFormData } from './types';

interface Props {
  formData: OnboardingFormData;
  updateFormData: (updates: Partial<OnboardingFormData>) => void;
}

export const StepAttendanceDefaults = ({ formData, updateFormData }: Props) => {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10">
            <Clock className="h-5 w-5 text-primary" />
          </div>
          <div>
            <CardTitle className="text-lg">Attendance & Timing Defaults</CardTitle>
            <CardDescription>Set standard shift duration, overtime rules, and late thresholds</CardDescription>
          </div>
        </div>
        <Badge variant="outline" className="text-xs w-fit">Optional — defaults apply to attendance tracking</Badge>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Standard Shift */}
        <div className="flex items-start gap-4 p-4 rounded-lg border bg-muted/30">
          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-background shrink-0">
            <Timer className="h-5 w-5 text-muted-foreground" />
          </div>
          <div className="flex-1 space-y-3">
            <div>
              <h4 className="text-sm font-medium">Standard Shift Duration</h4>
              <p className="text-xs text-muted-foreground">Hours beyond this are counted as overtime</p>
            </div>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                value={formData.standard_shift_hours}
                onChange={(e) => updateFormData({ standard_shift_hours: e.target.value })}
                className="w-20 h-8 text-sm"
                min="1"
                max="24"
              />
              <span className="text-sm text-muted-foreground">hours per day</span>
            </div>
          </div>
        </div>

        {/* Overtime */}
        <div className="flex items-start gap-4 p-4 rounded-lg border bg-muted/30">
          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-background shrink-0">
            <Clock className="h-5 w-5 text-muted-foreground" />
          </div>
          <div className="flex-1 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-medium">Overtime Tracking</h4>
                <p className="text-xs text-muted-foreground">Track hours beyond standard shift for payroll</p>
              </div>
              <Switch
                checked={formData.overtime_enabled}
                onCheckedChange={(checked) => updateFormData({ overtime_enabled: checked })}
              />
            </div>
          </div>
        </div>

        {/* Late Threshold */}
        <div className="flex items-start gap-4 p-4 rounded-lg border bg-muted/30">
          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-background shrink-0">
            <AlertTriangle className="h-5 w-5 text-muted-foreground" />
          </div>
          <div className="flex-1 space-y-3">
            <div>
              <h4 className="text-sm font-medium">Late Arrival Threshold</h4>
              <p className="text-xs text-muted-foreground">Minutes after shift start before marking as 'late'</p>
            </div>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                value={formData.late_threshold_minutes}
                onChange={(e) => updateFormData({ late_threshold_minutes: e.target.value })}
                className="w-20 h-8 text-sm"
                min="0"
                max="120"
              />
              <span className="text-sm text-muted-foreground">minutes grace period</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
