import React, { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { DoorOpen } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Room } from './appointmentSchema';
import { eligibleProcedureRooms, suggestedProcedureRoom } from '@/lib/booking/procedureRoomChoice';
import { soleChoice } from '@/lib/booking/quickBookChoice';

interface RoomSelectorProps {
  value: string;
  onChange: (value: string) => void;
  branchId?: string;
  clinicId?: string;
  required?: boolean;
  hideLabel?: boolean;
  label?: string;
  error?: string;
  procedureId?: string;
  onSuggested?: (roomId: string) => void;
  allowSuggestion?: boolean;
  appointmentDate?: Date;
  startTime?: string;
  duration?: number;
  autoSelectOnly?: boolean;
  triggerClassName?: string;
}

export const RoomSelector: React.FC<RoomSelectorProps> = ({
  value,
  onChange,
  branchId,
  clinicId,
  required = false,
  hideLabel = false,
  label = 'Room',
  error,
  procedureId,
  onSuggested,
  allowSuggestion = false,
  appointmentDate,
  startTime,
  duration = 30,
  autoSelectOnly = false,
  triggerClassName,
}) => {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [suggestedId, setSuggestedId] = useState<string>();
  const suggestRef = React.useRef(onSuggested);
  suggestRef.current = onSuggested;

  useEffect(() => {
    let cancelled = false;
    const fetchRooms = async () => {
      // Rooms always need a clinic — never list rooms across clinics.
      if (!clinicId) { setRooms([] as any); setLoading(false); return; }
      setRooms([]); setSuggestedId(undefined);
      setLoading(true);
      try {
        let query = supabase
          .from('clinic_resources')
          .select('id, resource_name, resource_type, clinic_id, branch_id, is_available')
          .eq('resource_type', 'room')
          .eq('is_active', true)
          .is('deleted_at', null)
          .eq('is_available', true);
        
        if (clinicId) query = query.eq('clinic_id', clinicId);
        if (branchId && branchId !== 'all') {
          if (clinicId) {
            query = query.or(`branch_id.eq.${branchId},and(clinic_id.eq.${clinicId},branch_id.is.null)`);
          } else {
            query = query.or(`branch_id.eq.${branchId},branch_id.is.null`);
          }
        } else if (clinicId) {
          query = query.eq('clinic_id', clinicId);
        }
        
        const { data, error: roomError } = await query.order('resource_name');
        if (roomError) throw roomError;
        const eligible = eligibleProcedureRooms(data || [], clinicId, branchId);
        let mappedIds: string[] = [];
        let busyIds: string[] = [];
        if (procedureId && !['consultation', 'follow_up'].includes(procedureId)) {
          const { data: mappings, error: mappingError } = await supabase.from('procedure_resources')
            .select('resource_id, clinic_resources!inner(resource_type), clinic_procedures!inner(clinic_id)').eq('procedure_id', procedureId).eq('clinic_procedures.clinic_id', clinicId).eq('clinic_resources.resource_type', 'room');
          if (mappingError) throw mappingError;
          mappedIds = (mappings || []).map(mapping => mapping.resource_id);
        }
        const candidateIds = mappedIds.length ? eligible.filter(room => mappedIds.includes(room.id)).map(room => room.id) : eligible.map(room => room.id);
        if (appointmentDate && startTime && candidateIds.length) {
          const start = new Date(appointmentDate);
          const [hours, minutes] = startTime.split(':').map(Number);
          start.setHours(hours, minutes, 0, 0);
          const end = new Date(start.getTime() + duration * 60000);
          const dayStart = new Date(start); dayStart.setHours(0, 0, 0, 0);
          const { data: bookings, error: bookingError } = await supabase.from('appointments')
            .select('resource_id, appointment_date, duration_minutes')
            .eq('clinic_id', clinicId).in('resource_id', candidateIds).gte('appointment_date', dayStart.toISOString())
            .is('deleted_at', null)
            .lt('appointment_date', end.toISOString()).not('status', 'in', '(cancelled,no_show,rescheduled)');
          if (bookingError) throw bookingError;
          busyIds = (bookings || []).filter(booking => new Date(booking.appointment_date).getTime()
            + (booking.duration_minutes || 30) * 60000 > start.getTime()).flatMap(booking => booking.resource_id ? [booking.resource_id] : []);
        }
        const suggestion = autoSelectOnly
          ? soleChoice(eligible.filter(room => candidateIds.includes(room.id) && !busyIds.includes(room.id)))
          : suggestedProcedureRoom(eligible, mappedIds, busyIds);
        if (cancelled) return;
        setRooms([...eligible].sort((a, b) => Number(mappedIds.includes(b.id)) - Number(mappedIds.includes(a.id))));
        setSuggestedId(suggestion?.id);
        if (allowSuggestion && suggestion && (!autoSelectOnly || (appointmentDate && startTime))) suggestRef.current?.(suggestion.id);
        else if (allowSuggestion && autoSelectOnly) suggestRef.current?.('');
      } catch (error) {
        if (!cancelled && allowSuggestion && autoSelectOnly) suggestRef.current?.('');
        console.error('Error fetching rooms:', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchRooms();
    return () => { cancelled = true; };
  }, [branchId, clinicId, procedureId, allowSuggestion, autoSelectOnly, appointmentDate?.getTime(), startTime, duration]);

  return (
    <div className={cn("space-y-1.5", hideLabel && "space-y-0")}>
      {!hideLabel && <Label className="text-xs font-medium text-muted-foreground">{label.replace(/\s*(?:\(Optional\)|\*)\s*$/i, '')} {required ? '*' : '(Optional)'}</Label>}
      <Select value={value} onValueChange={onChange} disabled={loading}>
        <SelectTrigger className={cn("h-10", triggerClassName)}>
          <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
            <DoorOpen className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
            <SelectValue placeholder={loading ? 'Loading...' : 'Select room'} className="truncate" />
          </div>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">Assign room at execution (Fast Track)</SelectItem>
          {rooms.length === 0 && !loading ? (
            <div className="px-2 py-1.5 text-xs text-muted-foreground">
              No rooms configured
            </div>
          ) : (
            rooms.map((room) => (
              <SelectItem key={room.id} value={room.id}>
                  {room.resource_name}{room.id === suggestedId ? ' · Suggested' : ''}
              </SelectItem>
            ))
          )}
        </SelectContent>
      </Select>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
};
