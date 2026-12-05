import { supabase } from '@/integrations/supabase/client';

/** Fire-and-forget WhatsApp confirmation to the patient; never blocks or fails the booking.
 * Skips sending WhatsApp messages and links if the appointment is in the past.
 */
export async function sendBookingConfirmation(appointmentIds: Array<string | null | undefined>) {
  const ids = appointmentIds.filter((id): id is string => !!id);
  if (!ids.length) return;

  // Filter out past appointments so no WhatsApp messages or notifications are sent for past bookings
  const { data: appts } = await supabase
    .from('appointments')
    .select('id, appointment_date')
    .in('id', ids);

  const now = Date.now();
  const futureIds = (appts && appts.length > 0)
    ? appts.filter(a => {
        if (!a.appointment_date) return false;
        const t = new Date(a.appointment_date).getTime();
        return !isNaN(t) && t > now;
      }).map(a => a.id)
    : ids; // fallback if IDs belong to procedure_bookings

  if (!futureIds.length) {
    return;
  }

  for (const appointmentId of futureIds) {
    void supabase.functions.invoke('send-questionnaire-whatsapp', { body: { appointment_id: appointmentId } })
      .then(({ error }) => { if (error) console.warn('Intake delivery failed', error.message); })
      .catch((err) => console.warn('Intake delivery failed', err));
    // Clinic opt-in: WhatsApp link so the patient can fill missing profile details themselves.
    void supabase.functions.invoke('profile-completion', { body: { action: 'send', appointment_id: appointmentId } })
      .catch((err) => console.warn('Profile completion link not sent', err));
  }
  supabase.functions
    .invoke('send-appointment-confirmation', { body: { appointment_ids: futureIds } })
    .catch((err) => console.warn('Booking confirmation not sent', err));
}
