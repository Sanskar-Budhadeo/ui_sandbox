import { supabase } from '@/integrations/supabase/client';

export const hiddenCalendarStatuses = new Set(['cancelled', 'rescheduled', 'dropped', 'voided']);
export function calendarStatusVisible(status: string, selected: string[]): boolean {
  return selected.length ? selected.includes(status) : !hiddenCalendarStatuses.has(status);
}
export async function moveCalendarAppointment(clinicId: string, appointmentId: string, expectedStart: string, startTime: string, doctorId?: string, resourceId?: string, allowOverlap = false, allowElapsedToday = false) {
  if (!clinicId) throw new Error('Clinic context required');
  const { error } = await supabase.rpc('move_clinic_appointments', {
    p_clinic_id: clinicId,
    p_moves: [{ appointment_id: appointmentId, expected_start: expectedStart, start_time: startTime, doctor_id: doctorId, resource_id: resourceId, allow_overlap: allowOverlap, allow_elapsed_today: allowElapsedToday }],
  });
  if (error) throw error;
}