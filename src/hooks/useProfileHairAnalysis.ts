import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { invokeWithRetry } from '@/lib/invokeWithRetry';
import { toast } from 'sonner';

export interface ProfileHairAnalysis {
  id: string;
  user_id: string;
  image_url?: string;
  hair_type?: 'straight' | 'wavy' | 'curly' | 'coily' | 'mixed';
  hair_density?: 'low' | 'medium' | 'high';
  hair_porosity?: 'low' | 'normal' | 'high';
  scalp_condition?: 'healthy' | 'dry' | 'oily' | 'sensitive' | 'dandruff';
  hair_concerns?: string[];
  analysis_confidence?: number;
  raw_analysis_data?: any;
  created_at: string;
  updated_at: string;
  is_active: boolean;
}

export const useProfileHairAnalysis = () => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const analyzeProfileHair = async (imageBase64: string, userId: string): Promise<ProfileHairAnalysis | null> => {
    setIsAnalyzing(true);
    
    try {
      // Validate input before calling the function
      if (!imageBase64 || !userId) {
        toast.error('Invalid image or user data. Please try again.');
        return null;
      }
      
      console.log('🔍 Starting profile hair analysis...');
      
      const { data, error } = await invokeWithRetry<any>('analyze-profile-hair', {
        imageBase64,
        userId
      });

      if (error) {
        console.error('❌ Profile hair analysis error:', error);
        toast.error(error.message || 'Failed to analyze hair for profile. Please try again.');
        return null;
      }

      if (!data.success) {
        console.error('❌ Analysis failed:', data.error);
        toast.error(data.error || 'Hair analysis failed. Please try again.');
        return null;
      }

      console.log('✅ Profile hair analysis completed successfully');
      toast.success('Hair analysis completed! Your profile has been updated.');
      
      return data.analysis;

    } catch (error) {
      console.error('❌ Profile hair analysis error:', error);
      const errorMessage = error instanceof Error ? error.message : 'An error occurred during hair analysis';
      toast.error(errorMessage);
      return null;
    } finally {
      setIsAnalyzing(false);
    }
  };

  return {
    analyzeProfileHair,
    isAnalyzing
  };
};