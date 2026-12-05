import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CalendarIcon } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

interface PostSchedulerProps {
  onSchedule: (date: Date | null) => void;
  initialDate?: Date | null;
}

export const PostScheduler: React.FC<PostSchedulerProps> = ({
  onSchedule,
  initialDate
}) => {
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(
    initialDate || undefined
  );
  const [selectedTime, setSelectedTime] = useState(
    initialDate ? format(initialDate, 'HH:mm') : '10:00'
  );

  const handleApply = () => {
    if (!selectedDate) {
      onSchedule(null);
      return;
    }

    const [hours, minutes] = selectedTime.split(':');
    const scheduledDateTime = new Date(selectedDate);
    scheduledDateTime.setHours(parseInt(hours), parseInt(minutes));
    
    onSchedule(scheduledDateTime);
  };

  const handleClear = () => {
    setSelectedDate(undefined);
    onSchedule(null);
  };

  return (
    <Card className="p-4 space-y-4">
      <div>
        <Label className="text-sm font-medium mb-2 block">Schedule Post (Optional)</Label>
        <p className="text-xs text-muted-foreground mb-3">
          Set a future date to remind yourself to post this content
        </p>
      </div>

      <div className="space-y-3">
        <div>
          <Label className="text-xs mb-1 block">Date</Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  'w-full justify-start text-left font-normal',
                  !selectedDate && 'text-muted-foreground'
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {selectedDate ? format(selectedDate, 'PPP') : 'Pick a date'}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={selectedDate}
                onSelect={setSelectedDate}
                disabled={(date) => date < new Date()}
                initialFocus
              />
            </PopoverContent>
          </Popover>
        </div>

        <div>
          <Label className="text-xs mb-1 block">Time</Label>
          <Input
            type="time"
            value={selectedTime}
            onChange={(e) => setSelectedTime(e.target.value)}
            disabled={!selectedDate}
          />
        </div>

        <div className="flex gap-2 pt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleClear}
            className="flex-1"
            disabled={!selectedDate}
          >
            Clear Schedule
          </Button>
          <Button
            size="sm"
            onClick={handleApply}
            className="flex-1"
          >
            Apply
          </Button>
        </div>
      </div>

      {selectedDate && (
        <div className="text-xs text-muted-foreground bg-muted/30 p-2 rounded">
          Scheduled for: {format(selectedDate, 'PPP')} at {selectedTime}
        </div>
      )}
    </Card>
  );
};
