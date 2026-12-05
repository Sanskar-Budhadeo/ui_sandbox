import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useStaffAuth } from '../../hooks/useStaffAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { CalendarClock, Clock, User, ArrowRight } from 'lucide-react';
import { format, isToday, isTomorrow } from 'date-fns';

interface UpcomingAppointmentsWidgetProps {
  branchId: string;
  onBook?: () => void;
}

export const UpcomingAppointmentsWidget: React.FC<UpcomingAppointmentsWidgetProps> = ({
  branchId,
  onBook,
}) => {
  const navigate = useNavigate();
  const { staffProfile } = useStaffAuth();
  const clinicId = staffProfile?.clinic_id;

  const { data: appointments, isLoading } = useQuery({
    queryKey: ['staff-upcoming-appointments', clinicId, branchId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('appointments')
        .select(
          'id, appointment_date, status, appointment_type, patient:profiles!appointments_patient_id_fkey(id, full_name)'
        )
        .eq('clinic_id', clinicId)
        .eq('branch_id', branchId)
        .is('deleted_at', null)
        .gte('appointment_date', new Date().toISOString())
        .in('status', ['scheduled', 'confirmed'])
        .order('appointment_date', { ascending: true })
        .limit(15);

      if (error) throw error;
      return data ?? [];
    },
    enabled: !!branchId && !!clinicId,
    staleTime: 30_000,
  });

  const dayLabel = (value: string) => {
    const date = new Date(value);
    if (isToday(date)) return 'Today';
    if (isTomorrow(date)) return 'Tomorrow';
    return format(date, 'EEE, MMM d');
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarClock className="h-5 w-5" />
            Upcoming Appointments
          </CardTitle>
          {onBook && (
            <Button size="sm" className="h-7 text-xs" onClick={onBook}>
              Quick book
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : !appointments?.length ? (
          <div className="text-center py-8 text-muted-foreground">
            <CalendarClock className="h-8 w-8 mx-auto mb-2 opacity-40" />
            <p className="text-sm">No upcoming appointments</p>
          </div>
        ) : (
          <ScrollArea className="h-[360px]">
            <div className="space-y-2">
              {appointments.map((apt: any) => (
                <div
                  key={apt.id}
                  className="flex items-center gap-3 rounded-lg border bg-card p-2.5"
                >
                  <div className="flex-1 min-w-0">
                    <p className="flex items-center gap-1.5 text-sm font-medium truncate">
                      <User className="h-3.5 w-3.5 text-muted-foreground" />
                      {apt.patient?.full_name || 'Unknown patient'}
                    </p>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span>{dayLabel(apt.appointment_date)}</span>
                      {apt.appointment_date && (
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {format(new Date(apt.appointment_date), 'HH:mm')}
                        </span>
                      )}
                    </div>
                  </div>
                  <Badge variant="outline" className="shrink-0 text-xs capitalize">
                    {String(apt.status).replace(/_/g, ' ')}
                  </Badge>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="mt-3 w-full text-xs"
          onClick={() => navigate('/staff/calendar')}
        >
          Open calendar
          <ArrowRight className="h-3.5 w-3.5 ml-1" />
        </Button>
      </CardContent>
    </Card>
  );
};
