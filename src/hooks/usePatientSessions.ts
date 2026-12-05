import { loadClinicAnalysis } from '@/lib/patients/clinicAnalysis';
import { useClinic } from '@/hooks/useClinic';

import { useState, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/components/ui/use-toast';
import { useBranchContext } from '@/contexts/BranchContext';

interface PatientSession {
  id: string;
  doctor_id: string;
  patient_id: string;
  session_type: string; // Changed from union type to string to match database
  session_date: string;
  baseline_session_id?: string;
  session_notes?: string;
  session_status: string; // Changed from union type to string to match database
  created_at: string;
  updated_at: string;
}

interface ProgressData {
  id: string;
  improvement_percentage?: number;
  treatment_effectiveness?: string;
  progress_metrics?: any;
  notes?: string;
  tracking_date: string;
}

interface TreatmentPlan {
  id: string;
  treatment_type: string;
  plan_name: string;
  plan_status: string;
  duration_weeks?: number;
  start_date?: string;
  end_date?: string;
  plan_details?: any;
  created_at: string;
}

export const usePatientSessions = (patientId: string, doctorId: string) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const currentClinic = useRef(clinicId);
  currentClinic.current = clinicId;
  const [sessions, setSessions] = useState<PatientSession[]>([]);
  const [progressData, setProgressData] = useState<ProgressData | null>(null);
  const [treatmentPlans, setTreatmentPlans] = useState<TreatmentPlan[]>([]);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const { selectedBranchId } = useBranchContext();

  const validateSession = useCallback(async () => {
    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      
      if (error) {
        console.error('Session validation error:', error);
        return false;
      }

      if (!session) {
        console.error('No active session found');
        toast({
          title: "Authentication Error",
          description: "Please log in again to continue",
          variant: "destructive",
        });
        return false;
      }

      // Log session details for debugging
      console.log('Current session validated:', {
        userId: session.user?.id,
        email: session.user?.email,
        expiresAt: session.expires_at,
        accessToken: session.access_token ? 'Present' : 'Missing'
      });

      return true;
    } catch (error) {
      console.error('Session validation failed:', error);
      return false;
    }
  }, [toast]);

  const refreshSessionIfNeeded = useCallback(async () => {
    try {
      const { data: { session }, error } = await supabase.auth.refreshSession();
      
      if (error) {
        console.error('Session refresh error:', error);
        return false;
      }

      console.log('Session refreshed successfully');
      return true;
    } catch (error) {
      console.error('Session refresh failed:', error);
      return false;
    }
  }, []);

  const loadPatientData = useCallback(async () => {
    setSessions([]); setProgressData(null); setTreatmentPlans([]);
    if (!patientId || !doctorId || !clinicId) return;

    // Validate session before proceeding
    const isSessionValid = await validateSession();
    if (!isSessionValid) return;

    setLoading(true);
    try {
      // Load patient sessions
      const { data: sessionsData, error: sessionsError } = await supabase
        .from('patient_scan_sessions')
        .select('*')
        .eq('patient_id', patientId)
        .eq('doctor_id', doctorId).eq('clinic_id', clinicId || '00000000-0000-0000-0000-000000000000')
        .order('session_date', { ascending: false });

      if (sessionsError) {
        console.error('Sessions query error:', sessionsError);
        throw sessionsError;
      }
      if (currentClinic.current !== clinicId) return;
      setSessions(sessionsData || []);

      const clinicReportIds = (await loadClinicAnalysis(patientId, clinicId || null)).map(r => r.id);
      // Load progress tracking data
      const { data: progressTrackingData, error: progressError } = await supabase
        .from('patient_progress_tracking')
        .select('*')
        .eq('patient_id', patientId)
        .eq('doctor_id', doctorId).in('current_report_id', clinicReportIds.length ? clinicReportIds : ['00000000-0000-0000-0000-000000000000'])
        .order('tracking_date', { ascending: false })
        .limit(1);

      if (progressError && progressError.code !== 'PGRST116') {
        console.error('Progress query error:', progressError);
        throw progressError;
      }
      if (currentClinic.current !== clinicId) return;
      setProgressData(progressTrackingData?.[0] || null);

      // Load treatment plans from treatment_suggestions
      const { data: treatmentPlansData, error: plansError } = await supabase
        .from('treatment_suggestions')
        .select('*')
        .eq('patient_id', patientId)
        .eq('doctor_id', doctorId).eq('clinic_id', clinicId || '00000000-0000-0000-0000-000000000000')
        .eq('approval_status', 'approved')
        .order('created_at', { ascending: false });

      if (plansError && plansError.code !== 'PGRST116') {
        console.error('Treatment plans query error:', plansError);
        throw plansError;
      }
      if (currentClinic.current !== clinicId) return;
      setTreatmentPlans(treatmentPlansData || []);

    } catch (error) {
      console.error('Error loading patient data:', error);
      toast({
        title: "Error Loading Data",
        description: "Failed to load patient session data. Please try logging in again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [patientId, doctorId, clinicId, selectedBranchId, toast, validateSession]);

  const createBaselineSession = useCallback(async (sessionData: {
    session_notes?: string;
    appointment_id?: string | null;
  }) => {
    try {
      // Validate session before proceeding
      const isSessionValid = await validateSession();
      if (!isSessionValid) {
        // Try to refresh session
        const refreshed = await refreshSessionIfNeeded();
        if (!refreshed) {
          throw new Error('Authentication failed. Please log in again.');
        }
      }

      console.log('Creating baseline session with data:', {
        doctorId,
        patientId,
        sessionData
      });

      const branchToUse = selectedBranchId && selectedBranchId !== 'all' 
        ? selectedBranchId 
        : null;

      const { getOrCreateScanSession } = await import('@/lib/scan-session');
      const data = await getOrCreateScanSession({
        patientId,
        doctorId,
        clinicId,
        sessionType: 'baseline',
        sessionNotes: sessionData.session_notes ?? null,
        branchId: branchToUse,
        appointmentId: sessionData.appointment_id,
      });

      console.log('Baseline session created successfully:', data);

      toast({
        title: "✅ Baseline Session Created",
        description: "Baseline session has been created successfully",
      });

      await loadPatientData();
      return data;
    } catch (error) {
      console.error('Error creating baseline session:', error);
      
      let errorMessage = "Failed to create baseline session";
      if (error instanceof Error) {
        if (error.message.includes('Authentication')) {
          errorMessage = "Authentication error. Please log in again.";
        } else if (error.message.includes('row-level security')) {
          errorMessage = "Permission denied. Please ensure you're properly logged in.";
        } else {
          errorMessage = error.message;
        }
      }
      
      toast({
        title: "❌ Error",
        description: errorMessage,
        variant: "destructive",
      });
      throw error;
    }
  }, [patientId, doctorId, clinicId, selectedBranchId, loadPatientData, toast, validateSession, refreshSessionIfNeeded]);

  const createFollowUpSession = useCallback(async (sessionData: {
    baseline_session_id: string;
    session_notes?: string;
    appointment_id?: string | null;
  }) => {
    try {
      // Validate session before proceeding
      const isSessionValid = await validateSession();
      if (!isSessionValid) {
        const refreshed = await refreshSessionIfNeeded();
        if (!refreshed) {
          throw new Error('Authentication failed. Please log in again.');
        }
      }

      const branchToUse = selectedBranchId && selectedBranchId !== 'all'
        ? selectedBranchId
        : null;

      const { getOrCreateScanSession } = await import('@/lib/scan-session');
      const data = await getOrCreateScanSession({
        patientId,
        doctorId,
        clinicId,
        sessionType: 'follow_up',
        baselineSessionId: sessionData.baseline_session_id || null,
        sessionNotes: sessionData.session_notes ?? null,
        branchId: branchToUse,
        appointmentId: sessionData.appointment_id,
      });




      toast({
        title: "✅ Follow-up Session Created",
        description: "Follow-up session has been created successfully",
      });

      await loadPatientData();
      return data;
    } catch (error) {
      console.error('Error creating follow-up session:', error);
      toast({
        title: "❌ Error",
        description: "Failed to create follow-up session",
        variant: "destructive",
      });
      throw error;
    }
  }, [patientId, doctorId, clinicId, selectedBranchId, loadPatientData, toast, validateSession, refreshSessionIfNeeded]);

  const createTreatmentPlan = useCallback(async (planData: {
    treatment_type: string;
    plan_name: string;
    duration_weeks?: number;
    plan_details?: any;
    baseline_report_id?: string;
  }) => {
    try {
      // Validate session before proceeding
      const isSessionValid = await validateSession();
      if (!isSessionValid) {
        const refreshed = await refreshSessionIfNeeded();
        if (!refreshed) {
          throw new Error('Authentication failed. Please log in again.');
        }
      }

      const { data, error } = await supabase
        .from('treatment_suggestions')
        .insert({
          clinic_id: clinicId,
          doctor_id: doctorId,
          patient_id: patientId,
          treatment_type: planData.treatment_type,
          suggested_treatments: planData.plan_details || {},
          plan_details: planData.plan_details || {},
          duration_weeks: planData.duration_weeks,
          baseline_report_id: planData.baseline_report_id,
          approval_status: 'draft'
        })
        .select()
        .single();

      if (error) throw error;

      toast({
        title: "✅ Treatment Plan Created",
        description: "Treatment plan has been created successfully",
      });

      await loadPatientData();
      return data;
    } catch (error) {
      console.error('Error creating treatment plan:', error);
      toast({
        title: "❌ Error",
        description: "Failed to create treatment plan",
        variant: "destructive",
      });
      throw error;
    }
  }, [patientId, doctorId, clinicId, selectedBranchId, loadPatientData, toast, validateSession, refreshSessionIfNeeded]);

  return {
    sessions,
    progressData,
    treatmentPlans,
    loading,
    loadPatientData,
    createBaselineSession,
    createFollowUpSession,
    createTreatmentPlan,
  };
};
