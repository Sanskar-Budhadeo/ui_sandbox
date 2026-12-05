import { supabase } from '@/integrations/supabase/client';

/** Notification failure must never undo a successful appointment move. */
export async function sendRescheduleNotification(appointmentId: string, expectedStart: string) {
  const { data, error } = await supabase.functions.invoke('schedule-patient-notification', {
    body: { action: 'reschedule', appointment_id: appointmentId, expected_start: expectedStart, notify_patient: true },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data as { sent?: boolean; reason?: string };
}