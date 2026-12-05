import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Calendar } from '@/components/ui/calendar';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { CalendarDays, Clock, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { BookingSheet } from '@/components/calendar/BookingSheet';
import { Button } from '@/components/ui/button';
import { useStaffAuth } from '@/staff/hooks/useStaffAuth';

interface Appointment {
  id: string;
  appointment_date: string;
  status: string;
  appointment_type: string;
  patient: { full_name: string } | null;
}

export const AppointmentScheduler = () => {
  const { toast } = useToast();
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const { staffProfile } = useStaffAuth();

  useEffect(() => {
    fetchAppointments();
  }, [selectedDate, staffProfile?.clinic_id]);

  const fetchAppointments = async () => {
    if (!staffProfile?.clinic_id) { setAppointments([]); setIsLoading(false); return; }
    setIsLoading(true);
    try {
      const startOfDay = format(selectedDate, 'yyyy-MM-dd') + 'T00:00:00';
      const endOfDay = format(selectedDate, 'yyyy-MM-dd') + 'T23:59:59';

      const { data } = await supabase
        .from('appointments')
        .select(`
          id, appointment_date, status, appointment_type,
          profiles!appointments_patient_id_fkey(full_name)
        `)
        .gte('appointment_date', startOfDay)
        .lte('appointment_date', endOfDay)
        .eq('clinic_id', staffProfile.clinic_id)
        .order('appointment_date');

      setAppointments((data || []).map(apt => ({
        id: apt.id,
        appointment_date: apt.appointment_date,
        status: apt.status,
        appointment_type: apt.appointment_type,
        patient: apt.profiles as { full_name: string } | null
      })));
    } catch (error) {
      console.error('Error fetching appointments:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Appointment Scheduler</h1>
          <p className="text-muted-foreground">Book and manage appointments</p>
        </div>
      </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Calendar */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5" />
                Select Date
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Calendar
                mode="single"
                selected={selectedDate}
                onSelect={(date) => date && setSelectedDate(date)}
                className="rounded-md border"
              />
            </CardContent>
          </Card>

          {/* Booking Form - Using Unified Form */}
          <Card>
            <CardHeader>
              <CardTitle>New Appointment</CardTitle>
            </CardHeader>
            <CardContent>
              <Button className="w-full" onClick={() => setBookingOpen(true)}>
                Book Appointment for {format(selectedDate, 'MMM d, yyyy')}
              </Button>
              <BookingSheet
                open={bookingOpen}
                onOpenChange={setBookingOpen}
                selectedDate={selectedDate}
                branchId={staffProfile?.branch_id ?? undefined}
                clinicId={staffProfile?.clinic_id ?? undefined}
                onBookingComplete={() => { setBookingOpen(false); fetchAppointments(); }}
              />
            </CardContent>
          </Card>

          {/* Day's Appointments */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                {format(selectedDate, 'EEEE, MMM d')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : appointments.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">
                  No appointments scheduled
                </p>
              ) : (
                <div className="space-y-2">
                  {appointments.map((apt) => (
                    <div
                      key={apt.id}
                      className="flex items-center justify-between p-3 border rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        <div className="text-lg font-mono">
                          {format(new Date(apt.appointment_date), 'HH:mm')}
                        </div>
                        <div>
                          <p className="font-medium">{apt.patient?.full_name || 'Unknown'}</p>
                          <p className="text-sm text-muted-foreground capitalize">
                            {apt.appointment_type.replace('_', ' ')}
                          </p>
                        </div>
                      </div>
                      <Badge
                        variant={
                          apt.status === 'completed' ? 'default' :
                          apt.status === 'cancelled' ? 'destructive' :
                          'secondary'
                        }
                      >
                        {apt.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
  );
};
