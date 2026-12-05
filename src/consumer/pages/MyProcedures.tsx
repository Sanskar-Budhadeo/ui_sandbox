import { useFamily } from '@/consumer/context/FamilyContext';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Calendar, Clock, User, Phone } from 'lucide-react';
import { format } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import { useFirebaseNotifications } from '@/hooks/useFirebaseNotifications';

interface ProcedureBooking {
  id: string;
  booking_status: string;
  total_sessions: number;
  completed_sessions: number;
  clinic_procedures: {
    procedure_name: string;
  };
  profiles: {
    full_name: string;
  };
  procedure_sessions: Array<{
    id: string;
    session_number: number;
    scheduled_date: string;
    status: string;
  }>;
}

export default function MyProcedures() {
  const [bookings, setBookings] = useState<ProcedureBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const { requestPermission, isSupported, permission } = useFirebaseNotifications();

  const { activePatientId } = useFamily();

  useEffect(() => {
    fetchMyProcedures();
  }, [activePatientId]);

  const fetchMyProcedures = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('procedure_bookings')
        .select(`
          *,
          clinic_procedures!inner(
            procedure_name
          ),
          profiles!procedure_bookings_doctor_id_fkey(
            full_name
          ),
          procedure_sessions(
            id,
            session_number,
            scheduled_date,
            status
          )
        `)
        .eq('patient_id', activePatientId || user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setBookings(data || []);
    } catch (error) {
      console.error('Error fetching procedures:', error);
      toast({
        title: 'Error',
        description: 'Failed to load your procedures',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const enableNotifications = async () => {
    const granted = await requestPermission();
    if (granted) {
      toast({
        title: 'Success',
        description: 'You will receive notifications for upcoming sessions',
      });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-500/10 text-green-700 border-green-200';
      case 'pending':
        return 'bg-blue-500/10 text-blue-700 border-blue-200';
      case 'missed':
        return 'bg-red-500/10 text-red-700 border-red-200';
      case 'rescheduled':
        return 'bg-amber-500/10 text-amber-700 border-amber-200';
      default:
        return 'bg-gray-500/10 text-gray-700 border-gray-200';
    }
  };

  const activeBookings = bookings.filter(b => b.booking_status === 'active' || b.booking_status === 'pending');
  const completedBookings = bookings.filter(b => b.booking_status === 'completed');
  const cancelledBookings = bookings.filter(b => b.booking_status === 'cancelled');

  if (loading) {
    return (
      <div className="w-full space-y-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-muted-foreground">Loading your procedures...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">My Procedures</h1>
          <p className="text-muted-foreground">Track your treatment progress</p>
        </div>
        {isSupported && permission !== 'granted' && (
          <Button onClick={enableNotifications} variant="outline">
            <Clock className="h-4 w-4 mr-2" />
            Enable Notifications
          </Button>
        )}
      </div>

      <Tabs defaultValue="active" className="w-full">
        <TabsList>
          <TabsTrigger value="active">
            Active ({activeBookings.length})
          </TabsTrigger>
          <TabsTrigger value="completed">
            Completed ({completedBookings.length})
          </TabsTrigger>
          {cancelledBookings.length > 0 && (
            <TabsTrigger value="cancelled">
              Cancelled ({cancelledBookings.length})
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="active" className="space-y-4">
          {activeBookings.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Calendar className="h-16 w-16 text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No active procedures</p>
              </CardContent>
            </Card>
          ) : (
            activeBookings.map((booking) => (
              <Card key={booking.id}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle>{booking.clinic_procedures.procedure_name}</CardTitle>
                      <CardDescription className="flex items-center gap-2 mt-2">
                        <User className="h-4 w-4" />
                        Dr. {booking.profiles.full_name}
                      </CardDescription>
                    </div>
                    <Badge className={getStatusColor(booking.booking_status)}>
                      {booking.booking_status.charAt(0).toUpperCase() + booking.booking_status.slice(1)}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="text-sm text-muted-foreground">
                    Progress: {booking.completed_sessions} / {booking.total_sessions} sessions completed
                  </div>
                  
                  <div className="space-y-2">
                    <h4 className="font-semibold text-sm">Upcoming Sessions</h4>
                    {booking.procedure_sessions
                      .filter(s => s.status === 'pending' || s.status === 'missed')
                      .sort((a, b) => new Date(a.scheduled_date).getTime() - new Date(b.scheduled_date).getTime())
                      .slice(0, 3)
                      .map((session) => (
                        <div
                          key={session.id}
                          className="flex items-center justify-between p-3 border rounded-lg"
                        >
                          <div className="flex items-center gap-3">
                            <Calendar className="h-4 w-4 text-muted-foreground" />
                            <div>
                              <div className="font-medium text-sm">Session {session.session_number}</div>
                              <div className="text-xs text-muted-foreground">
                                {format(new Date(session.scheduled_date), 'MMM dd, yyyy • hh:mm a')}
                              </div>
                            </div>
                          </div>
                          <Badge className={getStatusColor(session.status)}>
                            {session.status}
                          </Badge>
                        </div>
                      ))}
                  </div>

                  {booking.procedure_sessions.some(s => s.status === 'missed') && (
                    <Button variant="outline" className="w-full">
                      <Phone className="h-4 w-4 mr-2" />
                      Contact Clinic to Reschedule
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="completed" className="space-y-4">
          {completedBookings.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Calendar className="h-16 w-16 text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No completed procedures</p>
              </CardContent>
            </Card>
          ) : (
            completedBookings.map((booking) => (
              <Card key={booking.id}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle>{booking.clinic_procedures.procedure_name}</CardTitle>
                      <CardDescription className="flex items-center gap-2 mt-2">
                        <User className="h-4 w-4" />
                        Dr. {booking.profiles.full_name}
                      </CardDescription>
                    </div>
                    <Badge className={getStatusColor(booking.booking_status)}>Completed</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-sm text-muted-foreground">
                    {booking.total_sessions} sessions completed
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        {cancelledBookings.length > 0 && (
          <TabsContent value="cancelled" className="space-y-4">
            {cancelledBookings.map((booking) => (
              <Card key={booking.id}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle>{booking.clinic_procedures.procedure_name}</CardTitle>
                      <CardDescription className="flex items-center gap-2 mt-2">
                        <User className="h-4 w-4" />
                        Dr. {booking.profiles.full_name}
                      </CardDescription>
                    </div>
                    <Badge className={getStatusColor(booking.booking_status)}>Cancelled</Badge>
                  </div>
                </CardHeader>
              </Card>
            ))}
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
