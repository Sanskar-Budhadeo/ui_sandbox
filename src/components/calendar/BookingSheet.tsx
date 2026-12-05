import React, { useEffect, useState } from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CalendarIcon } from 'lucide-react';
import { format, startOfDay } from 'date-fns';
import { cn } from '@/lib/utils';
import { Resource } from './types';
import { ZenotiStyleBookingForm } from '@/components/appointments/ZenotiStyleBookingForm';

interface BookingSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedDate: Date;
  /** Optional: when omitted the cashier/staff picks a slot inside the form. */
  selectedTime?: string;
  selectedResource?: Resource;
  branchId?: string;
  clinicId?: string;
  doctorId?: string;
  onBookingComplete?: () => void;
  onAppointmentCreated?: (ids: string[]) => void | Promise<void>;
  preselectedPatient?: { id: string; full_name?: string | null; phone?: string | null; email?: string | null } | null;
  allowedProcedureIds?: string[];
  title?: string;
}

/**
 * Shared booking sheet used by the clinic-admin, doctor and staff portals.
 * The booking date can be changed right here, independent of the calendar view.
 */
export const BookingSheet: React.FC<BookingSheetProps> = ({
  open,
  onOpenChange,
  selectedDate,
  preselectedPatient,
  allowedProcedureIds,
  selectedTime,
  selectedResource,
  branchId,
  clinicId,
  doctorId,
  onBookingComplete,
  onAppointmentCreated,
  title = 'Book Appointment',
}) => {
  const [bookingDate, setBookingDate] = useState<Date>(selectedDate);
  const [pickerOpen, setPickerOpen] = useState(false);
  // A time picked on the calendar only applies to the original day.
  const dateChanged = bookingDate.toDateString() !== selectedDate.toDateString();

  useEffect(() => {
    if (open) setBookingDate(selectedDate);
  }, [open, selectedDate]);

  const preselectedDoctor = selectedResource?.type === 'doctor'
    ? selectedResource.id
    : doctorId;
  const preselectedRoom = selectedResource?.type === 'room'
    ? selectedResource.id
    : undefined;
  const effectiveTime = dateChanged ? '' : (selectedTime ?? '');

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-3xl lg:max-w-4xl flex flex-col overflow-hidden p-0">
        <SheetHeader className="p-4 pb-2">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription asChild>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" className="h-8 gap-2 font-normal">
                    <CalendarIcon className="h-4 w-4" />
                    {format(bookingDate, 'EEEE, MMMM d, yyyy')}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 z-[10000]" align="start">
                  <Calendar
                    mode="single"
                    selected={bookingDate}
                    onSelect={(d) => {
                      if (d) {
                        setBookingDate(d);
                        setPickerOpen(false);
                      }
                    }}
                    disabled={(d) => d < startOfDay(new Date())}
                    initialFocus
                    className={cn('p-3 pointer-events-auto')}
                  />
                </PopoverContent>
              </Popover>
              <span>{effectiveTime ? `at ${effectiveTime}` : 'pick an available time slot'}</span>
              {selectedResource && (
                <Badge variant="outline">{selectedResource.name}</Badge>
              )}
            </div>
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 min-h-0 px-4 pb-4">
          <ZenotiStyleBookingForm
            mode="quick"
            key={`${selectedResource?.id || "none"}-${selectedTime || ""}-${open ? 1 : 0}`}
            selectedDate={bookingDate}
            selectedTime={effectiveTime}
            preselectedDoctor={preselectedDoctor}
            preselectedRoom={preselectedRoom}
            branchId={selectedResource?.branchId || (branchId && branchId !== 'all' ? branchId : undefined)}
            doctorId={doctorId}
            clinicId={clinicId}
            preselectedPatient={preselectedPatient}
            allowedProcedureIds={allowedProcedureIds}
            onAppointmentCreated={onAppointmentCreated}
            onSuccess={() => {
              onBookingComplete?.();
              onOpenChange(false);
            }}
            onCancel={() => onOpenChange(false)}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
};
