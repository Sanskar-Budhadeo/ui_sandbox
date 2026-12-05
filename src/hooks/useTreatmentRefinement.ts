import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface RefineTreatmentRequest {
  originalPlanId: string;
  patientId: string;
  doctorId: string;
  refinementNotes: string;
  focusAreas: string[];
  sessionId?: string;
  analysisType: 'facial' | 'hair' | 'skin';
}

interface RefineTreatmentResponse {
  success: boolean;
  refinedPlanId: string;
  originalPlanId: string;
  refinedPlan: any;
  refinementMetadata: {
    refinementNotes: string;
    focusAreas: string[];
    refinedAt: string;
  };
}

export const useTreatmentRefinement = () => {
  const [isRefining, setIsRefining] = useState(false);
  const { toast } = useToast();

  const refineTreatmentPlan = async (request: RefineTreatmentRequest): Promise<RefineTreatmentResponse | null> => {
    setIsRefining(true);
    
    try {
      console.log('Refining treatment plan with request:', request);
      
      const { data, error } = await supabase.functions.invoke('refine-treatment-plan', {
        body: request
      });

      if (error) {
        console.error('Error from refine-treatment-plan function:', error);
        throw new Error(error.message || 'Failed to refine treatment plan');
      }

      if (!data?.success) {
        throw new Error(data?.error || 'Treatment plan refinement failed');
      }

      console.log('Treatment plan refined successfully:', data);
      
      toast({
        title: "✅ Treatment Plan Refined",
        description: "The treatment plan has been successfully refined based on your feedback.",
      });

      return data as RefineTreatmentResponse;
    } catch (error) {
      console.error('Error refining treatment plan:', error);
      
      toast({
        title: "❌ Refinement Failed",
        description: error instanceof Error ? error.message : 'Failed to refine treatment plan',
        variant: "destructive",
      });
      
      return null;
    } finally {
      setIsRefining(false);
    }
  };

  return {
    refineTreatmentPlan,
    isRefining
  };
};