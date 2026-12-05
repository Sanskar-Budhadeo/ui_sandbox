import React, { useState, useEffect } from 'react';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Calendar, ChevronLeft, ChevronRight, Plus, Clock, User } from 'lucide-react';
import { format, addDays, startOfWeek, isSameDay } from 'date-fns';

interface Resource {
  id: string;
  resource_name: string;
  resource_type: string;
}

interface Booking {
  id: string;
  resource_id: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  status: string;
  notes: string | null;
  patient?: { full_name: string };
  procedure?: { procedure_name: string };
}

interface Maintenance {
  id: string;
  resource_id: string;
  title: string;
  start_datetime: string;
  end_datetime: string;
  maintenance_type: string;
  status: string;
}

const TIME_SLOTS = Array.from({ length: 24 }, (_, i) => {
  const hour = Math.floor(i / 2) + 9; // 9 AM to 8 PM
  const minutes = i % 2 === 0 ? '00' : '30';
  return `${hour.toString().padStart(2, '0')}:${minutes}`;
}).slice(0, 22); // 9 AM to 8 PM

export const ResourceCalendar = () => {
  const { clinicId } = useClinicAdminAuth();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const [resources, setResources] = useState<Resource[]>([]);
  const [selectedResource, setSelectedResource] = useState<string>('');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [maintenances, setMaintenances] = useState<Maintenance[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);

  const [formData, setFormData] = useState({
    booking_date: format(new Date(), 'yyyy-MM-dd'),
    start_time: '09:00',
    end_time: '10:00',
    notes: ''
  });

  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  useEffect(() => {
    if (clinicId) {
      fetchResources();
    }
  }, [clinicId]);

  useEffect(() => {
    if (selectedResource) {
      fetchBookings();
      fetchMaintenances();
      const interval = setInterval(() => { fetchBookings(); fetchMaintenances(); }, 30_000);
      return () => clearInterval(interval);
    }
  }, [selectedResource, currentDate]);

  const fetchResources = async () => {
    const { data, error } = await supabase
      .from('clinic_resources')
      .select('id, resource_name, resource_type')
      .eq('clinic_id', clinicId)
      .eq('is_available', true)
      .order('resource_name');

    if (!error && data?.length) {
      setResources(data);
      setSelectedResource(data[0].id);
    }
    setLoading(false);
  };

  const fetchBookings = async () => {
    const weekEnd = addDays(weekStart, 7);
    
    const { data } = await supabase
      .from('resource_bookings')
      .select(`
        *,
        patient:profiles!resource_bookings_patient_id_fkey(full_name),
        procedure:clinic_procedures(procedure_name)
      `)
      .eq('resource_id', selectedResource)
      .gte('booking_date', format(weekStart, 'yyyy-MM-dd'))
      .lt('booking_date', format(weekEnd, 'yyyy-MM-dd'))
      .neq('status', 'cancelled');

    setBookings(data || []);
  };

  const fetchMaintenances = async () => {
    const weekEnd = addDays(weekStart, 7);
    
    const { data } = await supabase
      .from('resource_maintenance')
      .select('*')
      .eq('resource_id', selectedResource)
      .gte('start_datetime', weekStart.toISOString())
      .lt('end_datetime', weekEnd.toISOString())
      .neq('status', 'cancelled');

    setMaintenances(data || []);
  };

  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinicId || !selectedResource) return;

    const { error } = await supabase
      .from('resource_bookings')
      .insert({
        resource_id: selectedResource,
        clinic_id: clinicId,
        booking_date: formData.booking_date,
        start_time: formData.start_time,
        end_time: formData.end_time,
        notes: formData.notes || null,
        status: 'scheduled'
      });

    if (error) {
      toast.error('Failed to create booking');
    } else {
      toast.success('Booking created');
      setDialogOpen(false);
      fetchBookings();
    }
  };

  const cancelBooking = async (id: string) => {
    const { error } = await supabase
      .from('resource_bookings')
      .update({ status: 'cancelled' })
      .eq('id', id);

    if (!error) {
      toast.success('Booking cancelled');
      fetchBookings();
    }
  };

  const getBookingsForSlot = (date: Date, time: string) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    return bookings.filter(b => 
      b.booking_date === dateStr && 
      b.start_time <= time && 
      b.end_time > time
    );
  };

  const getMaintenanceForSlot = (date: Date, time: string) => {
    return maintenances.filter(m => {
      const start = new Date(m.start_datetime);
      const end = new Date(m.end_datetime);
      const slotTime = new Date(`${format(date, 'yyyy-MM-dd')}T${time}`);
      return slotTime >= start && slotTime < end;
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'scheduled': return 'bg-blue-100 border-blue-300 text-blue-800';
      case 'in_progress': return 'bg-green-100 border-green-300 text-green-800';
      case 'completed': return 'bg-gray-100 border-gray-300 text-gray-800';
      default: return 'bg-gray-100 border-gray-300 text-gray-600';
    }
  };

  return (
    <div className="space-y-6">
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Booking</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreateBooking} className="space-y-4">
              <div className="space-y-2">
                <Label>Date</Label>
                <Input
                  type="date"
                  value={formData.booking_date}
                  onChange={(e) => setFormData({ ...formData, booking_date: e.target.value })}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Start Time</Label>
                  <Select 
                    value={formData.start_time}
                    onValueChange={(value) => setFormData({ ...formData, start_time: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TIME_SLOTS.map((time) => (
                        <SelectItem key={time} value={time}>{time}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>End Time</Label>
                  <Select 
                    value={formData.end_time}
                    onValueChange={(value) => setFormData({ ...formData, end_time: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TIME_SLOTS.map((time) => (
                        <SelectItem key={time} value={time}>{time}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Notes</Label>
                <Input
                  placeholder="Optional notes..."
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                />
              </div>
              <Button type="submit" className="w-full">Create Booking</Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* Resource Selector */}
      <Card>
        <CardContent className="py-4">
          <div className="flex items-center gap-4">
            <Label>Resource:</Label>
            <Select value={selectedResource} onValueChange={setSelectedResource}>
              <SelectTrigger className="w-64">
                <SelectValue placeholder="Select resource" />
              </SelectTrigger>
              <SelectContent>
                {resources.map((resource) => (
                  <SelectItem key={resource.id} value={resource.id}>
                    {resource.resource_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Week Navigation */}
            <div className="flex items-center gap-2 ml-auto">
              <Button 
                variant="outline" 
                size="icon"
                onClick={() => setCurrentDate(addDays(currentDate, -7))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="font-medium min-w-[180px] text-center">
                {format(weekStart, 'MMM d')} - {format(addDays(weekStart, 6), 'MMM d, yyyy')}
              </span>
              <Button 
                variant="outline" 
                size="icon"
                onClick={() => setCurrentDate(addDays(currentDate, 7))}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button 
                variant="outline" 
                onClick={() => setCurrentDate(new Date())}
              >
                Today
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Calendar Grid */}
      {loading ? (
        <div className="text-center py-12 text-muted-foreground">Loading...</div>
      ) : !selectedResource ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Calendar className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">Select a resource to view its calendar</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0 overflow-auto">
            <div className="min-w-[800px]">
              {/* Header */}
              <div className="grid grid-cols-8 border-b">
                <div className="p-2 text-center text-sm font-medium bg-muted">Time</div>
                {weekDays.map((day) => (
                  <div 
                    key={day.toISOString()} 
                    className={`p-2 text-center text-sm font-medium border-l ${
                      isSameDay(day, new Date()) ? 'bg-primary/10' : 'bg-muted'
                    }`}
                  >
                    <div>{format(day, 'EEE')}</div>
                    <div className="text-lg">{format(day, 'd')}</div>
                  </div>
                ))}
              </div>

              {/* Time Slots */}
              {TIME_SLOTS.filter((_, i) => i % 2 === 0).map((time) => (
                <div key={time} className="grid grid-cols-8 border-b min-h-[60px]">
                  <div className="p-2 text-xs text-muted-foreground bg-muted/50 flex items-start">
                    {time}
                  </div>
                  {weekDays.map((day) => {
                    const slotBookings = getBookingsForSlot(day, time);
                    const slotMaintenance = getMaintenanceForSlot(day, time);

                    return (
                      <div 
                        key={`${day.toISOString()}-${time}`} 
                        className={`p-1 border-l relative ${
                          isSameDay(day, new Date()) ? 'bg-primary/5' : ''
                        }`}
                      >
                        {slotMaintenance.map((m) => (
                          <div 
                            key={m.id}
                            className="bg-orange-100 border border-orange-300 rounded p-1 text-xs mb-1"
                          >
                            <span className="font-medium">🔧 {m.title}</span>
                          </div>
                        ))}
                        {slotBookings.map((booking) => (
                          <div 
                            key={booking.id}
                            className={`rounded p-1 text-xs mb-1 border ${getStatusColor(booking.status)}`}
                          >
                            <div className="flex items-center gap-1 font-medium">
                              <Clock className="h-3 w-3" />
                              {booking.start_time} - {booking.end_time}
                            </div>
                            {booking.patient && (
                              <div className="flex items-center gap-1 mt-0.5">
                                <User className="h-3 w-3" />
                                {booking.patient.full_name}
                              </div>
                            )}
                            {booking.procedure && (
                              <Badge variant="outline" className="text-xs mt-1">
                                {booking.procedure.procedure_name}
                              </Badge>
                            )}
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Today's Bookings Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Today's Bookings</CardTitle>
        </CardHeader>
        <CardContent>
          {bookings.filter(b => b.booking_date === format(new Date(), 'yyyy-MM-dd')).length === 0 ? (
            <p className="text-center text-muted-foreground py-4">No bookings for today</p>
          ) : (
            <div className="divide-y">
              {bookings
                .filter(b => b.booking_date === format(new Date(), 'yyyy-MM-dd'))
                .sort((a, b) => a.start_time.localeCompare(b.start_time))
                .map((booking) => (
                  <div key={booking.id} className="py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="text-sm">
                        <span className="font-medium">{booking.start_time}</span>
                        <span className="text-muted-foreground"> - </span>
                        <span className="font-medium">{booking.end_time}</span>
                      </div>
                      <div>
                        <p className="font-medium">{booking.patient?.full_name || 'No patient'}</p>
                        {booking.procedure && (
                          <p className="text-sm text-muted-foreground">{booking.procedure.procedure_name}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={getStatusColor(booking.status)}>
                        {booking.status}
                      </Badge>
                      {booking.status === 'scheduled' && (
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => cancelBooking(booking.id)}
                        >
                          Cancel
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
