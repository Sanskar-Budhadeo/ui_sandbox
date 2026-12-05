import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { useToast } from '@/hooks/use-toast';

export interface ComparisonData {
  id: string;
  comparison_summary: string;
  improvement_score: number;
  key_changes: string[];
  recommendations: string[];
  next_steps: string[];
  treatment_effectiveness: string;
  detailed_metrics: any;
  visual_changes: any;
  comparison_confidence: number;
  status: string;
  created_at: string;
  patient_id: string;
  doctor_id: string;
}

export const useComparisonAnalysis = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  const { toast } = useToast();

  const generateComparison = useCallback(async (
    patientId: string,
    doctorId: string,
    baselineSessionId: string,
    followUpSessionId: string,
    analysisType: string,
    treatmentTypes: string[]
  ) => {
    try {
      setIsLoading(true);
      
      const { data, error } = await supabase.functions.invoke('generate-progress-comparison', {
        body: {
          patientId,
          doctorId,
          baselineSessionId,
          followUpSessionId,
          analysisType,
          treatmentTypes
        }
      });

      if (error) {
        let details = error.message;
        if (error instanceof FunctionsHttpError) {
          try {
            const body = await error.context.text();
            details = body || details;
          } catch {}
        }
        throw new Error(details);
      }

      if (!data.success) {
        throw new Error(data.error || 'Failed to generate comparison');
      }

      toast({
        title: "Comparison Generated",
        description: "AI comparison analysis completed successfully.",
      });

      return data.comparisonData;
    } catch (error: any) {
      console.error('Error generating comparison:', error);
      toast({
        title: "Comparison Failed",
        description: error?.message || "Failed to generate comparison analysis.",
        variant: "destructive",
      });
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  const refineTrainment = useCallback(async (
    comparisonId: string,
    doctorId: string,
    patientId: string,
    sessionId: string,
    treatmentType: string
  ) => {
    try {
      setIsRefining(true);
      
      const { data, error } = await supabase.functions.invoke('refine-treatment-plan', {
        body: {
          comparisonId,
          doctorId,
          patientId,
          sessionId,
          treatmentType
        }
      });

      if (error) {
        throw error;
      }

      if (!data.success) {
        throw new Error(data.error || 'Failed to refine treatment plan');
      }

      toast({
        title: "Treatment Plan Refined",
        description: "New treatment plan generated and pending your approval.",
      });

      return data.refinedTreatment;
    } catch (error) {
      console.error('Error refining treatment:', error);
      toast({
        title: "Refinement Failed",
        description: "Failed to refine treatment plan. Please try again.",
        variant: "destructive",
      });
      return null;
    } finally {
      setIsRefining(false);
    }
  }, [toast]);

  const getComparisonBySession = useCallback(async (
    followUpSessionId: string,
    patientId: string,
    analysisType: string
  ) => {
    try {
      const { data, error } = await supabase
        .from('ai_analysis_comparisons')
        .select('*')
        .eq('followup_session_id', followUpSessionId)
        .eq('patient_id', patientId)
        .eq('analysis_type', analysisType)
        .maybeSingle();

      if (error) {
        throw error;
      }

      return data;
    } catch (error) {
      console.error('Error fetching comparison:', error);
      return null;
    }
  }, []);

  return {
    isLoading,
    isRefining,
    generateComparison,
    refineTrainment,
    getComparisonBySession
  };
};