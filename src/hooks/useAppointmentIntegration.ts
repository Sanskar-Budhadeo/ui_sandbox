import { useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface AppointmentPlanInfo {
  planName: string;
  sessionNumber: number;
  totalSessions: number;
  planStatus: string;
  planId: string;
}

export interface AppointmentProcedureInfo {
  procedureName: string;
  sessionNumber: number;
  totalSessions: number;
  bookingStatus: string;
  procedureId: string;
  bookingId: string;
}

export interface UseAppointmentIntegrationReturn {
  // Get plan session info for an appointment
  getAppointmentPlanInfo: (appointmentId: string) => Promise<AppointmentPlanInfo | null>;
  
  // Get procedure session info for an appointment  
  getAppointmentProcedureInfo: (appointmentId: string) => Promise<AppointmentProcedureInfo | null>;
  
  // Find appointment for a patient on a specific date
  findAppointmentForPatient: (patientId: string, doctorId: string, date: string) => Promise<string | null>;
  
  // Auto-update appointment when scan starts
  markAppointmentScanStarted: (appointmentId: string) => Promise<boolean>;
  
  // Auto-update appointment when scan completes
  markAppointmentScanCompleted: (appointmentId: string, analysisId: string, sessionId?: string | null) => Promise<boolean>;

  // Create a walk-in appointment (e.g. from kiosk when no booking exists)
  createWalkInAppointment: (params: {
    patientId: string;
    doctorId: string;
    branchId?: string | null;
    clinicId?: string | null;
    analysisId?: string | null;
    notes?: string;
  }) => Promise<string | null>;
  
  // Link clinical report to treatment plan
  linkReportToTreatmentPlan: (treatmentPlanId: string, reportId: string, reportType: string) => Promise<boolean>;
  
  // Link prescription to clinical report and treatment plan
  linkPrescriptionToReport: (prescriptionId: string, reportId?: string, treatmentPlanId?: string) => Promise<boolean>;
  
  // Link invoice to plan session after payment
  linkInvoiceToPlanSession: (invoiceId: string, appointmentId: string) => Promise<boolean>;
}

export const useAppointmentIntegration = (): UseAppointmentIntegrationReturn => {
  const { toast } = useToast();

  /**
   * Get treatment plan session info for an appointment
   */
  const getAppointmentPlanInfo = useCallback(async (
    appointmentId: string
  ): Promise<AppointmentPlanInfo | null> => {
    try {
      const { data: appointment, error } = await supabase
        .from('appointments')
        .select('plan_session_id')
        .eq('id', appointmentId)
        .single();
      
      if (error || !appointment?.plan_session_id) return null;
      
      const { data: planSession, error: planError } = await supabase
        .from('plan_sessions')
        .select(`
          session_number,
          plan_id,
          patient_treatment_plans!inner (
            plan_name,
            total_sessions,
            plan_status
          )
        `)
        .eq('id', appointment.plan_session_id)
        .single();
      
      if (planError || !planSession) return null;
      
      const plan = planSession.patient_treatment_plans as any;
      
      return {
        planName: plan.plan_name,
        sessionNumber: planSession.session_number,
        totalSessions: plan.total_sessions,
        planStatus: plan.plan_status,
        planId: planSession.plan_id
      };
    } catch (err) {
      console.error('Error fetching appointment plan info:', err);
      return null;
    }
  }, []);

  /**
   * Get procedure session info for an appointment
   */
  const getAppointmentProcedureInfo = useCallback(async (
    appointmentId: string
  ): Promise<AppointmentProcedureInfo | null> => {
    try {
      const { data: appointment, error } = await supabase
        .from('appointments')
        .select('procedure_session_id')
        .eq('id', appointmentId)
        .single();
      
      if (error || !appointment?.procedure_session_id) return null;
      
      const { data: procSession, error: procError } = await supabase
        .from('procedure_sessions')
        .select(`
          session_number,
          booking_id,
          procedure_bookings!inner (
            total_sessions,
            booking_status,
            procedure_id,
            clinic_procedures!inner (
              procedure_name
            )
          )
        `)
        .eq('id', appointment.procedure_session_id)
        .single();
      
      if (procError || !procSession) return null;
      
      const booking = procSession.procedure_bookings as any;
      
      return {
        procedureName: booking.clinic_procedures.procedure_name,
        sessionNumber: procSession.session_number,
        totalSessions: booking.total_sessions,
        bookingStatus: booking.booking_status,
        procedureId: booking.procedure_id,
        bookingId: procSession.booking_id
      };
    } catch (err) {
      console.error('Error fetching appointment procedure info:', err);
      return null;
    }
  }, []);

  /**
   * Find an appointment for a patient on a specific date
   * Used by kiosk to auto-link scans to appointments
   */
  const findAppointmentForPatient = useCallback(async (
    patientId: string,
    doctorId: string,
    date: string
  ): Promise<string | null> => {
    try {
      const startOfDay = `${date}T00:00:00`;
      const endOfDay = `${date}T23:59:59`;
      
      const { data, error } = await supabase
        .from('appointments')
        .select('id')
        .eq('patient_id', patientId)
        .eq('doctor_id', doctorId)
        .gte('appointment_date', startOfDay)
        .lte('appointment_date', endOfDay)
        .in('status', ['scheduled', 'booked', 'checked_in', 'pending_ai_scan'])
        .order('appointment_date', { ascending: true })
        .limit(1)
        .maybeSingle();
      
      if (error) throw error;
      
      return data?.id || null;
    } catch (err) {
      console.error('Error finding appointment for patient:', err);
      return null;
    }
  }, []);

  /**
   * Mark appointment as AI scan started
   */
  const markAppointmentScanStarted = useCallback(async (
    appointmentId: string
  ): Promise<boolean> => {
    try {
      const now = new Date().toISOString();
      const { data: appt } = await supabase
        .from('appointments')
        .select('checked_in_at')
        .eq('id', appointmentId)
        .maybeSingle();

      const updateData: Record<string, any> = {
        ai_scan_status: 'in_progress',
        ai_scan_started_at: now,
        status: 'pending_ai_scan'
      };
      if (!appt?.checked_in_at) {
        updateData.checked_in_at = now;
      }

      const { error } = await supabase
        .from('appointments')
        .update(updateData as never)
        .eq('id', appointmentId);
      
      if (error) throw error;
      
      console.log('✅ Appointment marked as scan started:', appointmentId);
      return true;
    } catch (err) {
      console.error('Error marking appointment scan started:', err);
      return false;
    }
  }, []);

  /**
   * Mark appointment as AI scan completed with analysis link
   */
  const markAppointmentScanCompleted = useCallback(async (
    appointmentId: string,
    analysisId: string,
    sessionId?: string | null,
  ): Promise<boolean> => {
    try {
      const now = new Date().toISOString();
      const { data: appt } = await supabase
        .from('appointments')
        .select('checked_in_at')
        .eq('id', appointmentId)
        .maybeSingle();

      const updatePayload: Record<string, any> = {
        ai_scan_status: 'completed',
        ai_scan_completed_at: now,
        linked_analysis_id: analysisId,
        status: 'scan_done',
      };
      if (!appt?.checked_in_at) {
        updatePayload.checked_in_at = now;
      }
      if (sessionId) {
        updatePayload.ai_scan_session_id = sessionId;
        updatePayload.scan_session_id = sessionId;
      }
      const { error } = await supabase
        .from('appointments')
        .update(updatePayload as any)
        .eq('id', appointmentId);
      
      if (error) throw error;
      
      console.log('✅ Appointment marked as scan completed:', { appointmentId, analysisId, sessionId });
      return true;
    } catch (err) {
      console.error('Error marking appointment scan completed:', err);
      return false;
    }
  }, []);

  /**
   * Create a walk-in appointment (used by kiosk when no scheduled appointment exists)
   * Resolves clinic_id from doctor profile when not provided.
   */
  const createWalkInAppointment = useCallback(async ({
    patientId,
    doctorId,
    branchId,
    clinicId,
    analysisId,
    notes,
  }: {
    patientId: string;
    doctorId: string;
    branchId?: string | null;
    clinicId?: string | null;
    analysisId?: string | null;
    notes?: string;
  }): Promise<string | null> => {
    try {
      let resolvedClinicId = clinicId || null;
      if (!resolvedClinicId) {
        const { data: dp } = await supabase
          .from('doctor_profiles')
          .select('clinic_id')
          .eq('user_id', doctorId)
          .maybeSingle();
        resolvedClinicId = dp?.clinic_id || null;
      }
      if (!resolvedClinicId && branchId) {
        const { data: br } = await supabase
          .from('clinic_branches')
          .select('clinic_id')
          .eq('id', branchId)
          .maybeSingle();
        resolvedClinicId = (br as any)?.clinic_id || null;
      }
      if (!resolvedClinicId) {
        console.error('createWalkInAppointment: clinic_id could not be resolved');
        return null;
      }

      const now = new Date().toISOString();
      const insertPayload: any = {
        clinic_id: resolvedClinicId,
        patient_id: patientId,
        doctor_id: doctorId,
        branch_id: branchId || null,
        appointment_date: now,
        duration_minutes: 15,
        appointment_type: 'walk_in',
        status: analysisId ? 'scan_done' : 'checked_in',
        checked_in_at: now,
        notes: notes || 'Walk-in kiosk scan',
      };
      if (analysisId) {
        insertPayload.linked_analysis_id = analysisId;
        insertPayload.ai_scan_status = 'completed';
        insertPayload.ai_scan_completed_at = now;
      }

      const { data, error } = await supabase
        .from('appointments')
        .insert(insertPayload)
        .select('id')
        .single();

      if (error) throw error;
      console.log('✅ Walk-in appointment created:', data.id);
      return data.id;
    } catch (err) {
      console.error('Error creating walk-in appointment:', err);
      return null;
    }
  }, []);
  const linkReportToTreatmentPlan = useCallback(async (
    treatmentPlanId: string,
    reportId: string,
    reportType: 'clinical_report' | 'procedure_report' | 'comparison_report'
  ): Promise<boolean> => {
    try {
      const { error } = await supabase
        .from('patient_treatment_plans')
        .update({
          source_report_id: reportId,
          source_report_type: reportType
        })
        .eq('id', treatmentPlanId);
      
      if (error) throw error;
      
      toast({
        title: 'Success',
        description: 'Report linked to treatment plan'
      });
      
      return true;
    } catch (err) {
      console.error('Error linking report to treatment plan:', err);
      toast({
        title: 'Error',
        description: 'Failed to link report to treatment plan',
        variant: 'destructive'
      });
      return false;
    }
  }, [toast]);

  /**
   * Link a prescription to clinical report and/or treatment plan
   */
  const linkPrescriptionToReport = useCallback(async (
    prescriptionId: string,
    reportId?: string,
    treatmentPlanId?: string
  ): Promise<boolean> => {
    try {
      const updatePayload: Record<string, string | undefined> = {};
      
      if (reportId) {
        updatePayload.clinical_report_id = reportId;
      }
      if (treatmentPlanId) {
        updatePayload.treatment_plan_id = treatmentPlanId;
      }
      
      if (Object.keys(updatePayload).length === 0) return true;
      
      const { error } = await supabase
        .from('prescriptions')
        .update(updatePayload as any)
        .eq('id', prescriptionId);
      
      if (error) throw error;
      
      return true;
    } catch (err) {
      console.error('Error linking prescription:', err);
      return false;
    }
  }, []);

  /**
   * Link invoice to plan session after payment
   */
  const linkInvoiceToPlanSession = useCallback(async (
    invoiceId: string,
    appointmentId: string
  ): Promise<boolean> => {
    try {
      // Find plan session linked to appointment
      const { data: appointment, error: fetchError } = await supabase
        .from('appointments')
        .select('plan_session_id')
        .eq('id', appointmentId)
        .single();
      
      if (fetchError) throw fetchError;
      
      if (appointment?.plan_session_id) {
        const { error: updateError } = await supabase
          .from('plan_sessions')
          .update({ invoice_id: invoiceId })
          .eq('id', appointment.plan_session_id);
        
        if (updateError) throw updateError;
        
        console.log('✅ Invoice linked to plan session:', { invoiceId, planSessionId: appointment.plan_session_id });
        return true;
      }
      
      return false;
    } catch (err) {
      console.error('Error linking invoice to plan session:', err);
      return false;
    }
  }, []);

  return {
    getAppointmentPlanInfo,
    getAppointmentProcedureInfo,
    findAppointmentForPatient,
    createWalkInAppointment,
    markAppointmentScanStarted,
    markAppointmentScanCompleted,
    linkReportToTreatmentPlan,
    linkPrescriptionToReport,
    linkInvoiceToPlanSession
  };
};
