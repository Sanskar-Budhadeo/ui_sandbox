import React from 'react';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Bell, Calendar, MessageSquare, Heart } from 'lucide-react';

interface SetupRemindersStepProps {
  reminders: {
    pre_procedure: boolean;
    daily_care: boolean;
    daily_care_days: number;
    session_reminder: boolean;
  };
  onUpdate: (reminders: any) => void;
  bookingData?: {
    start_date: string;
    total_sessions: number;
    session_frequency: string;
    custom_interval_days?: number;
  };
}

export const SetupRemindersStep: React.FC<SetupRemindersStepProps> = ({
  reminders,
  onUpdate,
  bookingData
}) => {
  // Calculate total procedure duration in days
  const calculateTotalDays = () => {
    if (!bookingData || bookingData.total_sessions <= 1) return 0;
    
    const getIntervalDays = () => {
      switch (bookingData.session_frequency) {
        case 'daily': return 1;
        case 'every_2_days': return 2;
        case 'weekly': return 7;
        case 'biweekly': return 14;
        case 'custom': return bookingData.custom_interval_days || 7;
        default: return 7;
      }
    };
    
    const intervalDays = getIntervalDays();
    return (bookingData.total_sessions - 1) * intervalDays;
  };

  const totalDays = calculateTotalDays();

  // Auto-fill daily_care_days when enabling daily care
  const handleDailyCareToggle = (checked: boolean) => {
    if (checked && totalDays > 0) {
      onUpdate({ ...reminders, daily_care: true, daily_care_days: totalDays });
    } else {
      onUpdate({ ...reminders, daily_care: !!checked });
    }
  };

  return (
    <div className="space-y-2">
      <div>
        <h3 className="text-sm font-semibold mb-0.5">Setup Reminders (Optional)</h3>
        <p className="text-[11px] text-muted-foreground">Automated WhatsApp reminders</p>
      </div>

      <div className="space-y-1.5">
        {/* Pre-Procedure Reminder */}
        <Card className="p-2">
          <div className="flex items-start gap-2">
            <Checkbox
              checked={reminders.pre_procedure}
              onCheckedChange={(checked) => 
                onUpdate({ ...reminders, pre_procedure: !!checked })
              }
            />
            <div className="flex-1">
              <div className="flex items-center gap-1 mb-0.5">
                <Calendar className="w-3 h-3 text-blue-600" />
                <Label className="font-medium text-xs">Pre-Procedure Reminder</Label>
              </div>
              <p className="text-[11px] text-muted-foreground">
                1 day before first session with prep instructions
              </p>
            </div>
          </div>
        </Card>

        {/* Session Reminders */}
        <Card className="p-2">
          <div className="flex items-start gap-2">
            <Checkbox
              checked={reminders.session_reminder}
              onCheckedChange={(checked) => 
                onUpdate({ ...reminders, session_reminder: !!checked })
              }
            />
            <div className="flex-1">
              <div className="flex items-center gap-1 mb-0.5">
                <Bell className="w-3 h-3 text-purple-600" />
                <Label className="font-medium text-xs">Session Reminders</Label>
              </div>
              <p className="text-[11px] text-muted-foreground">
                1 hour before each scheduled session
              </p>
            </div>
          </div>
        </Card>

        {/* Daily Care Reminders */}
        <Card className="p-2">
          <div className="flex items-start gap-2">
            <Checkbox
              checked={reminders.daily_care}
              onCheckedChange={handleDailyCareToggle}
            />
            <div className="flex-1">
              <div className="flex items-center gap-1 mb-0.5">
                <Heart className="w-3 h-3 text-red-600" />
                <Label className="font-medium text-xs">Daily Care Reminders</Label>
              </div>
              <p className="text-[11px] text-muted-foreground mb-1">
                Daily care instructions till last session (9 AM)
              </p>
              
              {reminders.daily_care && (
                <div className="space-y-0.5">
                  <Label className="text-[11px]">
                    Days {totalDays > 0 && <span className="text-muted-foreground">({totalDays})</span>}
                  </Label>
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={90}
                    value={reminders.daily_care_days}
                    onChange={(e) => 
                      onUpdate({ ...reminders, daily_care_days: parseInt(e.target.value) || 0 })
                    }
                    className="h-7 text-xs"
                  />
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* Info */}
        <div className="p-2 bg-blue-50 border border-blue-200 rounded-md">
          <div className="flex items-start gap-1.5">
            <MessageSquare className="w-3 h-3 text-blue-600 mt-0.5 flex-shrink-0" />
            <p className="text-[11px] text-blue-900">
              AI-powered personalized messages via WhatsApp
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
export default SetupRemindersStep;
