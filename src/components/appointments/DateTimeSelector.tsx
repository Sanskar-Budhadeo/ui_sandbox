import { isBlockedInternalBookingTime } from '@/lib/appointments/internalBookingTime';
import React from 'react';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format, addDays, startOfDay } from 'date-fns';
import { CalendarDays, Clock } from 'lucide-react';
import { DEFAULT_TIME_SLOTS } from './appointmentSchema';
import { cn } from '@/lib/utils';
import { useAppointmentAvailability } from '@/hooks/useAppointmentAvailability';
import { useBranchBusinessHours } from '@/hooks/useBranchBusinessHours';

interface DateTimeSelectorProps {
  date: Date | undefined;
  allowElapsedToday?: boolean;
  time: string;
  onDateChange: (date: Date | undefined) => void;
  onTimeChange: (time: string) => void;
  doctorId?: string;
  branchId?: string;
  showCalendar?: boolean;
  showTimeInput?: boolean;
  minDate?: Date;
  maxDate?: Date;
  timeSlots?: string[];
  slotMinutes?: number;
  errors?: {
    date?: string;
    time?: string;
  };
}

export const DateTimeSelector: React.FC<DateTimeSelectorProps> = ({
  date,
  allowElapsedToday = false,
  time,
  onDateChange,
  onTimeChange,
  doctorId,
  branchId,
  showCalendar = true,
  showTimeInput = false,
  minDate = new Date(),
  maxDate = addDays(new Date(), 30),
  timeSlots = DEFAULT_TIME_SLOTS,
  slotMinutes = 30,
  errors,
}) => {
  const availability = useAppointmentAvailability({
    doctorId,
    branchId,
    date: date ?? null,
    slotMinutes,
  });

  // Configured clinic hours (Settings -> Hours & Booking) for this branch/day.
  const businessHours = useBranchBusinessHours(branchId, date ?? null);

  // Offer every slot inside the configured opening window (e.g. 09:00–23:00 on
  // Sunday) instead of a hardcoded 09:00–18:00 list.
  const effectiveSlots = React.useMemo(() => {
    if (!date || businessHours.isLoading || businessHours.isError || businessHours.isClosed) return [];
    const open = businessHours.openMinutes ?? 9 * 60;
    const close = businessHours.closeMinutes ?? 18 * 60;
    if (close <= open) return [];
    const step = Math.max(5, slotMinutes);
    const out: string[] = [];
    for (let m = open; m + step <= close; m += step) {
      if (businessHours.isWithinHours ? businessHours.isWithinHours(m, step) : true) {
        out.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
      }
    }
    return out;
  }, [date, businessHours, slotMinutes]);

  const isPastSlot = React.useCallback(
    (slot: string) => date ? isBlockedInternalBookingTime(date, slot, undefined, allowElapsedToday) : false,
    [date, allowElapsedToday]
  );

  // Automatically deselect if currently selected time is in the past
  React.useEffect(() => {
    if (businessHours.isLoading || businessHours.isError) return;
    const [hours, minutes] = time.split(':').map(Number);
    const outsideHours = time && !businessHours.isWithinHours?.(hours * 60 + minutes, slotMinutes);
    if (time && (isPastSlot(time) || outsideHours)) {
      onTimeChange('');
    }
  }, [date, time, isPastSlot, onTimeChange, businessHours, slotMinutes]);

  // Build a quick lookup of slot status by "HH:mm".
  const slotStatusMap = React.useMemo(() => {
    const map = new Map<string, 'available' | 'booked' | 'past'>();
    for (const s of availability.slots) {
      map.set(format(s.start, 'HH:mm'), s.status);
    }
    return map;
  }, [availability.slots]);

  const hasAvailability = !!doctorId && !!date && availability.window !== null;

  const getSlotState = (slot: string) => {
    if (businessHours.isClosed) return 'outside' as const;
    const [h, m] = slot.split(':').map(Number);
    const slotM = h * 60 + m;
    // If the slot is outside the clinic's open business hours, mark as outside
    if (businessHours.openMinutes !== null && businessHours.closeMinutes !== null) {
      if (slotM < businessHours.openMinutes || slotM + slotMinutes > businessHours.closeMinutes) {
        return 'outside' as const;
      }
    }
    // Past slot cannot be booked
    if (isPastSlot(slot)) return 'past' as const;

    if (!hasAvailability) return 'available' as const;
    const st = slotStatusMap.get(slot);
    if (st && st !== 'past') return st;
    // If the slot is within the clinic's open business hours, treat it as available rather than outside
    if (businessHours.openMinutes !== null && businessHours.closeMinutes !== null) {
      if (slotM >= businessHours.openMinutes && slotM + slotMinutes <= businessHours.closeMinutes) {
        return 'available' as const;
      }
    }
    return 'outside' as const;
  };


  return (
    <div className="space-y-4">
      {showCalendar && (
        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4" />
            Date *
          </Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  "w-full justify-start text-left font-normal",
                  !date && "text-muted-foreground"
                )}
              >
                <CalendarDays className="mr-2 h-4 w-4" />
                {date ? format(date, 'EEEE, MMMM d, yyyy') : 'Pick a date'}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={date}
                onSelect={onDateChange}
                disabled={(d) => {
                  const effectiveMin = minDate ? startOfDay(minDate) : startOfDay(new Date());
                  const effectiveMax = maxDate ?? addDays(new Date(), 30);
                  return d < effectiveMin || d > effectiveMax;
                }}
                initialFocus
                className="pointer-events-auto"
              />
            </PopoverContent>
          </Popover>
          {errors?.date && <p className="text-xs text-destructive">{errors.date}</p>}
        </div>
      )}

      <div className="space-y-2">
        <Label className="flex items-center gap-2">
          <Clock className="h-4 w-4" />
          Time *
        </Label>

        {doctorId && date && availability.dayOff && (
          <p className="text-xs text-destructive">
            {availability.reason || 'Doctor unavailable on this date.'}
          </p>
        )}

        {showTimeInput ? (
          <div className="space-y-1">
            <Input
              type="time"
              disabled={businessHours.isLoading || businessHours.isError || businessHours.isClosed}
              value={time}
              onChange={(e) => onTimeChange(e.target.value)}
            />
            {time && isPastSlot(time) && (
              <p className="text-xs text-destructive">Cannot select a past time slot.</p>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
            {effectiveSlots.map((slot) => {
              const state = getSlotState(slot);
              const disabled = state === 'past' || state === 'outside';
              const selected = time === slot;
              return (
                <Button
                  key={slot}
                  type="button"
                  variant={selected ? 'default' : 'outline'}
                  size="sm"
                  disabled={disabled}
                  onClick={() => onTimeChange(slot)}
                  title={
                    state === 'booked'
                      ? 'Already booked; overlap confirmation required when saving'
                      : state === 'outside'
                      ? 'Outside working hours'
                      : state === 'past'
                      ? 'Past time slot cannot be booked'
                      : ''
                  }
                  className={cn(
                    disabled && 'opacity-40 cursor-not-allowed',
                    state === 'booked' && 'line-through',
                    state === 'past' && 'opacity-30 bg-muted/40'
                  )}
                >
                  {slot}
                </Button>
              );
            })}
          </div>
        )}
        {errors?.time && <p className="text-xs text-destructive">{errors.time}</p>}
        {businessHours.isLoading && <p className="text-xs text-muted-foreground">Loading clinic hours…</p>}
        {businessHours.isError && <p role="alert" className="text-xs text-destructive">Could not load clinic hours. Reopen booking to retry.</p>}
        {!showTimeInput && (
          <p className="text-xs text-muted-foreground">
            Greyed-out slots are in the past or outside working hours.
          </p>
        )}
      </div>
    </div>
  );
};
