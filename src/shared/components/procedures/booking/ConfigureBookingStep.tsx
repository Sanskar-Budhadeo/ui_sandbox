import { isBlockedInternalBookingTime } from '@/lib/appointments/internalBookingTime';
import React, { useState, useEffect } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format, addDays } from 'date-fns';
import { Calendar, MapPin, Clock, ChevronDown, FileText } from 'lucide-react';
import { useBranchContext } from '@/contexts/BranchContext';

interface ConfigureBookingStepProps {
  bookingData: any;
  onUpdate: (updates: any) => void;
}

export const ConfigureBookingStep: React.FC<ConfigureBookingStepProps> = ({
  bookingData,
  onUpdate
}) => {
  const { selectedBranchId } = useBranchContext();
  const [branchName, setBranchName] = useState<string>('');
  const [sessionsInput, setSessionsInput] = useState(String(bookingData.total_sessions || 1));
  const [intervalInput, setIntervalInput] = useState(String(bookingData.custom_interval_days || 7));
  const [notesOpen, setNotesOpen] = useState(false);

  useEffect(() => {
    if (bookingData.branch_id) {
      supabase
        .from('clinic_branches')
        .select('branch_name')
        .eq('id', bookingData.branch_id)
        .single()
        .then(({ data }) => {
          if (data) setBranchName(data.branch_name);
        });
    }
  }, [bookingData.branch_id]);

  const { data: branches } = useQuery({
    queryKey: ['doctor-branches'],
    queryFn: async () => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return [];

      const { data } = await supabase
        .from('clinic_branches')
        .select('id, branch_name')
        .eq('doctor_id', userData.user.id)
        .eq('is_active', true);

      return data || [];
    }
  });

  const getIntervalDays = () => {
    switch (bookingData.session_frequency) {
      case 'daily': return 1;
      case 'every_2_days': return 2;
      case 'weekly': return 7;
      case 'biweekly': return 14;
      case 'monthly': return 30;
      case 'custom': return bookingData.custom_interval_days || 7;
      default: return 7;
    }
  };

  const generateSessionPreview = () => {
    const sessions = [];
    let date = new Date(bookingData.start_date);
    const intervalDays = getIntervalDays();

    for (let i = 1; i <= Math.min(bookingData.total_sessions, 5); i++) {
      sessions.push({
        number: i,
        date: format(date, 'MMM dd, yyyy')
      });
      date = addDays(date, intervalDays);
    }

    return sessions;
  };

  const generateTimeSlots = () => {
    const slots = [];
    for (let hour = 9; hour <= 18; hour++) {
      const time = `${hour.toString().padStart(2, '0')}:00`;
      const label = hour < 12 ? `${hour} AM` : hour === 12 ? '12 PM' : `${hour - 12} PM`;
      slots.push({ value: time, label });
    }
    return slots;
  };

  const timeSlots = generateTimeSlots();

  const isSlotInPast = (timeVal: string) => bookingData.start_date
    ? isBlockedInternalBookingTime(new Date(bookingData.start_date), timeVal)
    : false;

  // Sync local state with parent when bookingData changes
  useEffect(() => {
    setSessionsInput(String(bookingData.total_sessions || 1));
  }, [bookingData.total_sessions]);

  useEffect(() => {
    setIntervalInput(String(bookingData.custom_interval_days || 7));
  }, [bookingData.custom_interval_days]);

  // Clear start_time if it is in the past
  useEffect(() => {
    if (bookingData.start_time && isSlotInPast(bookingData.start_time)) {
      onUpdate({ start_time: '' });
    }
  }, [bookingData.start_date, bookingData.start_time]);

  return (
    <div className="space-y-2">
      <div>
        <h3 className="text-sm font-semibold mb-0.5">Configure Booking</h3>
        <p className="text-[11px] text-muted-foreground">Set up the procedure schedule</p>
      </div>

      {/* Display current branch */}
      {bookingData.branch_id && branchName && (
        <div className="p-1.5 bg-muted/30 rounded border flex items-center gap-1.5">
          <MapPin className="w-3 h-3 text-muted-foreground" />
          <span className="text-xs font-medium">{branchName}</span>
        </div>
      )}

      {/* Start Date */}
      <div className="space-y-1">
        <Label className="text-[11px]">Start Date *</Label>
        <Input
          type="date"
          value={bookingData.start_date}
          onChange={(e) => onUpdate({ start_date: e.target.value })}
          min={new Date().toISOString().split('T')[0]}
          className="h-8 text-xs"
        />
      </div>

      {/* Total Sessions & Time Selection in same row */}
      <div className="grid grid-cols-[120px,1fr] gap-2 items-start">
        <div className="space-y-1">
          <Label className="text-[11px]">Sessions *</Label>
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            max={50}
            value={sessionsInput}
            onChange={(e) => setSessionsInput(e.target.value)}
            onBlur={() => {
              const parsed = parseInt(sessionsInput);
              const validValue = isNaN(parsed) || parsed < 1 ? 1 : Math.min(50, parsed);
              setSessionsInput(String(validValue));
              onUpdate({ total_sessions: validValue });
            }}
            className="h-8 text-xs"
          />
        </div>

        <div className="space-y-1">
          <Label className="text-[11px] flex items-center gap-1">
            <Clock className="w-3 h-3" />
            Time *
          </Label>
          <Select
            value={bookingData.start_time}
            onValueChange={(value) => onUpdate({ start_time: value })}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="Select time" />
            </SelectTrigger>
            <SelectContent>
              {timeSlots.map((slot) => {
                const isPast = isSlotInPast(slot.value);
                return (
                  <SelectItem key={slot.value} value={slot.value} disabled={isPast} className="text-xs">
                    {slot.label}{isPast ? ' (Past)' : ''}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>
      </div>

      {bookingData.total_sessions > 1 && (
        <div className={`grid gap-2 ${bookingData.session_frequency === 'custom' ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <div className="space-y-1">
            <Label className="text-[11px]">Session Frequency</Label>
            <Select
              value={bookingData.session_frequency}
              onValueChange={(value) => onUpdate({ session_frequency: value })}
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="every_2_days">Every 2 Days</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="biweekly">Bi-weekly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
                <SelectItem value="custom">Custom Interval</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {bookingData.session_frequency === 'custom' && (
            <div className="space-y-1">
              <Label className="text-[11px]">Days Between</Label>
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                placeholder="Days"
                value={intervalInput}
                onChange={(e) => setIntervalInput(e.target.value)}
                onBlur={() => {
                  const parsed = parseInt(intervalInput);
                  const validValue = isNaN(parsed) || parsed < 1 ? 7 : parsed;
                  setIntervalInput(String(validValue));
                  onUpdate({ custom_interval_days: validValue });
                }}
                className="h-8 text-xs"
              />
            </div>
          )}
        </div>
      )}

      {/* Collapsible Notes Section */}
      <Collapsible open={notesOpen} onOpenChange={setNotesOpen}>
        <CollapsibleTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full justify-start h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <FileText className="w-3 h-3 mr-1.5" />
            Add Notes (Optional)
            <ChevronDown className={`w-3 h-3 ml-auto transition-transform ${notesOpen ? 'rotate-180' : ''}`} />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="pt-1">
          <Textarea
            value={bookingData.notes}
            onChange={(e) => onUpdate({ notes: e.target.value })}
            placeholder="Additional notes..."
            rows={2}
            className="text-xs resize-none"
          />
        </CollapsibleContent>
      </Collapsible>

      {/* Session Preview - Inline */}
      {bookingData.start_date && bookingData.start_time && (
        <div className="p-1.5 bg-muted/50 rounded border">
          <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <Calendar className="w-3 h-3" />
            <span className="font-medium">
              {bookingData.total_sessions} {bookingData.total_sessions === 1 ? 'session' : 'sessions'} from {format(new Date(bookingData.start_date), 'MMM dd')} at {bookingData.start_time}
              {bookingData.total_sessions > 1 && ` • ${bookingData.session_frequency === 'custom' ? `Every ${bookingData.custom_interval_days || 7}d` : bookingData.session_frequency}`}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
export default ConfigureBookingStep;
