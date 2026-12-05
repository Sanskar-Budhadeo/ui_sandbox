import { supabase } from '@/integrations/supabase/client';
import { fetchAllRows, fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';

export async function loadLoyaltyMembers(clinicId: string, programIds: string[]) {
  if (!clinicId || !programIds.length) return [];
  const { data, error } = await fetchAllRowsIn(ids => supabase.from('patient_loyalty')
    .select('*').eq('clinic_id', clinicId).in('program_id', ids), programIds);
  if (error) throw error;
  const members = data || [];
  const profiles = await fetchAllRowsIn(ids => supabase.from('profiles')
    .select('id, full_name, phone').in('id', ids), members.map(r => r.patient_id));
  if (profiles.error) throw profiles.error;
  const names = new Map((profiles.data || []).map(p => [p.id, p]));
  return members.map(r => ({ ...r, patient: names.get(r.patient_id) }))
    .sort((a, b) => b.available_points - a.available_points);
}

export async function loadStaffTransferHistory(clinicId: string, staffId: string) {
  if (!clinicId || !staffId) return [];
  const { data, error } = await supabase.from('staff_transfer_log').select('*')
    .eq('clinic_id', clinicId).eq('staff_id', staffId)
    .order('created_at', { ascending: false }).limit(10);
  if (error) throw error;
  const rows = data || [];
  const branches = await fetchAllRowsIn(ids => supabase.from('clinic_branches')
    .select('id, branch_name').eq('clinic_id', clinicId).in('id', ids),
  rows.flatMap(r => [r.from_branch_id, r.to_branch_id]));
  if (branches.error) throw branches.error;
  const names = new Map((branches.data || []).map(b => [b.id, b]));
  return rows.map(r => ({ ...r, from_branch: names.get(r.from_branch_id), to_branch: names.get(r.to_branch_id) }));
}

export async function loadPatientProcedureSessions(patientId: string) {
  if (!patientId) return [];
  const { data, error } = await supabase.from('procedure_sessions')
    .select('id, scheduled_date, session_number, status, booking:procedure_bookings!inner(patient_id)')
    .eq('booking.patient_id', patientId).order('scheduled_date', { ascending: false }).limit(10);
  if (error) throw error;
  return data || [];
}

export async function loadProcedureReminders(scope: {
  clinicId: string; doctorId?: string; branchId?: string; status: string; channel: string;
}) {
  if (!scope.clinicId) return [];
  let query = supabase.from('procedure_reminders').select(`*,
    patient:profiles!procedure_reminders_patient_id_fkey(id, full_name, phone),
    booking:procedure_bookings!inner(clinic_id, doctor_id, branch_id,
      doctor:profiles!procedure_bookings_doctor_id_fkey(id, full_name),
      procedure:clinic_procedures(procedure_name))`)
    .eq('booking.clinic_id', scope.clinicId).order('scheduled_time', { ascending: false });
  if (scope.doctorId) query = query.eq('booking.doctor_id', scope.doctorId);
  if (scope.branchId && scope.branchId !== 'all') query = query.eq('booking.branch_id', scope.branchId);
  if (scope.status !== 'all') query = query.eq('delivery_status', scope.status);
  if (scope.channel !== 'all') query = query.eq('delivery_method', scope.channel);
  const { data, error } = await fetchAllRows(query);
  if (error) throw error;
  return (data || []).map(r => ({ ...r, doctor: r.booking?.doctor,
    procedure_name: r.booking?.procedure?.procedure_name }));
}

export async function loadProcedureReportSession(clinicId: string, patientId: string, scanId: string) {
  if (!clinicId || !patientId || !scanId) return null;
  const { data, error } = await supabase.from('procedure_sessions').select(`id, session_number, booking_id,
    procedure_bookings!inner(clinic_id, patient_id, clinic_procedures(procedure_name))`)
    .eq('scan_id', scanId).eq('procedure_bookings.clinic_id', clinicId)
    .eq('procedure_bookings.patient_id', patientId).maybeSingle();
  if (error) throw error;
  return data;
}