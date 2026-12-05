import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface UnifiedSession {
  session_type: 'scan_session' | 'procedure_session' | 'plan_session';
  id: string;
  patient_id: string;
  doctor_id: string;
  session_date: string;
  session_number: number;
  sub_type: string; // e.g., 'facial', 'hair', 'skin', 'Chemical Peel Plan', etc.
  status: string;
  analysis_id: string | null;
  procedure_id: string | null;
  treatment_plan_id: string | null;
  invoice_id: string | null;
  appointment_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface UseUnifiedSessionTimelineReturn {
  sessions: UnifiedSession[];
  isLoading: boolean;
  error: string | null;
  fetchPatientTimeline: (patientId: string, doctorId?: string) => Promise<UnifiedSession[]>;
  fetchSessionsByDateRange: (patientId: string, startDate: string, endDate: string) => Promise<UnifiedSession[]>;
  getSessionByAppointment: (appointmentId: string) => Promise<UnifiedSession | null>;
  linkAppointmentToSession: (appointmentId: string, sessionId: string, sessionType: string) => Promise<boolean>;
  updateAppointmentWithAnalysis: (appointmentId: string, analysisId: string, procedureSessionId?: string) => Promise<boolean>;
}

export const useUnifiedSessionTimeline = (): UseUnifiedSessionTimelineReturn => {
  const [sessions, setSessions] = useState<UnifiedSession[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  /**
   * Fetch all sessions for a patient across all session types
   */
  const fetchPatientTimeline = useCallback(async (
    patientId: string,
    doctorId?: string
  ): Promise<UnifiedSession[]> => {
    setIsLoading(true);
    setError(null);
    
    try {
      let query = supabase
        .from('unified_patient_sessions')
        .select('*')
        .eq('patient_id', patientId)
        .order('session_date', { ascending: false });
      
      if (doctorId) {
        query = query.eq('doctor_id', doctorId);
      }
      
      const { data, error: fetchError } = await query;
      
      if (fetchError) throw fetchError;
      
      const typedData = (data || []) as UnifiedSession[];
      setSessions(typedData);
      return typedData;
    } catch (err: any) {
      console.error('Error fetching patient timeline:', err);
      setError(err.message);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Fetch sessions within a date range
   */
  const fetchSessionsByDateRange = useCallback(async (
    patientId: string,
    startDate: string,
    endDate: string
  ): Promise<UnifiedSession[]> => {
    setIsLoading(true);
    setError(null);
    
    try {
      const { data, error: fetchError } = await supabase
        .from('unified_patient_sessions')
        .select('*')
        .eq('patient_id', patientId)
        .gte('session_date', startDate)
        .lte('session_date', endDate)
        .order('session_date', { ascending: true });
      
      if (fetchError) throw fetchError;
      
      return (data || []) as UnifiedSession[];
    } catch (err: any) {
      console.error('Error fetching sessions by date range:', err);
      setError(err.message);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Get session linked to a specific appointment
   */
  const getSessionByAppointment = useCallback(async (
    appointmentId: string
  ): Promise<UnifiedSession | null> => {
    try {
      const { data, error: fetchError } = await supabase
        .from('unified_patient_sessions')
        .select('*')
        .eq('appointment_id', appointmentId)
        .maybeSingle();
      
      if (fetchError) throw fetchError;
      
      return data as UnifiedSession | null;
    } catch (err: any) {
      console.error('Error fetching session by appointment:', err);
      return null;
    }
  }, []);

  /**
   * Link an appointment to a session (plan_session or procedure_session)
   */
  const linkAppointmentToSession = useCallback(async (
    appointmentId: string,
    sessionId: string,
    sessionType: 'plan_session' | 'procedure_session' | string
  ): Promise<boolean> => {
    try {
      if (sessionType === 'plan_session') {
        // Update appointment with plan_session_id (trigger will bi-directionally link)
        const { error: updateError } = await supabase
          .from('appointments')
          .update({ plan_session_id: sessionId })
          .eq('id', appointmentId);
        
        if (updateError) throw updateError;
      } else if (sessionType === 'procedure_session') {
        // Update appointment with procedure_session_id
        const { error: updateError } = await supabase
          .from('appointments')
          .update({ procedure_session_id: sessionId })
          .eq('id', appointmentId);
        
        if (updateError) throw updateError;
      }
      
      return true;
    } catch (err: any) {
      console.error('Error linking appointment to session:', err);
      toast({
        title: 'Error',
        description: 'Failed to link appointment to session',
        variant: 'destructive'
      });
      return false;
    }
  }, [toast]);

  /**
   * Update appointment with analysis results after AI scan completes
   * This is called from kiosk after scan completion
   */
  const updateAppointmentWithAnalysis = useCallback(async (
    appointmentId: string,
    analysisId: string,
    procedureSessionId?: string,
    scanSessionId?: string | null,
  ): Promise<boolean> => {
    try {
      const updatePayload: Record<string, any> = {
        linked_analysis_id: analysisId,
        ai_scan_status: 'completed',
        ai_scan_completed_at: new Date().toISOString()
      };
      
      if (procedureSessionId) {
        updatePayload.procedure_session_id = procedureSessionId;
      }
      if (scanSessionId) {
        updatePayload.ai_scan_session_id = scanSessionId;
        updatePayload.scan_session_id = scanSessionId;
      }
      
      const { error: updateError } = await supabase
        .from('appointments')
        .update(updatePayload as any)
        .eq('id', appointmentId);
      
      if (updateError) throw updateError;
      
      console.log('✅ Appointment updated with analysis:', { appointmentId, analysisId, scanSessionId });
      return true;
    } catch (err: any) {
      console.error('Error updating appointment with analysis:', err);
      return false;
    }
  }, []);

  return {
    sessions,
    isLoading,
    error,
    fetchPatientTimeline,
    fetchSessionsByDateRange,
    getSessionByAppointment,
    linkAppointmentToSession,
    updateAppointmentWithAnalysis
  };
};
