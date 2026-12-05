import { useClinic } from '@/hooks/useClinic';
import React, { useState, useEffect, useMemo } from 'react';
import { format } from 'date-fns';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { SchedulerAppointment } from './types';
import { supabase } from '@/integrations/supabase/client';
import { fetchClinicServices } from '@/lib/fetchClinicServices';
import { useToast } from '@/hooks/use-toast';
import { Search, Plus, Check, Clock, Loader2, AlertTriangle, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAddServicesWithRooms } from './useAddServicesWithRooms';

interface AddServicesSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointment: SchedulerAppointment | null;
  onServicesAdded: () => void;
  appointments?: SchedulerAppointment[];
  /** 
   * Mode for adding services:
   * - 'chain': Creates new appointments after the current one (default)
   * - 'add_to_existing': Adds services to the existing appointment's appointment_services table
   */
  mode?: 'chain' | 'add_to_existing';
}

interface Service {
  id: string;
  procedure_name: string;
  procedure_category: string;
  duration_minutes: number;
  procedure_description?: string;
  base_price: number;
}

export const AddServicesSheet: React.FC<AddServicesSheetProps> = ({
  open,
  onOpenChange,
  appointment,
  onServicesAdded,
  appointments = [],
  mode = 'chain'
}) => {
  const { toast } = useToast();
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const { addServices, roomDialog, roomPickerOpen } = useAddServicesWithRooms();
  const [current, setCurrent] = useState<{ id: string; service_name: string; price: number | null; kind: 'service' | 'chained' }[]>([]);

  const loadCurrent = async () => {
    if (!appointment || !clinicId) { setCurrent([]); return; }
    const sb: any = supabase;
    const { data } = await sb
      .from('appointment_services')
      .select('id, service_name, price, procedure_id, appointments!inner(clinic_id)')
      .eq('appointment_id', appointment.id).eq('appointments.clinic_id', clinicId)
      .order('created_at');
    const rows: any[] = (data || []).map((r: any) => ({ ...r, kind: 'service' }));
    // Services added via chain mode live on their own follow-on bookings the same day.
    try {
      const dayEnd = new Date(appointment.startTime);
      dayEnd.setHours(23, 59, 59, 999);
      const { data: chained } = await sb
        .from('appointments')
        .select('id, appointment_type, appointment_date, appointment_services(price)')
        .eq('patient_id', appointment.patientId).eq('clinic_id', clinicId)
        // KAN-76: added services may be assigned to another doctor/therapist —
        // list them all so every one can be removed.
        .eq('notes', 'Added to appointment')
        .gte('appointment_date', new Date(appointment.startTime).toISOString())
        .lte('appointment_date', dayEnd.toISOString())
        .neq('id', appointment.id)
        .not('status', 'in', '(cancelled,completed,no_show)')
        .order('appointment_date');
      (chained || []).forEach((a: any) => rows.push({
        id: a.id,
        service_name: a.appointment_type,
        price: a.appointment_services?.[0]?.price ?? null,
        kind: 'chained',
      }));
    } catch (e) {
      console.warn('Could not load added services', e);
    }
    setCurrent(rows);
  };
  useEffect(() => { if (open) loadCurrent(); }, [open, appointment?.id, clinicId]);

  const removeCurrent = async (id: string, name: string, kind: 'service' | 'chained' = 'service') => {
    if (!clinicId || !appointment) return;
    if (!current.some(row => row.id === id)) return;
    if (!window.confirm(`Remove "${name}" from this booking?`)) return;
    const { error } = kind === 'chained'
      ? await (supabase as any).from('appointments').update({ status: 'cancelled', notes: 'Added to appointment (removed)' }).eq('id', id).eq('clinic_id', clinicId).eq('patient_id', appointment.patientId)
      : await (supabase as any).from('appointment_services').delete().eq('id', id).eq('appointment_id', appointment.id);
    if (!error && kind === 'service' && appointment) {
      const row: any = current.find((c) => c.id === id);
      if (row?.procedure_id) {
        await (supabase as any).from('resource_bookings').update({ status: 'cancelled' })
          .eq('appointment_id', appointment.id).eq('procedure_id', row.procedure_id);
      }
    }
    if (error) {
      toast({ title: 'Could not remove service', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Service removed' });
    await loadCurrent();
    onServicesAdded();
  };

  // Fetch available services/procedures
  useEffect(() => {
    const fetchServices = async () => {
      if (!appointment || !clinicId) { setServices([]); setLoading(false); return; }

      try {
        const data = await fetchClinicServices(appointment.providerId, undefined, clinicId);
        setServices(data as Service[]);
      } catch (error) {
        console.error('Error fetching services:', error);
      } finally {
        setLoading(false);
      }
    };


    if (open) {
      fetchServices();
    }
  }, [open, appointment, clinicId]);

  // Find the next appointment for this provider after the current appointment ends
  const nextAppointment = useMemo(() => {
    if (!appointment || !appointments.length) return null;
    
    return appointments
      .filter(apt => 
        apt.providerId === appointment.providerId &&
        apt.id !== appointment.id &&
        apt.startTime > appointment.endTime &&
        apt.status !== 'cancelled' &&
        apt.status !== 'no_show'
      )
      .sort((a, b) => a.startTime.getTime() - b.startTime.getTime())[0] || null;
  }, [appointment, appointments]);

  // Calculate available window in minutes
  const availableWindowMinutes = useMemo(() => {
    if (!appointment || !nextAppointment) return null;
    return Math.floor((nextAppointment.startTime.getTime() - appointment.endTime.getTime()) / 60000);
  }, [appointment, nextAppointment]);

  // Calculate total duration of selected services
  const totalSelectedDuration = useMemo(() => {
    const selectedServiceDetails = services.filter(s => selectedServices.includes(s.id));
    return selectedServiceDetails.reduce((sum, s) => sum + s.duration_minutes, 0);
  }, [selectedServices, services]);

  // Calculate projected end time
  const projectedEndTime = useMemo(() => {
    if (!appointment || selectedServices.length === 0) return null;
    return new Date(appointment.endTime.getTime() + totalSelectedDuration * 60000);
  }, [appointment, totalSelectedDuration, selectedServices.length]);

  // Check for conflicts
  const conflictWarning = useMemo(() => {
    if (!projectedEndTime || !nextAppointment) return null;
    
    if (projectedEndTime > nextAppointment.startTime) {
      const overlapMinutes = Math.ceil(
        (projectedEndTime.getTime() - nextAppointment.startTime.getTime()) / 60000
      );
      return {
        conflictsWith: nextAppointment.patientName,
        conflictTime: format(nextAppointment.startTime, 'h:mm a'),
        overlapMinutes
      };
    }
    return null;
  }, [projectedEndTime, nextAppointment]);

  // Check if adding a specific service would exceed window
  const wouldExceedWindow = (service: Service): boolean => {
    if (!availableWindowMinutes) return false;
    const durationBeforeThis = services
      .filter(s => selectedServices.includes(s.id) && s.id !== service.id)
      .reduce((sum, s) => sum + s.duration_minutes, 0);
    return (durationBeforeThis + service.duration_minutes) > availableWindowMinutes;
  };

  const filteredServices = services.filter(service =>
    service.procedure_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    service.procedure_category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const toggleService = (serviceId: string) => {
    setSelectedServices(prev =>
      prev.includes(serviceId)
        ? prev.filter(id => id !== serviceId)
        : [...prev, serviceId]
    );
  };

  const handleAddServices = async () => {
    if (selectedServices.length === 0 || !appointment) return;

    setAdding(true);
    try {
      const selectedServiceDetails = services.filter(s => 
        selectedServices.includes(s.id)
      );
      
      
      {
        // Every added service stays on the SAME appointment; each one books its
        // mapped room (or asks for one) for its own duration.
        const sb: any = supabase;
        const res = await addServices(appointment.id, selectedServiceDetails.map((service) => ({
          procedureId: service.id,
          name: service.procedure_name,
          category: service.procedure_category,
          durationMinutes: service.duration_minutes,
          price: service.base_price || 0,
        })));
        if (res.cancelled) { setAdding(false); return; }
        const totalPrice = selectedServiceDetails.reduce((sum, s) => sum + (s.base_price || 0), 0);
        const hasZeroPriceServices = selectedServiceDetails.some((s) => !s.base_price);
        if (appointment.status === 'completed' && totalPrice > 0) {
          await sb.from('appointments').update({ status: 'amended', payment_status: 'pending' }).eq('id', appointment.id).eq('clinic_id', clinicId);
        }
        toast({
          title: 'Services Added',
          description: hasZeroPriceServices
            ? `${selectedServices.length} service(s) added. Set the price in Take Payment to collect balance.`
            : `${selectedServices.length} service(s) added to this visit.`,
        });
      }

      setSelectedServices([]);
      onOpenChange(false);
      onServicesAdded();
    } catch (error: any) {
      console.error('Error adding services:', error);
      toast({
        title: 'Failed to add services',
        description: error.message,
        variant: 'destructive'
      });
    } finally {
      setAdding(false);
    }
  };

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      consultation: 'bg-blue-100 text-blue-700',
      procedure: 'bg-purple-100 text-purple-700',
      laser: 'bg-red-100 text-red-700',
      facial: 'bg-green-100 text-green-700',
      hair: 'bg-amber-100 text-amber-700',
    };
    return colors[category.toLowerCase()] || 'bg-gray-100 text-gray-700';
  };

  return (
    <>
    {roomDialog}
    <Sheet open={open} onOpenChange={(v) => { if (!v && roomPickerOpen) return; onOpenChange(v); }}>
      <SheetContent
        onPointerDownOutside={(e) => { if (roomPickerOpen) e.preventDefault(); }}
        onInteractOutside={(e) => { if (roomPickerOpen) e.preventDefault(); }}
        overlayClassName="!z-[170]"
        className="!z-[171] w-full sm:max-w-md p-0 flex flex-col"
      >
        <SheetHeader className="p-4 border-b">
          <SheetTitle>Add Services</SheetTitle>
        </SheetHeader>
        {current.length > 0 && (
          <div className="border-b p-4 space-y-2">
            <p className="text-xs font-semibold text-muted-foreground">Services on this booking</p>
            {current.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
                <span className="min-w-0 truncate">{c.service_name}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-muted-foreground">₹{Number(c.price || 0).toLocaleString('en-IN')}</span>
                  <Button type="button" size="sm" variant="outline" className="h-7 gap-1 text-destructive" onClick={() => removeCurrent(c.id, c.service_name, c.kind)}>
                    <X className="h-3.5 w-3.5" /> Remove
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Available Time Window */}
        {nextAppointment && appointment && (
          <div className="px-4 py-2 bg-muted/50 border-b flex items-center gap-2 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            <span>
              Available until <strong>{format(nextAppointment.startTime, 'h:mm a')}</strong>
              {' '}({availableWindowMinutes} min window)
            </span>
          </div>
        )}

        {/* Conflict Warning Banner */}
        {conflictWarning && (
          <div className="mx-4 mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-amber-800 text-sm">
                  Scheduling Conflict
                </p>
                <p className="text-xs text-amber-700 mt-0.5">
                  Adding these services would extend {conflictWarning.overlapMinutes} min
                  into <strong>{conflictWarning.conflictsWith}</strong>'s appointment 
                  at {conflictWarning.conflictTime}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Search */}
        <div className="p-4 border-b">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search services..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Services List */}
        <ScrollArea className="flex-1 min-h-0">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : filteredServices.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              {searchQuery ? 'No services match your search' : 'No services available'}
            </div>
          ) : (
            <div className="p-2 space-y-1">
              {filteredServices.map(service => {
                const isSelected = selectedServices.includes(service.id);
                const exceedsWindow = nextAppointment && wouldExceedWindow(service);
                return (
                  <button
                    key={service.id}
                    onClick={() => toggleService(service.id)}
                    className={cn(
                      "w-full p-3 rounded-lg border text-left transition-all",
                      isSelected
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "border-border hover:bg-muted/50"
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div className={cn(
                        "mt-0.5 h-5 w-5 rounded-full border-2 flex items-center justify-center shrink-0",
                        isSelected
                          ? "bg-primary border-primary text-primary-foreground"
                          : "border-muted-foreground/30"
                      )}>
                        {isSelected && <Check className="h-3 w-3" />}
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-foreground">
                            {service.procedure_name}
                          </span>
                          <Badge 
                            variant="secondary" 
                            className={cn("text-[10px] shrink-0", getCategoryColor(service.procedure_category))}
                          >
                            {service.procedure_category}
                          </Badge>
                        </div>
                        
                        <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {service.duration_minutes} min
                          </span>
                          <span className="font-medium text-green-600">
                            ₹{service.base_price?.toLocaleString() || '0'}
                          </span>
                          {nextAppointment && (
                            <span className={cn(
                              "text-[10px] font-medium",
                              exceedsWindow ? "text-amber-600" : "text-green-600"
                            )}>
                              {exceedsWindow ? "⚠️ exceeds" : "✓ fits"}
                            </span>
                          )}
                        </div>
                        
                        {service.procedure_description && (
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                            {service.procedure_description}
                          </p>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </ScrollArea>

        {/* Footer */}
        <div className="p-4 border-t bg-muted/30">
          {/* Time Summary */}
          {selectedServices.length > 0 && appointment && (
            <div className="mb-3 p-2 bg-background rounded border text-xs">
              <div className="flex justify-between text-muted-foreground">
                <span>Current end time:</span>
                <span>{format(appointment.endTime, 'h:mm a')}</span>
              </div>
              <div className={cn(
                "flex justify-between font-medium mt-1",
                conflictWarning ? "text-amber-600" : "text-foreground"
              )}>
                <span>New end time:</span>
                <span>{projectedEndTime && format(projectedEndTime, 'h:mm a')}</span>
              </div>
              {nextAppointment && (
                <div className="flex justify-between text-muted-foreground mt-1 pt-1 border-t">
                  <span>Next booking:</span>
                  <span>{format(nextAppointment.startTime, 'h:mm a')} - {nextAppointment.patientName}</span>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-muted-foreground">
              {selectedServices.length} service(s) selected
            </span>
            {selectedServices.length > 0 && (
              <span className="text-sm font-medium">
                +{totalSelectedDuration} min
              </span>
            )}
          </div>
          
          <Button
            className={cn(
              "w-full gap-2",
              conflictWarning && "bg-amber-600 hover:bg-amber-700"
            )}
            disabled={selectedServices.length === 0 || adding}
            onClick={handleAddServices}
          >
            {adding ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : conflictWarning ? (
              <>
                <AlertTriangle className="h-4 w-4" />
                Add Anyway (Conflict)
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                Add Selected Services
              </>
            )}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
    </>
  );
};
