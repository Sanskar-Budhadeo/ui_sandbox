import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { format, addDays, startOfDay } from 'date-fns';
import { Clock } from 'lucide-react';

interface RescheduleSessionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sessionId: string;
  sessionNumber: number;
  currentDate: string;
  bookingId: string;
  onSuccess?: () => void;
}

export default function RescheduleSessionDialog({
  open,
  onOpenChange,
  sessionId,
  sessionNumber,
  currentDate,
  bookingId,
  onSuccess,
}: RescheduleSessionDialogProps) {
  const [selectedDate, setSelectedDate] = useState<Date | undefined>();
  const [selectedTime, setSelectedTime] = useState<string>('10:00');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleReschedule = async () => {
    if (!selectedDate) {
      toast({
        title: 'Date Required',
        description: 'Please select a new date for the session',
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);
    try {
      // Combine date and time
      const [hours, minutes] = selectedTime.split(':');
      const newDate = new Date(selectedDate);
      newDate.setHours(parseInt(hours), parseInt(minutes), 0, 0);

      if (newDate.getTime() <= Date.now()) {
        toast({
          title: 'Invalid time slot',
          description: 'Cannot reschedule to a past time slot. Please choose an upcoming time.',
          variant: 'destructive',
        });
        setLoading(false);
        return;
      }

      // Update session with new date and status
      const { error: sessionError } = await supabase
        .from('procedure_sessions')
        .update({
          scheduled_date: newDate.toISOString(),
          status: 'rescheduled',
        })
        .eq('id', sessionId);

      if (sessionError) throw sessionError;

      // Recalculate booking end_date based on new last session date
      const { data: sessions, error: sessionsError } = await supabase
        .from('procedure_sessions')
        .select('scheduled_date')
        .eq('booking_id', bookingId)
        .order('scheduled_date', { ascending: false })
        .limit(1);

      if (sessionsError) throw sessionsError;

      if (sessions && sessions.length > 0) {
        const { error: bookingError } = await supabase
          .from('procedure_bookings')
          .update({
            end_date: sessions[0].scheduled_date,
          })
          .eq('id', bookingId);

        if (bookingError) throw bookingError;
      }

      toast({
        title: 'Session Rescheduled',
        description: `Session ${sessionNumber} has been rescheduled to ${format(newDate, 'MMM dd, yyyy • hh:mm a')}`,
      });

      onOpenChange(false);
      onSuccess?.();
    } catch (error) {
      console.error('Error rescheduling session:', error);
      toast({
        title: 'Error',
        description: 'Failed to reschedule session',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const timeSlots = Array.from({ length: 10 }, (_, i) => {
    const hour = 9 + i;
    return `${hour.toString().padStart(2, '0')}:00`;
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Reschedule Session {sessionNumber}</DialogTitle>
          <DialogDescription>
            Current date: {format(new Date(currentDate), 'MMM dd, yyyy')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label>Select New Date</Label>
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={setSelectedDate}
              disabled={(date) => date < startOfDay(new Date())}
              className="rounded-md border"
            />
          </div>

          <div>
            <Label>Select Time</Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 mt-2">
              {timeSlots.map((time) => {
                const isPast = selectedDate ? (() => {
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);
                  const sel = new Date(selectedDate);
                  sel.setHours(0, 0, 0, 0);
                  if (sel.getTime() === today.getTime()) return false;
                  const [h, m] = time.split(':').map(Number);
                  const slotDate = new Date(selectedDate);
                  slotDate.setHours(h, m, 0, 0);
                  return slotDate.getTime() <= Date.now();
                })() : false;
                return (
                  <Button
                    key={time}
                    variant={selectedTime === time ? 'default' : 'outline'}
                    size="sm"
                    disabled={isPast}
                    onClick={() => setSelectedTime(time)}
                    title={isPast ? 'Past time cannot be selected' : undefined}
                    className="text-xs"
                  >
                    {time}
                  </Button>
                );
              })}
            </div>
          </div>

          <div className="flex gap-2 pt-4">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              className="flex-1"
              onClick={handleReschedule}
              disabled={!selectedDate || loading}
            >
              <Clock className="h-4 w-4 mr-2" />
              {loading ? 'Rescheduling...' : 'Reschedule'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
