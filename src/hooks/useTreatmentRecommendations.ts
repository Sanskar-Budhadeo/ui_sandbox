
import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface GenerateTreatmentRequest {
  reportId: string;
  reportType: 'facial' | 'hair' | 'skin' | 'targeted_skin' | 'comprehensive_skin' | 'scar_management';
  patientId: string;
  doctorId: string;
  sessionId?: string;
  analysisData?: any;
  enhancedMode?: boolean;
  scarAssessment?: any;
  planType?: string;
  doctorContext?: any;
}

interface TreatmentPlanPhase {
  phase: string;
  duration: string;
  treatments: string[];
  expectedOutcomes: string[];
  monitoringPoints: string[];
}

interface ComprehensiveTreatmentPlan {
  condition: string;
  severity: string;
  phases: TreatmentPlanPhase[];
  followUpSchedule: {
    initialRecheck: string;
    monitoringFrequency: string;
    expectedImprovementTimeline: string;
  };
  redFlags: string[];
  patientEducation: string[];
  lifestyleModifications: string[];
}

export const useTreatmentRecommendations = () => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [existingTreatmentPlan, setExistingTreatmentPlan] = useState<any>(null);
  const [generatedSuggestion, setGeneratedSuggestion] = useState<any>(null);
  const { toast } = useToast();

  const generateTreatmentRecommendations = async (request: GenerateTreatmentRequest) => {
    setIsGenerating(true);
    
    try {
      console.log('Calling unified treatment recommendations function with:', request);
      
      // All treatment types now use the same edge function with different contexts
      const { data, error } = await supabase.functions.invoke('generate-treatment-recommendations', {
        body: JSON.stringify({
          ...request,
          // Add context flags for specialized treatment types
          enhancedMode: request.reportType === 'targeted_skin' || request.enhancedMode,
          planType: request.planType || (request.reportType === 'targeted_skin' ? 'comprehensive_skin' : request.reportType)
        })
      });

      console.log('Unified treatment function response:', { data, error });

      if (error) {
        console.error('Supabase function error:', error);
        throw new Error(error.message || 'Failed to generate treatment recommendations');
      }

      if (!data) {
        throw new Error('No response data received from function');
      }

      if (!data.success) {
        console.error('Function returned error:', data);
        throw new Error(data.error || 'Failed to generate treatment recommendations');
      }

      const isComprehensive = request.reportType === 'targeted_skin' || request.enhancedMode || request.planType === 'scar_management';
      
      toast({
        title: `✅ ${isComprehensive ? 'Comprehensive ' : ''}Treatment Plan Generated`,
        description: `AI has analyzed the ${request.reportType === 'scar_management' ? 'scar assessment' : 'condition'} and created a ${isComprehensive ? 'multi-phase ' : ''}treatment plan for doctor review`,
      });

      // Construct suggestion object from returned data (not saved to DB yet)
      const suggestionObject = {
        id: null, // Not saved yet - will be saved when doctor approves
        patient_id: request.patientId,
        doctor_id: request.doctorId,
        session_id: request.sessionId,
        treatment_context: request.reportType,
        suggested_treatments: data.treatmentPlan,
        approval_status: 'draft' as const, // Mark as draft until saved
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        // Include the full treatment plan data
        ...data.treatmentPlan
      };

      setGeneratedSuggestion(suggestionObject);

      return {
        success: true,
        suggestionId: null, // No DB record yet
        recommendations: data.recommendations,
        treatmentPlan: data.treatmentPlan,
        isComprehensive,
        suggestion: suggestionObject
      };

    } catch (error) {
      console.error('Error in useTreatmentRecommendations:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to generate recommendations';
      
      toast({
        title: "❌ Generation Failed",
        description: errorMessage,
        variant: "destructive",
      });

      return {
        success: false,
        error: errorMessage
      };
    } finally {
      setIsGenerating(false);
    }
  };

  const generateScarTreatmentPlan = async (scarAssessment: any, patientId: string, doctorId: string) => {
    // Use the unified function with scar management context
    return await generateTreatmentRecommendations({
      reportId: 'scar-assessment',
      reportType: 'scar_management',
      patientId,
      doctorId,
      scarAssessment,
      planType: 'scar_management'
    });
  };

  const checkExistingTreatmentPlan = async (patientId: string, sessionId?: string) => {
    try {
      console.log('🔍 CHECKING TREATMENT PLAN - patient:', patientId, 'session:', sessionId);
      
      let targetSessionId = sessionId;
      
      // If we have a sessionId, check if this is a follow-up session
      if (sessionId) {
        console.log('📋 Looking up session details for:', sessionId);
        const { data: sessionData, error: sessionError } = await supabase
          .from('patient_scan_sessions')
          .select('session_type, baseline_session_id')
          .eq('id', sessionId)
          .limit(1)
          .maybeSingle();
          
        if (sessionError) {
          console.error('❌ Error fetching session data:', sessionError);
        } else if (sessionData?.session_type === 'follow_up' && sessionData.baseline_session_id) {
          console.log('✅ This is a follow-up session! Baseline session:', sessionData.baseline_session_id);
          targetSessionId = sessionData.baseline_session_id;
        } else {
          console.log('📄 Session data:', sessionData);
        }
      }
      
      console.log('🎯 Target session ID for treatment plan lookup:', targetSessionId);
      
      // First try to find treatment plan for the target session (current or baseline)
      let query = supabase
        .from('treatment_suggestions')
        .select('*')
        .eq('patient_id', patientId)
        .eq('approval_status', 'approved');

      if (targetSessionId) {
        query = query.eq('session_id', targetSessionId);
      }

      console.log('🔎 Searching for treatment plans with session_id:', targetSessionId);
      let { data, error } = await query
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      console.log('📋 Treatment plan search result:', { data, error });

      // If no session-specific plan found, look for any approved plan for this patient
      if (!data && targetSessionId) {
        console.log('🔄 No session-specific treatment plan found, checking for any approved plan for patient');
        const { data: fallbackData, error: fallbackError } = await supabase
          .from('treatment_suggestions')
          .select('*')
          .eq('patient_id', patientId)
          .eq('approval_status', 'approved')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        
        console.log('📋 Fallback treatment plan search result:', { fallbackData, fallbackError });
        data = fallbackData;
        error = fallbackError;
      }

      if (error) {
        console.error('❌ Error checking existing treatment plan:', error);
        setExistingTreatmentPlan(null);
        return null;
      }

      console.log('🎉 FINAL RESULT - Existing treatment plan state updated:', data);
      setExistingTreatmentPlan(data);
      return data;
    } catch (error) {
      console.error('Error checking treatment plan:', error);
      setExistingTreatmentPlan(null);
      return null;
    }
  };

  const clearGeneratedSuggestion = () => {
    setGeneratedSuggestion(null);
  };

  return {
    generateTreatmentRecommendations,
    generateScarTreatmentPlan,
    isGenerating,
    existingTreatmentPlan,
    checkExistingTreatmentPlan,
    generatedSuggestion,
    clearGeneratedSuggestion
  };
};
