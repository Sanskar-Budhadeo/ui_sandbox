export interface ServiceStat {
  procedure_name: string;
  procedure_category: string;
  total_bookings: number;
  completed: number;
  cancelled: number;
  total_revenue: number;
  avg_revenue: number;
}

/** Revenue comes from saved invoice lines, never from today's catalogue price. */
export function serviceStats(bookings: any[], lines: any[]): ServiceStat[] {
  const groups = new Map<string, ServiceStat>();
  for (const booking of bookings) {
    const key = booking.procedure_id;
    const group = groups.get(key) || {
      procedure_name: booking.clinic_procedures?.procedure_name || 'Unknown',
      procedure_category: booking.clinic_procedures?.procedure_category || 'General',
      total_bookings: 0, completed: 0, cancelled: 0, total_revenue: 0, avg_revenue: 0,
    };
    group.total_bookings++;
    if (booking.booking_status === 'completed') group.completed++;
    if (booking.booking_status === 'cancelled') group.cancelled++;
    groups.set(key, group);
  }
  for (const line of lines) {
    const group = groups.get(line.ref_id || line.item_id);
    if (group) group.total_revenue += Number(line.total_amount || 0);
  }
  return [...groups.values()].map(group => ({
    ...group, avg_revenue: group.total_bookings ? group.total_revenue / group.total_bookings : 0,
  })).sort((a, b) => b.total_revenue - a.total_revenue);
}