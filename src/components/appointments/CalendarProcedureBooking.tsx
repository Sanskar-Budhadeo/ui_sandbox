import React, { useState } from 'react';
import { format } from 'date-fns';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ZenotiStyleBookingForm } from './ZenotiStyleBookingForm';
import { ProcedureBookingWizard } from '@/shared/components/procedures/booking/ProcedureBookingWizard';

interface CalendarProcedureBookingProps {
  selectedDate: Date;
  clinicId?: string;
  doctorId?: string;
  branchId?: string;
  onDone: () => void;
  onCancel: () => void;
}

/** Single-visit scheduling shares the calendar form; treatment plans retain sessions and reminders. */
export function CalendarProcedureBooking({ selectedDate, clinicId, doctorId, branchId, onDone, onCancel }: CalendarProcedureBookingProps) {
  const [bookingDate, setBookingDate] = useState(selectedDate);
  return (
    <Tabs defaultValue="appointment" className="h-full flex flex-col min-h-0">
      <TabsList className="mx-4 mt-3 self-start">
        <TabsTrigger value="appointment">Appointment</TabsTrigger>
        <TabsTrigger value="treatment-plan">Multi-session plan</TabsTrigger>
      </TabsList>
      <TabsContent value="appointment" className="flex-1 min-h-0 flex flex-col px-4 pb-4 data-[state=inactive]:hidden">
        <div className="flex items-center gap-3 mb-3">
          <Label htmlFor="procedure-booking-date">Date</Label>
          <Input id="procedure-booking-date" type="date" className="w-auto h-10" value={format(bookingDate, 'yyyy-MM-dd')}
            onChange={event => {
              if (!event.target.value) return;
              const [year, month, day] = event.target.value.split('-').map(Number);
              setBookingDate(new Date(year, month - 1, day));
            }} />
        </div>
        <div className="flex-1 min-h-0">
          <ZenotiStyleBookingForm selectedDate={bookingDate} clinicId={clinicId} doctorId={doctorId}
            preselectedDoctor={doctorId} branchId={branchId && branchId !== 'all' ? branchId : undefined}
            onSuccess={onDone} onCancel={onCancel} />
        </div>
      </TabsContent>
      <TabsContent value="treatment-plan" className="flex-1 min-h-0 data-[state=inactive]:hidden">
        <ProcedureBookingWizard clinicId={clinicId} onDone={onDone} />
      </TabsContent>
    </Tabs>
  );
}