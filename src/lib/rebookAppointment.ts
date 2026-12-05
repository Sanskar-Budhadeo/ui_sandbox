import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';

/** Copy only booking context, never completion, payment or package-session state. */
export async function rebookAppointment(sourceId: string, appointmentDate: string, allowOverlap = false) {
  const { data: source, error: sourceError } = await supabase.from('appointments')
    .select('*').eq('id', sourceId).single();
  if (sourceError) throw sourceError;
  if (!source?.clinic_id) throw new Error('Original appointment not found');

  const { data: services, error: servicesError } = await supabase.from('appointment_services')
    .select('procedure_id, service_name, service_category, price, duration_minutes')
    .eq('appointment_id', sourceId);
  if (servicesError) throw servicesError;

  const origin = `Rebooked from appointment on ${format(new Date(source.appointment_date), 'MMM d, yyyy')} (${sourceId})`;
  const { data: booked, error: bookingError } = await supabase.from('appointments').insert({
    clinic_id: source.clinic_id,
    branch_id: source.branch_id,
    resource_id: allowOverlap ? null : source.resource_id,
    patient_id: source.patient_id,
    doctor_id: source.doctor_id,
    therapist_id: source.therapist_id,
    procedure_id: source.procedure_id,
    appointment_type: source.appointment_type,
    appointment_category: source.appointment_category,
    consultation_mode: source.consultation_mode,
    scan_intent: source.scan_intent,
    visit_type: source.visit_type,
    appointment_date: appointmentDate,
    duration_minutes: source.duration_minutes,
    status: 'booked',
    has_special_notes: true,
    notes: [origin, source.notes].filter(Boolean).join('\n'),
  }).select('id').single();
  if (bookingError) throw bookingError;
  if (!booked) throw new Error('Rebooking was not saved');

  // Confirmed overlap: attach the original room through the audited move rule, which permits the shared room.
  if (allowOverlap && source.resource_id) {
    const { error: roomError } = await supabase.rpc('move_clinic_appointments', {
      p_clinic_id: source.clinic_id,
      p_moves: [{ appointment_id: booked.id, expected_start: appointmentDate, start_time: appointmentDate, doctor_id: source.doctor_id, resource_id: source.resource_id, allow_overlap: true, allow_elapsed_today: true }],
    });
    if (roomError) console.error('Room could not be kept on overlapping rebook:', roomError);
  }

  if (services?.length) {
    const { error: copyError } = await supabase.from('appointment_services').insert(
      services.map(service => ({ ...service, appointment_id: booked.id })),
    );
    if (copyError) {
      // Do not leave a bookable, billable appointment missing its agreed services.
      const { error: cancelError } = await supabase.from('appointments')
        .update({ status: 'cancelled', notes: `${origin}\nService copy failed; rebooking cancelled.` })
        .eq('id', booked.id);
      if (cancelError) throw new Error('Services could not be copied; the incomplete booking needs cancellation.');
      throw copyError;
    }
  }

  const rebookedNote = `Rebooked for ${format(new Date(appointmentDate), 'MMM d, yyyy')} (${booked.id})`;
  const { error: sourceCancelError } = await supabase.from('appointments')
    .update({ status: 'cancelled', has_special_notes: true, notes: [rebookedNote, source.notes].filter(Boolean).join('\n') })
    .eq('id', sourceId);
  if (sourceCancelError) console.error('Original appointment could not be cancelled:', sourceCancelError);

  const { error: logError } = await supabase.from('appointment_logs').insert([
    { appointment_id: sourceId, action: 'rebooked', action_details: `Rebooked to ${appointmentDate} (${booked.id})` },
    { appointment_id: booked.id, action: 'rebooked', action_details: origin },
  ]);
  if (logError) console.error('Rebooking history log failed:', logError);
  return booked.id;
}