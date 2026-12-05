import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface Prescription {
  id: string;
  treatment_plan_id: string;
  doctor_id: string;
  patient_id: string;
  session_id?: string;
  prescription_html: string;
  prescription_metadata: any;
  prescription_number: string;
  validity_date: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export const usePrescriptions = () => {
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const getPrescriptionsByPatient = useCallback(async (patientId: string) => {
    try {
      setIsLoading(true);
      
      const { data, error } = await supabase
        .from('prescriptions')
        .select('*')
        .eq('patient_id', patientId)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) throw error;

      return data || [];
    } catch (error) {
      console.error('Error fetching prescriptions:', error);
      toast({
        title: "Error",
        description: "Failed to fetch prescriptions.",
        variant: "destructive",
      });
      return [];
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  const getPrescriptionsByTreatmentPlan = useCallback(async (treatmentPlanId: string) => {
    try {
      setIsLoading(true);
      
      const { data, error } = await supabase
        .from('prescriptions')
        .select('*')
        .eq('treatment_plan_id', treatmentPlanId)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) throw error;

      return data || [];
    } catch (error) {
      console.error('Error fetching prescriptions by treatment plan:', error);
      toast({
        title: "Error",
        description: "Failed to fetch prescriptions for treatment plan.",
        variant: "destructive",
      });
      return [];
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  const getPrescriptionById = useCallback(async (prescriptionId: string) => {
    try {
      setIsLoading(true);
      
      const { data, error } = await supabase
        .from('prescriptions')
        .select('*')
        .eq('id', prescriptionId)
        .single();

      if (error) throw error;

      return data;
    } catch (error) {
      console.error('Error fetching prescription:', error);
      toast({
        title: "Error",
        description: "Failed to fetch prescription details.",
        variant: "destructive",
      });
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  const updatePrescription = useCallback(async (prescriptionId: string, updates: Partial<Prescription>) => {
    try {
      setIsLoading(true);
      
      const { data, error } = await supabase
        .from('prescriptions')
        .update({
          ...updates,
          updated_at: new Date().toISOString()
        })
        .eq('id', prescriptionId)
        .select()
        .single();

      if (error) throw error;

      toast({
        title: "Success",
        description: "Prescription updated successfully.",
      });

      return data;
    } catch (error) {
      console.error('Error updating prescription:', error);
      toast({
        title: "Error",
        description: "Failed to update prescription.",
        variant: "destructive",
      });
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  const deactivatePrescription = useCallback(async (prescriptionId: string) => {
    try {
      setIsLoading(true);
      
      const { error } = await supabase
        .from('prescriptions')
        .update({ 
          is_active: false,
          updated_at: new Date().toISOString()
        })
        .eq('id', prescriptionId);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Prescription has been deactivated.",
      });

      return true;
    } catch (error) {
      console.error('Error deactivating prescription:', error);
      toast({
        title: "Error",
        description: "Failed to deactivate prescription.",
        variant: "destructive",
      });
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  return {
    isLoading,
    getPrescriptionsByPatient,
    getPrescriptionsByTreatmentPlan,
    getPrescriptionById,
    updatePrescription,
    deactivatePrescription
  };
};