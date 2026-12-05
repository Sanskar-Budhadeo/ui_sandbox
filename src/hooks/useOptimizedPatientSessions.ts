import { loadClinicAnalysis } from '@/lib/patients/clinicAnalysis';
import { useClinic } from '@/hooks/useClinic';
import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useBranchContext } from '@/contexts/BranchContext';

interface PatientSession {
  id: string;
  doctor_id: string;
  patient_id: string;
  session_type: 'baseline' | 'follow_up';
  session_date: string;
  baseline_session_id?: string;
  session_notes?: string;
  session_status: 'active' | 'completed' | 'cancelled';
  created_at: string;
  updated_at: string;
  required_analyses: string[];
  completion_percentage: number;
  analysis_completion_status: any;
  follow_up_status: string;
  follow_up_date?: string;
  parent_session_id?: string;
  is_follow_up: boolean;
  template_id?: string;
  analysis_context: string;
  session_workflow: any;
}

interface ProgressData {
  id: string;
  patient_id: string;
  doctor_id: string;
  tracking_date: string;
  progress_metrics: any;
  created_at: string;
  updated_at?: string;
}

interface TreatmentPlan {
  id: string;
  session_id: string;
  doctor_id: string;
  patient_id: string;
  suggested_treatments: any;
  doctor_approved_treatments: any;
  approval_status: 'draft' | 'approved' | 'rejected';
  created_at: string;
  updated_at: string;
  plan_name?: string;
  treatment_type: string;
  plan_details: any;
  plan_status: string;
  duration_weeks?: number;
}

export const useOptimizedPatientSessions = (patientId: string, doctorId: string) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const currentClinic = useRef(clinicId);
  currentClinic.current = clinicId;
  const [sessions, setSessions] = useState<PatientSession[]>([]);
  const [progressData, setProgressData] = useState<ProgressData | null>(null);
  const [treatmentPlans, setTreatmentPlans] = useState<TreatmentPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();
  const { selectedBranchId } = useBranchContext();

  // Cache for auth session to reduce redundant checks
  const [authSessionCache, setAuthSessionCache] = useState<any>(null);
  const [lastAuthCheck, setLastAuthCheck] = useState<number>(0);

  const validateSession = useCallback(async () => {
    const now = Date.now();
    
    // Use cached session if it's less than 30 seconds old
    if (authSessionCache && (now - lastAuthCheck) < 30000) {
      return authSessionCache;
    }

    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error) throw error;
      
      setAuthSessionCache(session);
      setLastAuthCheck(now);
      return session;
    } catch (error) {
      console.error('Session validation failed:', error);
      return null;
    }
  }, [authSessionCache, lastAuthCheck]);

  // Optimized data loading with parallel queries and error recovery
  const loadPatientData = useCallback(async () => {
    setSessions([]); setProgressData(null); setTreatmentPlans([]);
    if (!patientId || !doctorId || !clinicId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Validate session first
      const session = await validateSession();
      if (!session) {
        throw new Error('Authentication required');
      }

      const clinicReportIds = (await loadClinicAnalysis(patientId, clinicId || null)).map(r => r.id);
      // Load data in parallel with optimized queries
      const [sessionsResult, progressResult, treatmentPlansResult] = await Promise.allSettled([
        // Optimized sessions query with specific columns and ordering
        supabase
          .from('patient_scan_sessions')
          .select('id, doctor_id, patient_id, session_type, session_date, baseline_session_id, session_notes, session_status, created_at, updated_at, required_analyses, completion_percentage, analysis_completion_status, follow_up_status, follow_up_date, parent_session_id, is_follow_up, template_id, analysis_context, session_workflow')
          .eq('patient_id', patientId)
          .eq('doctor_id', doctorId).eq('clinic_id', clinicId || '00000000-0000-0000-0000-000000000000')
          .order('session_date', { ascending: false })
          .abortSignal(AbortSignal.timeout(10000)), // 10 second timeout

        // Latest progress data only
        supabase
          .from('patient_progress_tracking')
          .select('*')
          .eq('patient_id', patientId)
          .eq('doctor_id', doctorId).in('current_report_id', clinicReportIds.length ? clinicReportIds : ['00000000-0000-0000-0000-000000000000'])
          .order('tracking_date', { ascending: false })
          .limit(1)
          .abortSignal(AbortSignal.timeout(5000)),

        // Approved treatment plans only
        supabase
          .from('treatment_suggestions')
          .select('*')
          .eq('patient_id', patientId)
          .eq('doctor_id', doctorId).eq('clinic_id', clinicId || '00000000-0000-0000-0000-000000000000')
          .eq('approval_status', 'approved')
          .order('created_at', { ascending: false })
          .abortSignal(AbortSignal.timeout(5000))
      ]);

      if (currentClinic.current !== clinicId) return;
      // Process results with error recovery and type casting
      if (sessionsResult.status === 'fulfilled' && sessionsResult.value.data) {
        setSessions(sessionsResult.value.data as PatientSession[]);
      } else {
        console.warn('Sessions query failed:', sessionsResult);
        setSessions([]);
      }

      if (progressResult.status === 'fulfilled' && progressResult.value.data) {
        setProgressData(progressResult.value.data[0] as ProgressData || null);
      } else {
        console.warn('Progress query failed:', progressResult);
        setProgressData(null);
      }

      if (treatmentPlansResult.status === 'fulfilled' && treatmentPlansResult.value.data) {
        setTreatmentPlans(treatmentPlansResult.value.data as TreatmentPlan[]);
      } else {
        console.warn('Treatment plans query failed:', treatmentPlansResult);
        setTreatmentPlans([]);
      }

    } catch (error) {
      console.error('Error loading patient data:', error);
      setError(error.message || 'Failed to load patient data');
      
      // Set empty states on error
      setSessions([]);
      setProgressData(null);
      setTreatmentPlans([]);
      
      toast({
        title: "Loading Error",
        description: "Some data may not be available. Please refresh the page.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [patientId, doctorId, clinicId, selectedBranchId, validateSession, toast]);

  // Optimized session creation with immediate UI feedback
  const createBaselineSession = useCallback(async (sessionData: { session_notes?: string }) => {
    if (!patientId || !doctorId || !clinicId) {
      throw new Error('Missing required parameters');
    }

    try {
      const session = await validateSession();
      if (!session) {
        throw new Error('Authentication required');
      }

      const branchToUse = selectedBranchId && selectedBranchId !== 'all' 
        ? selectedBranchId 
        : null;

      const { resolveCurrentAppointmentId } = await import('@/lib/scan-session');
      const resolvedAppointmentId = await resolveCurrentAppointmentId(patientId, doctorId, clinicId).catch(() => null);

      const { data, error } = await supabase
        .from('patient_scan_sessions')
        .insert({
          clinic_id: clinicId,
          doctor_id: doctorId,
          patient_id: patientId,
          session_type: 'baseline',
          session_date: new Date().toISOString(),
          session_notes: sessionData.session_notes,
          session_status: 'active',
          required_analyses: ['facial'], // Default for now
          completion_percentage: 0,
          analysis_completion_status: {},
          follow_up_status: 'none',
          is_follow_up: false,
          analysis_context: 'doctor_supervised',
          session_workflow: { stage: 'initialized', completed_steps: [] },
          branch_id: branchToUse,
          appointment_id: resolvedAppointmentId,
        })
        .select()
        .single();

      if (error) throw error;

      // Optimistically update sessions list
      setSessions(prev => [data as PatientSession, ...prev]);

      toast({
        title: "Session Created",
        description: "Baseline session created successfully",
      });

      return data;
    } catch (error) {
      console.error('Error creating baseline session:', error);
      toast({
        title: "Error",
        description: "Failed to create baseline session",
        variant: "destructive",
      });
      throw error;
    }
  }, [patientId, doctorId, clinicId, selectedBranchId, validateSession, toast]);

  const createFollowUpSession = useCallback(async (sessionData: { baseline_session_id: string; session_notes?: string }) => {
    if (!patientId || !doctorId || !clinicId) {
      throw new Error('Missing required parameters');
    }

    try {
      const session = await validateSession();
      if (!session) {
        throw new Error('Authentication required');
      }

      const branchToUse = selectedBranchId && selectedBranchId !== 'all' 
        ? selectedBranchId 
        : null;

      const { resolveCurrentAppointmentId: resolveCurrentAppointmentIdFu } = await import('@/lib/scan-session');
      const resolvedAppointmentIdFu = await resolveCurrentAppointmentIdFu(patientId, doctorId, clinicId).catch(() => null);

      const { data, error } = await supabase
        .from('patient_scan_sessions')
        .insert({
          clinic_id: clinicId,
          doctor_id: doctorId,
          patient_id: patientId,
          session_type: 'follow_up',
          session_date: new Date().toISOString(),
          baseline_session_id: sessionData.baseline_session_id,
          session_notes: sessionData.session_notes,
          session_status: 'active',
          required_analyses: ['facial'], // Default for now
          completion_percentage: 0,
          analysis_completion_status: {},
          follow_up_status: 'none',
          is_follow_up: true,
          analysis_context: 'doctor_supervised',
          session_workflow: { stage: 'initialized', completed_steps: [] },
          branch_id: branchToUse,
          appointment_id: resolvedAppointmentIdFu,
        })
        .select()
        .single();

      if (error) throw error;

      // Optimistically update sessions list
      setSessions(prev => [data as PatientSession, ...prev]);

      toast({
        title: "Follow-up Created",
        description: "Follow-up session created successfully",
      });

      return data;
    } catch (error) {
      console.error('Error creating follow-up session:', error);
      toast({
        title: "Error",
        description: "Failed to create follow-up session",
        variant: "destructive",
      });
      throw error;
    }
  }, [patientId, doctorId, clinicId, selectedBranchId, validateSession, toast]);

  // Load data on mount and when dependencies change
  useEffect(() => {
    loadPatientData();
  }, [loadPatientData]);

  return {
    sessions,
    progressData,
    treatmentPlans,
    loading,
    error,
    createBaselineSession,
    createFollowUpSession,
    loadPatientData
  };
};