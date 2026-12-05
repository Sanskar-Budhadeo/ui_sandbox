import { supabase } from "@/integrations/supabase/client";

export const PROCEDURE_SESSION_SELECT = `*, booking:procedure_bookings!inner(id, patient_id, procedure_id, doctor_id, total_sessions, appointment_id,
  patient:profiles!procedure_bookings_patient_id_fkey(id, full_name, email, phone),
  procedure:clinic_procedures!inner(id, procedure_name, procedure_category, doctor_id, clinic_id, procedure_type:procedure_types(analysis_category)))`;

/** Load a procedure session in the shape the check-in dialog expects. */
export async function loadProcedureSession(sessionId: string) {
  const { data } = await supabase.from("procedure_sessions").select(PROCEDURE_SESSION_SELECT).eq("id", sessionId).maybeSingle();
  return data as any;
}

/** Find or create the procedure session behind a calendar appointment. Returns null if the booking has no procedure. */
export async function ensureSessionForAppointment(appointmentId: string) {
  const { data, error } = await (supabase as any).rpc("ensure_procedure_session_for_appointment", { p_appointment_id: appointmentId });
  if (error) throw error;
  return data ? loadProcedureSession(data as string) : null;
}
