import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface TreatmentPlan {
  id: string;
  plan_name: string;
  treatment_type: string;
  doctor_id: string;
  patient_id: string;
  session_id?: string;
  baseline_report_id?: string;
  plan_details: any;
  success_metrics: any;
  plan_status: string;
  start_date: string;
  end_date?: string;
  duration_weeks?: number;
  created_at: string;
  updated_at: string;
  // Additional fields from treatment_suggestions
  suggested_treatments: any;
  doctor_approved_treatments?: any;
  approval_status: string;
  treatment_context: string;
  comparison_data?: any;
  baseline_session_id?: string;
}

export const useTreatmentPlans = () => {
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const getActiveTreatmentPlan = useCallback(async (reportId: string, patientId: string) => {
    try {
      setIsLoading(true);
      
      const { data, error } = await supabase
        .from('treatment_suggestions')
        .select('*')
        .eq('baseline_session_id', reportId)
        .eq('patient_id', patientId)
        .eq('approval_status', 'approved')
        .maybeSingle();

      if (error) {
        throw error;
      }

      return data;
    } catch (error) {
      console.error('Error fetching active treatment plan:', error);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const getBaselineTreatmentPlan = useCallback(async (reportId: string, patientId: string) => {
    try {
      setIsLoading(true);
      
      const { data, error } = await supabase
        .from('treatment_suggestions')
        .select('*')
        .eq('baseline_session_id', reportId)
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) {
        throw error;
      }

      return data;
    } catch (error) {
      console.error('Error fetching baseline treatment plan:', error);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const createTreatmentPlanVersion = useCallback(async (
    originalPlanId: string,
    newPlanData: Partial<TreatmentPlan>,
    sessionId: string
  ) => {
    try {
      setIsLoading(true);

      // First, update the previous plan status to rejected
      const { error: deactivateError } = await supabase
        .from('treatment_suggestions')
        .update({ approval_status: 'superseded' })
        .eq('id', originalPlanId);

      if (deactivateError) throw deactivateError;

      // Ensure required fields are present
      if (!newPlanData.doctor_id || !newPlanData.patient_id) {
        throw new Error('Doctor ID and Patient ID are required');
      }

      // Create new treatment plan version using the existing structure
      const insertData: any = {
        session_id: sessionId,
        doctor_id: newPlanData.doctor_id,
        patient_id: newPlanData.patient_id,
        suggested_treatments: newPlanData.plan_details || {},
        treatment_context: newPlanData.treatment_context || newPlanData.treatment_type || 'facial',
        approval_status: 'approved',
        baseline_session_id: newPlanData.baseline_report_id,
        doctor_approved_treatments: newPlanData.plan_details
      };

      const { data: newPlan, error: createError } = await supabase
        .from('treatment_suggestions')
        .insert(insertData)
        .select()
        .single();

      if (createError) throw createError;

      toast({
        title: "Treatment Plan Updated",
        description: "New treatment plan version created successfully.",
      });

      return newPlan;
    } catch (error) {
      console.error('Error creating treatment plan version:', error);
      toast({
        title: "Update Failed",
        description: "Failed to update treatment plan. Please try again.",
        variant: "destructive",
      });
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  const checkSessionHasTreatmentPlan = useCallback(async (sessionId: string) => {
    try {
      const { data, error } = await supabase
        .from('treatment_suggestions')
        .select('id, approval_status')
        .eq('session_id', sessionId)
        .eq('approval_status', 'approved')
        .limit(1);

      if (error) throw error;

      return (data && data.length > 0) ? data[0] : null;
    } catch (error) {
      console.error('Error checking session treatment plan:', error);
      return null;
    }
  }, []);

  const getTreatmentPlanHistory = useCallback(async (patientId: string, treatmentType: string) => {
    try {
      setIsLoading(true);
      
      const { data, error } = await supabase
        .from('treatment_suggestions')
        .select('*')
        .eq('patient_id', patientId)
        .eq('treatment_context', treatmentType)
        .order('created_at', { ascending: false });

      if (error) throw error;

      return data || [];
    } catch (error) {
      console.error('Error fetching treatment plan history:', error);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  const getTreatmentBySession = useCallback(async (sessionId: string, patientId: string, treatmentTypes: string[]) => {
    try {
      setIsLoading(true);
      
      const { data, error } = await supabase
        .from('treatment_suggestions')
        .select('*')
        .eq('patient_id', patientId)
        .in('treatment_context', treatmentTypes)
        .or(`session_id.eq.${sessionId},and(created_at.lte.${new Date().toISOString()},or(end_date.is.null,end_date.gte.${new Date().toISOString()}))`)
        .order('created_at', { ascending: false });

      if (error) throw error;

      return data || [];
    } catch (error) {
      console.error('Error fetching treatment by session:', error);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  const getTreatmentsByDateRange = useCallback(async (patientId: string, treatmentTypes: string[], startDate: string, endDate?: string) => {
    try {
      setIsLoading(true);
      
      let query = supabase
        .from('treatment_suggestions')
        .select('*')
        .eq('patient_id', patientId)
        .in('treatment_context', treatmentTypes)
        .lte('start_date', endDate || new Date().toISOString());

      // Include plans that were active during the date range
      if (startDate) {
        query = query.or(`end_date.is.null,end_date.gte.${startDate}`);
      }

      const { data, error } = await query.order('created_at', { ascending: false });

      if (error) throw error;

      return data || [];
    } catch (error) {
      console.error('Error fetching treatments by date range:', error);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    isLoading,
    getActiveTreatmentPlan,
    getBaselineTreatmentPlan,
    createTreatmentPlanVersion,
    checkSessionHasTreatmentPlan,
    getTreatmentPlanHistory,
    getTreatmentBySession,
    getTreatmentsByDateRange
  };
};