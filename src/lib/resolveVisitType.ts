import { supabase } from '@/integrations/supabase/client';

/**
 * A patient is "returning" once they have any prior clinical footprint:
 * an earlier appointment (other than the one being created), a scan/analysis,
 * or a procedure booking. Booking forms must derive `visit_type` from this
 * instead of hardcoding `baseline`, otherwise existing patients keep getting
 * labelled "New Patient" on every visit.
 */
export interface PatientVisitHistory {
  isReturning: boolean;
  appointmentCount: number;
  scanCount: number;
  procedureCount: number;
}

const EMPTY: PatientVisitHistory = {
  isReturning: false,
  appointmentCount: 0,
  scanCount: 0,
  procedureCount: 0,
};

export const fetchPatientVisitHistory = async (
  patientId?: string | null,
  clinicId?: string | null,
): Promise<PatientVisitHistory> => {
  if (!patientId) return EMPTY;

  let appointmentsQuery = supabase
    .from('appointments')
    .select('id', { count: 'exact', head: true })
    .eq('patient_id', patientId);
  if (clinicId) appointmentsQuery = appointmentsQuery.eq('clinic_id', clinicId);

  const [appointmentsRes, scansRes, proceduresRes] = await Promise.all([
    appointmentsQuery,
    supabase
      .from('analysis_results')
      .select('id', { count: 'exact', head: true })
      .eq('patient_id', patientId),
    supabase
      .from('procedure_bookings')
      .select('id', { count: 'exact', head: true })
      .eq('patient_id', patientId),
  ]);

  const appointmentCount = appointmentsRes.count ?? 0;
  const scanCount = scansRes.count ?? 0;
  const procedureCount = proceduresRes.count ?? 0;

  return {
    appointmentCount,
    scanCount,
    procedureCount,
    isReturning: appointmentCount > 0 || scanCount > 0 || procedureCount > 0,
  };
};

/** Clinical (non-procedure) visit type derived from history. */
export const clinicalVisitType = (history: PatientVisitHistory): 'baseline' | 'follow_up' =>
  history.isReturning ? 'follow_up' : 'baseline';
