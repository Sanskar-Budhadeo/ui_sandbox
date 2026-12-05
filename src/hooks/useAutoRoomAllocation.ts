import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { format, addMinutes, parse } from 'date-fns';

interface AutoRoomResult {
  roomId: string;
  roomName: string;
}

export function useAutoRoomAllocation(clinicId?: string) {
  const [loading, setLoading] = useState(false);

  const findAvailableRoom = useCallback(async (
    branchId: string,
    date: Date,
    startTime: string,
    durationMinutes: number = 30,
  ): Promise<AutoRoomResult | null> => {
    if (!clinicId || !branchId) return null;
    setLoading(true);

    try {
      // Get all rooms for this branch
      const { data: rooms, error: roomErr } = await supabase
        .from('clinic_resources')
        .select('id, resource_name')
        .eq('clinic_id', clinicId)
        .or(`branch_id.eq.${branchId},branch_id.is.null`)
        .eq('resource_type', 'room')
        .eq('is_active', true)
        .is('deleted_at', null)
        .eq('is_available', true)
        .order('resource_name');

      if (roomErr || !rooms?.length) return null;

      const dateStr = format(date, 'yyyy-MM-dd');
      const startDt = parse(startTime, 'HH:mm', date);
      const endDt = addMinutes(startDt, durationMinutes);

      // Get existing bookings for these rooms on the same date
      const { data: appointments } = await supabase
        .from('appointments')
        .select('resource_id, appointment_date, duration_minutes')
        .eq('clinic_id', clinicId)
        .in('resource_id', rooms.map(r => r.id))
        .gte('appointment_date', `${dateStr}T00:00:00`)
        .lte('appointment_date', `${dateStr}T23:59:59`)
        .not('status', 'in', '("cancelled","no_show")');

      const bookedSlots = (appointments || []).map(a => ({
        resourceId: a.resource_id,
        start: new Date(a.appointment_date),
        end: addMinutes(new Date(a.appointment_date), a.duration_minutes || 30),
      }));

      // Find first room with no overlapping bookings
      for (const room of rooms) {
        const hasConflict = bookedSlots.some(slot =>
          slot.resourceId === room.id &&
          startDt < slot.end &&
          endDt > slot.start
        );
        if (!hasConflict) {
          return { roomId: room.id, roomName: room.resource_name };
        }
      }

      return null; // All rooms occupied
    } catch (err) {
      console.error('Auto room allocation error:', err);
      return null;
    } finally {
      setLoading(false);
    }
  }, [clinicId]);

  return { findAvailableRoom, loading };
}
