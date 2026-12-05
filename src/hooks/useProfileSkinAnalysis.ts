import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { invokeWithRetry } from '@/lib/invokeWithRetry';
import { toast } from 'sonner';

export interface ProfileSkinAnalysis {
  id: string;
  user_id: string;
  image_url?: string;
  skin_type?: 'oily' | 'dry' | 'sensitive' | 'combination' | 'normal';
  skin_tone?: 'light' | 'medium' | 'dark' | 'deep';
  sensitivity_level?: 'low' | 'medium' | 'high';
  hydration_level?: number;
  sebum_production?: 'low' | 'normal' | 'high';
  sun_sensitivity?: 'low' | 'medium' | 'high';
  skin_concerns?: string[];
  analysis_confidence?: number;
  raw_analysis_data?: any;
  created_at: string;
  updated_at: string;
  is_active: boolean;
}

export const useProfileSkinAnalysis = () => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const analyzeProfileSkin = async (imageBase64: string, userId: string): Promise<ProfileSkinAnalysis | null> => {
    setIsAnalyzing(true);
    
    try {
      // Validate input before calling the function
      if (!imageBase64 || !userId) {
        toast.error('Invalid image or user data. Please try again.');
        return null;
      }
      
      console.log('🔍 Starting profile skin analysis...');
      
      const { data, error } = await invokeWithRetry<any>('analyze-profile-skin', {
        imageBase64,
        userId
      });

      if (error) {
        console.error('❌ Profile skin analysis error:', error);
        toast.error(error.message || 'Failed to analyze skin for profile. Please try again.');
        return null;
      }

      if (!data.success) {
        console.error('❌ Analysis failed:', data.error);
        toast.error(data.error || 'Skin analysis failed. Please try again.');
        return null;
      }

      console.log('✅ Profile skin analysis completed successfully');
      toast.success('Skin analysis completed! Your profile has been updated.');
      
      return data.analysis;

    } catch (error) {
      console.error('❌ Profile skin analysis error:', error);
      const errorMessage = error instanceof Error ? error.message : 'An error occurred during skin analysis';
      toast.error(errorMessage);
      return null;
    } finally {
      setIsAnalyzing(false);
    }
  };

  return {
    analyzeProfileSkin,
    isAnalyzing
  };
};