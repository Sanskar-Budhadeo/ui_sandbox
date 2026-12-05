import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { Calendar, Clock } from 'lucide-react';
import { formatDistanceToNow, format, isToday, isTomorrow } from 'date-fns';
import { useNavigate } from 'react-router-dom';

interface Appointment {
  id: string;
  patient_id: string;
  patient_name: string;
  appointment_type: string;
  appointment_date: string;
  status: string;
  duration_minutes?: number;
  notes?: string;
}

export interface UpcomingAppointmentsWidgetProps {
  doctorId: string;
  selectedBranchId?: string;
}

const getStatusColor = (status: string) => {
  switch (status) {
    case 'scheduled':
      return 'text-scoring-good border-scoring-good bg-scoring-good/10';
    case 'confirmed':
      return 'text-category-cosmetic border-category-cosmetic bg-category-cosmetic/10';
    case 'cancelled':
      return 'text-scoring-poor border-scoring-poor bg-scoring-poor/10';
    case 'rescheduled':
      return 'text-scoring-average border-scoring-average bg-scoring-average/10';
    case 'completed':
      return 'text-muted-foreground border-border bg-muted';
    default:
      return 'text-muted-foreground border-border bg-muted';
  }
};

const formatAppointmentDate = (dateString: string) => {
  const date = new Date(dateString);
  if (isToday(date)) return 'Today';
  if (isTomorrow(date)) return 'Tomorrow';
  return format(date, 'MMM d, yyyy');
};

export const UpcomingAppointmentsWidget: React.FC<UpcomingAppointmentsWidgetProps> = ({ 
  doctorId,
  selectedBranchId = 'all'
}) => {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    loadUpcomingAppointments();
  }, [doctorId, selectedBranchId]);

  const loadUpcomingAppointments = async () => {
    try {
      const today = new Date().toISOString();
      const sevenDaysFromNow = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

      let query = (supabase as any)
        .from('appointments')
        .select(`
          id,
          patient_id,
          appointment_type,
          appointment_date,
          status,
          duration_minutes,
          notes,
          profiles!appointments_patient_id_fkey(full_name)
        `)
        .eq('doctor_id', doctorId)
        .gte('appointment_date', today)
        .lte('appointment_date', sevenDaysFromNow);

      // Apply branch filter if not 'all'
      if (selectedBranchId && selectedBranchId !== 'all') {
        query = query.eq('branch_id', selectedBranchId);
      }

      const { data, error } = await query
        .order('appointment_date', { ascending: true })
        .limit(5);

      if (error) throw error;

      const formattedAppointments: Appointment[] = (data || []).map((apt: any) => ({
        id: apt.id,
        patient_id: apt.patient_id,
        patient_name: apt.profiles?.full_name || 'Unknown Patient',
        appointment_type: apt.appointment_type,
        appointment_date: apt.appointment_date,
        status: apt.status,
        duration_minutes: apt.duration_minutes,
        notes: apt.notes
      }));

      setAppointments(formattedAppointments);
    } catch (error) {
      console.error('Error loading appointments:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Card className="bg-card rounded-lg border border-border">
        <CardHeader className="pb-2 pt-3 px-3">
          <CardTitle className="text-base font-bold text-foreground">Upcoming Appointments</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 p-3 pt-0">
          {[1, 2, 3].map(i => (
            <div key={i} className="animate-pulse bg-muted rounded-lg h-12" />
          ))}
        </CardContent>
      </Card>
    );
  }

  if (appointments.length === 0) {
    return (
      <Card className="bg-card rounded-lg border border-border">
        <CardHeader className="pb-2 pt-3 px-3">
          <CardTitle className="text-base font-bold text-foreground">Upcoming Appointments</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center py-6 p-3 pt-0">
          <Calendar className="w-10 h-10 text-muted-foreground mb-2" />
          <p className="text-xs text-muted-foreground mb-3">No upcoming appointments</p>
          <Button
            size="sm"
            onClick={() => navigate('/doctor/calendar')}
            className="bg-primary text-primary-foreground hover:bg-primary/90 text-xs h-8"
          >
            Schedule Appointment
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card rounded-lg border border-border">
      <CardHeader className="pb-2 pt-3 px-3">
        <CardTitle className="text-base font-bold text-foreground">Upcoming Appointments</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 p-3 pt-0">
        {appointments.map(appointment => (
          <div
            key={appointment.id}
            className="bg-card border border-border rounded-lg p-2 hover:shadow-sm hover:border-primary/30 transition-all cursor-pointer"
            onClick={() => navigate(`/doctor/calendar`)}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <Calendar className={`w-3 h-3 ${getStatusColor(appointment.status).split(' ')[0]}`} />
                  <p className="text-xs font-semibold text-foreground truncate">
                    {appointment.patient_name}
                  </p>
                </div>
                <p className="text-[10px] text-muted-foreground capitalize mb-1.5">
                  {appointment.appointment_type.replace('_', ' ')}
                </p>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-foreground font-medium">
                    {formatAppointmentDate(appointment.appointment_date)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center gap-0.5 text-[10px] text-muted-foreground">
                      <Clock className="w-2.5 h-2.5" />
                      {format(new Date(appointment.appointment_date), 'HH:mm')}
                    </div>
                    <Badge variant="outline" className={`text-[9px] px-1.5 py-0 ${getStatusColor(appointment.status)}`}>
                      {appointment.status}
                    </Badge>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
};
