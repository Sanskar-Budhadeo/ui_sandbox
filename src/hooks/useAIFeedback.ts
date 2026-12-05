import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export type AnalysisType = 'facial' | 'hair' | 'skin' | 'clinical_report' | 'treatment_plan';

export interface FeedbackSubmission {
  analysisType: AnalysisType;
  analysisId: string;
  rating: number;
  feedbackText: string;
  category: string;
  specificIssues?: Record<string, boolean>;
  suggestedCorrection?: string;
  aiProvider?: string;
  modelVersion?: string;
  promptVersion?: string;
}

export interface ExistingFeedback {
  rating: number;
  text: string;
  category: string;
  submittedAt: string;
}

export const useAIFeedback = () => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const getTableName = (analysisType: AnalysisType): string => {
    switch (analysisType) {
      case 'facial':
        return 'comprehensive_facial_analysis';
      case 'hair':
        return 'comprehensive_hair_analysis';
      case 'skin':
        return 'targeted_skin_analysis';
      case 'clinical_report':
        return 'clinical_reports';
      default:
        return 'comprehensive_facial_analysis';
    }
  };

  const submitFeedback = async (submission: FeedbackSubmission) => {
    setIsSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        throw new Error('User not authenticated');
      }

      // Insert into ai_model_feedback aggregation table
      const { error: feedbackError } = await supabase
        .from('ai_model_feedback')
        .insert({
          doctor_id: user.id,
          analysis_type: submission.analysisType,
          analysis_id: submission.analysisId,
          rating: submission.rating,
          feedback_text: submission.feedbackText,
          feedback_category: submission.category,
          specific_issues: submission.specificIssues || {},
          suggested_correction: submission.suggestedCorrection,
          ai_provider: submission.aiProvider || 'openai',
          model_version: submission.modelVersion || 'unspecified',
          prompt_version: submission.promptVersion || 'v1'
        });

      if (feedbackError) throw feedbackError;

      // Update the analysis table directly
      const tableName = getTableName(submission.analysisType);
      const { error: updateError } = await supabase
        .from(tableName as any)
        .update({
          ai_feedback_rating: submission.rating,
          ai_feedback_text: submission.feedbackText,
          ai_feedback_category: submission.category,
          ai_feedback_submitted_at: new Date().toISOString(),
          ai_feedback_submitted_by: user.id
        } as any)
        .eq('id', submission.analysisId);

      if (updateError) throw updateError;

      toast({
        title: "Feedback Submitted",
        description: "Thank you for helping us improve the AI analysis quality.",
      });

      return { success: true };
    } catch (error: any) {
      console.error('Error submitting feedback:', error);
      toast({
        title: "Submission Failed",
        description: error.message || "Failed to submit feedback. Please try again.",
        variant: "destructive",
      });
      return { success: false, error };
    } finally {
      setIsSubmitting(false);
    }
  };

  const fetchExistingFeedback = async (
    analysisType: AnalysisType,
    analysisId: string
  ): Promise<ExistingFeedback | null> => {
    try {
      const tableName = getTableName(analysisType);
      const { data, error } = await supabase
        .from(tableName as any)
        .select('ai_feedback_rating, ai_feedback_text, ai_feedback_category, ai_feedback_submitted_at')
        .eq('id', analysisId)
        .single();

      if (error) throw error;

      const feedbackData = data as any;
      
      if (feedbackData?.ai_feedback_rating) {
        return {
          rating: feedbackData.ai_feedback_rating as number,
          text: (feedbackData.ai_feedback_text as string) || '',
          category: (feedbackData.ai_feedback_category as string) || '',
          submittedAt: (feedbackData.ai_feedback_submitted_at as string) || ''
        };
      }

      return null;
    } catch (error) {
      console.error('Error fetching feedback:', error);
      return null;
    }
  };

  return {
    submitFeedback,
    fetchExistingFeedback,
    isSubmitting
  };
};
