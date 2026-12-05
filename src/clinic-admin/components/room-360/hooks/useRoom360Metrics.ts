import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { subDays, startOfDay } from 'date-fns';

export type Room360Range = '7d' | '30d' | '90d';

const rangeStart = (r: Room360Range) => subDays(startOfDay(new Date()), r === '7d' ? 7 : r === '30d' ? 30 : 90);

export function useRoom360Metrics(roomId: string, range: Room360Range = '30d', operationalHoursPerDay = 10, clinicId?: string | null) {
  return useQuery({
    queryKey: ['room-360-metrics', roomId, range, clinicId ?? null],
    enabled: !!roomId,
    queryFn: async () => {
      const start = rangeStart(range);
      const end = new Date();

      const { data: roomRow } = await supabase
        .from('clinic_resources')
        .select('*')
        .eq('id', roomId)
        .maybeSingle();
      let room: any = roomRow;
      if (room?.branch_id) {
        const { data: br } = await (supabase as any).from('branches').select('branch_name').eq('id', room.branch_id).maybeSingle();
        room = { ...room, branches: br };
      }

      // Aggregated server-side (IST hours/days) so long ranges never download every booking.
      const { data, error } = await (supabase.rpc as any)('get_room_360_kpis', {
        p_room_id: roomId, p_start: start.toISOString(), p_end: end.toISOString(),
        p_hours_per_day: operationalHoursPerDay, p_clinic_id: clinicId || (room as any)?.clinic_id || null,
      });
      if (error) throw error;
      const d = (data || {}) as any;
      return {
        room,
        totalBookings: Number(d.totalBookings || 0),
        utilizationPct: Number(d.utilizationPct || 0),
        avgSession: Number(d.avgSession || 0),
        bookedMinutes: Number(d.bookedMinutes || 0),
        operationalMinutes: Number(d.operationalMinutes || 0),
        byDoctor: (d.byDoctor || []) as { name: string; count: number; minutes: number }[],
        byType: (d.byType || []) as { name: string; value: number }[],
        heat: (d.heat || {}) as Record<string, number>,
        daily: (d.daily || []) as { date: string; minutes: number }[],
      };
    },
  });
}
