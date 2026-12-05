import { useClinic } from '@/hooks/useClinic';
import React, { useState, useEffect, useRef } from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { History, Calendar, User, Clock, Plus, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface LastVisitsPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string | null;
  patientName?: string;
  onBookService?: (services: string[]) => void;
}

interface VisitData {
  id: string;
  appointment_date: string;
  doctor_name: string;
  services: {
    id: string;
    name: string;
    price: number;
    available: boolean;
  }[];
  status: string;
}

export const LastVisitsPanel: React.FC<LastVisitsPanelProps> = ({
  open,
  onOpenChange,
  patientId,
  patientName,
  onBookService,
}) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const request = useRef(0);
  const [visits, setVisits] = useState<VisitData[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedServices, setSelectedServices] = useState<string[]>([]);

  useEffect(() => {
    setVisits([]);
    setSelectedServices([]);
    if (open && patientId && clinicId) {
      fetchLastVisits();
      setSelectedServices([]);
    }
    return () => { request.current += 1; };
  }, [open, patientId, clinicId]);

  const fetchLastVisits = async () => {
    if (!patientId || !clinicId) { setLoading(false); return; }
    const version = ++request.current;
    
    setLoading(true);
    try {
      // Fetch last 5 completed appointments
      const { data: appointments, error } = await supabase
        .from('appointments')
        .select(`
          id,
          appointment_date,
          status,
          doctor_id,
          profiles!appointments_doctor_id_fkey(full_name)
        `)
        .eq('patient_id', patientId).eq('clinic_id', clinicId)
        .in('status', ['completed', 'paid'])
        .order('appointment_date', { ascending: false })
        .limit(5);

      if (error) throw error;

      // Fetch services for each appointment
      const appointmentIds = (appointments || []).map(a => a.id);
      const { data: servicesData } = appointmentIds.length > 0
        ? await supabase
            .from('appointment_services')
            .select('appointment_id, id, service_name, price')
            .in('appointment_id', appointmentIds)
        : { data: [] };

      // Group services by appointment
      const servicesByAppointment = new Map<string, any[]>();
      (servicesData || []).forEach((service: any) => {
        if (!servicesByAppointment.has(service.appointment_id)) {
          servicesByAppointment.set(service.appointment_id, []);
        }
        servicesByAppointment.get(service.appointment_id)?.push({
          id: service.id,
          name: service.service_name,
          price: service.price || 0,
          available: true, // Assume available; could check against current center's procedures
        });
      });

      const formattedVisits: VisitData[] = (appointments || []).map((appt: any) => ({
        id: appt.id,
        appointment_date: appt.appointment_date,
        doctor_name: appt.profiles?.full_name || 'Unknown',
        services: servicesByAppointment.get(appt.id) || [],
        status: appt.status,
      }));

      if (version === request.current) setVisits(formattedVisits);
    } catch (error) {
      console.error('Error fetching last visits:', error);
    } finally {
      if (version === request.current) setLoading(false);
    }
  };

  const toggleService = (serviceName: string) => {
    setSelectedServices(prev =>
      prev.includes(serviceName)
        ? prev.filter(s => s !== serviceName)
        : [...prev, serviceName]
    );
  };

  const handleBookSelected = () => {
    if (onBookService && selectedServices.length > 0) {
      onBookService(selectedServices);
      onOpenChange(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-lg">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <History className="h-5 w-5 text-primary" />
            Last 5 Visits
            {patientName && (
              <span className="text-muted-foreground font-normal">
                — {patientName}
              </span>
            )}
          </SheetTitle>
          <SheetDescription>
            View recent appointments and quickly rebook services.
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="h-[calc(100vh-200px)] mt-6 pr-4">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full" />
            </div>
          ) : visits.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No previous visits found
            </div>
          ) : (
            <div className="space-y-4">
              {visits.map((visit) => (
                <div 
                  key={visit.id} 
                  className="border rounded-lg p-4 bg-card"
                >
                  {/* Visit Header */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2 text-sm">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium">
                        {format(new Date(visit.appointment_date), 'MMM d, yyyy')}
                      </span>
                      <span className="text-muted-foreground">
                        at {format(new Date(visit.appointment_date), 'h:mm a')}
                      </span>
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {visit.status}
                    </Badge>
                  </div>

                  {/* Provider */}
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-3">
                    <User className="h-4 w-4" />
                    <span>{visit.doctor_name}</span>
                  </div>

                  {/* Services */}
                  {visit.services.length > 0 ? (
                    <div className="space-y-2">
                      <p className="text-xs text-muted-foreground uppercase tracking-wide">
                        Services
                      </p>
                      {visit.services.map((service) => (
                        <div 
                          key={service.id}
                          className={cn(
                            "flex items-center justify-between p-2 rounded-md border",
                            !service.available && "opacity-50"
                          )}
                        >
                          <div className="flex items-center gap-2">
                            <Checkbox
                              id={`service-${service.id}`}
                              checked={selectedServices.includes(service.name)}
                              onCheckedChange={() => toggleService(service.name)}
                              disabled={!service.available}
                            />
                            <label 
                              htmlFor={`service-${service.id}`}
                              className={cn(
                                "text-sm cursor-pointer",
                                !service.available && "line-through"
                              )}
                            >
                              {service.name}
                            </label>
                          </div>
                          <span className="text-sm text-muted-foreground">
                            ₹{service.price.toFixed(0)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground italic">
                      No services recorded
                    </p>
                  )}
                </div>
              ))}

              {/* Info Note */}
              <p className="text-xs text-muted-foreground text-center py-2">
                Greyed out services are not available at this center. 
                Add-ons are not shown in this list.
              </p>
            </div>
          )}
        </ScrollArea>

        {/* Book Selected Button */}
        {selectedServices.length > 0 && onBookService && (
          <div className="absolute bottom-0 left-0 right-0 p-4 bg-background border-t">
            <Button 
              onClick={handleBookSelected} 
              className="w-full"
            >
              <Plus className="h-4 w-4 mr-2" />
              Book {selectedServices.length} Selected Service{selectedServices.length > 1 ? 's' : ''}
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};
