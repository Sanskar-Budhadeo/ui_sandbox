
import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

export const useSessionValidation = () => {
  const [loading, setLoading] = useState(false);

  const checkBaselineSessionHasScans = useCallback(async (sessionId: string): Promise<boolean> => {
    try {
      // Check for comprehensive facial analysis
      const { data: facialAnalysis, error: facialError } = await supabase
        .from('comprehensive_facial_analysis')
        .select('id')
        .eq('session_id', sessionId)
        .limit(1);

      if (facialError) {
        console.error('Error checking facial analysis for session:', facialError);
      }
      if ((facialAnalysis || []).length > 0) {
        return true;
      }

      // Check for comprehensive hair analysis
      const { data: hairAnalysis, error: hairError } = await supabase
        .from('comprehensive_hair_analysis')
        .select('id')
        .eq('session_id', sessionId)
        .limit(1);

      if (hairError) {
        console.error('Error checking hair analysis for session:', hairError);
      }
      if ((hairAnalysis || []).length > 0) {
        return true;
      }

      // Fallback: check for unified analysis results
      const { data: analyses, error: analysisError } = await supabase
        .from('analysis_results')
        .select('id')
        .eq('session_id', sessionId)
        .limit(1);

      if (analysisError) {
        console.error('Error checking analysis results for session:', analysisError);
        return false;
      }

      return (analyses || []).length > 0;
    } catch (error) {
      console.error('Error checking baseline session scans:', error);
      return false;
    }
  }, []);
  const getCompletedBaselineSessions = useCallback(async (patientId: string, doctorId: string) => {
    try {
      setLoading(true);
      const { data: sessions, error: sessionsError } = await supabase
        .from('patient_scan_sessions')
        .select('*')
        .eq('patient_id', patientId)
        .eq('doctor_id', doctorId)
        .eq('session_type', 'baseline')
        .eq('session_status', 'completed');

      if (sessionsError) throw sessionsError;

      const sessionIds = (sessions || []).map((s: any) => s.id);
      if (sessionIds.length === 0) return [];

      // Fetch all related analyses in parallel for these sessions
      const [facialRes, hairRes, unifiedRes] = await Promise.all([
        supabase
          .from('comprehensive_facial_analysis')
          .select('session_id')
          .in('session_id', sessionIds)
          .limit(sessionIds.length),
        supabase
          .from('comprehensive_hair_analysis')
          .select('session_id')
          .in('session_id', sessionIds)
          .limit(sessionIds.length),
        supabase
          .from('analysis_results')
          .select('session_id')
          .in('session_id', sessionIds)
          .limit(sessionIds.length)
      ]);

      if (facialRes.error) {
        console.error('Error fetching facial analyses for baseline sessions:', facialRes.error);
      }
      if (hairRes.error) {
        console.error('Error fetching hair analyses for baseline sessions:', hairRes.error);
      }
      if (unifiedRes.error) {
        console.error('Error fetching unified analyses for baseline sessions:', unifiedRes.error);
      }

      const facialIds = new Set<string>((facialRes.data || []).map((r: any) => r.session_id).filter(Boolean));
      const hairIds = new Set<string>((hairRes.data || []).map((r: any) => r.session_id).filter(Boolean));
      const unifiedIds = new Set<string>((unifiedRes.data || []).map((r: any) => r.session_id).filter(Boolean));

      const validIdSet = new Set<string>();
      for (const id of sessionIds) {
        if (facialIds.has(id) || hairIds.has(id) || unifiedIds.has(id)) {
          validIdSet.add(id);
        }
      }

      const validSessions = (sessions || []).filter((s: any) => validIdSet.has(s.id));
      return validSessions;
    } catch (error) {
      console.error('Error getting completed baseline sessions:', error);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const getSessionWithBaseline = useCallback(async (sessionId: string) => {
    try {
      const { data: session, error } = await supabase
        .from('patient_scan_sessions')
        .select('*')
        .eq('id', sessionId)
        .single();

      if (error) throw error;

      let baselineSession = null;
      if (session.session_type === 'follow_up' && session.baseline_session_id) {
        const { data: baseline, error: baselineError } = await supabase
          .from('patient_scan_sessions')
          .select('*')
          .eq('id', session.baseline_session_id)
          .single();

        if (!baselineError) {
          baselineSession = baseline;
        }
      }

      return {
        session,
        baselineSession,
        isFollowUp: session.session_type === 'follow_up',
        hasBaseline: !!baselineSession
      };
    } catch (error) {
      console.error('Error getting session with baseline:', error);
      return null;
    }
  }, []);

  const getFollowUpSessions = useCallback(async (baselineSessionId: string) => {
    try {
      const { data: followUps, error } = await supabase
        .from('patient_scan_sessions')
        .select('*')
        .eq('baseline_session_id', baselineSessionId)
        .eq('session_type', 'follow_up')
        .order('session_date', { ascending: true });

      if (error) throw error;
      return followUps || [];
    } catch (error) {
      console.error('Error getting follow-up sessions:', error);
      return [];
    }
  }, []);

  const hasActiveBaselineSession = useCallback(async (patientId: string, doctorId: string): Promise<boolean> => {
    try {
      const { data, error } = await supabase
        .from('patient_scan_sessions')
        .select('id')
        .eq('patient_id', patientId)
        .eq('doctor_id', doctorId)
        .eq('session_type', 'baseline')
        .limit(1);

      if (error) throw error;
      return (data || []).length > 0;
    } catch (error) {
      console.error('Error checking baseline session:', error);
      return false;
    }
  }, []);

  const validateFollowUpCreation = useCallback(async (patientId: string, doctorId: string, baselineSessionId: string) => {
    try {
      // Check if baseline session exists and is completed
      const { data: baseline, error: baselineError } = await supabase
        .from('patient_scan_sessions')
        .select('*')
        .eq('id', baselineSessionId)
        .eq('patient_id', patientId)
        .eq('doctor_id', doctorId)
        .eq('session_type', 'baseline')
        .eq('session_status', 'completed')
        .single();

      if (baselineError || !baseline) {
        return { valid: false, error: 'Baseline session not found or not completed' };
      }

      // Check if baseline has scans
      const hasScans = await checkBaselineSessionHasScans(baselineSessionId);
      if (!hasScans) {
        return { valid: false, error: 'Baseline session must have scans before creating follow-up' };
      }

      return { valid: true, baselineSession: baseline };
    } catch (error) {
      console.error('Error validating follow-up creation:', error);
      return { valid: false, error: 'Validation failed' };
    }
  }, [checkBaselineSessionHasScans]);

  return {
    checkBaselineSessionHasScans,
    getCompletedBaselineSessions,
    getSessionWithBaseline,
    getFollowUpSessions,
    hasActiveBaselineSession,
    validateFollowUpCreation,
    loading
  };
};
