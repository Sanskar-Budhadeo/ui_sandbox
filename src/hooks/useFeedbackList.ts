import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface FeedbackItem {
  id: string;
  analysis_type: string;
  analysis_id: string;
  rating: number | null;
  feedback_text: string;
  feedback_category: string | null;
  specific_issues: any;
  suggested_correction: string | null;
  created_at: string;
  patient_name: string | null;
}

export const useFeedbackList = (doctorId: string | undefined) => {
  const [feedbackList, setFeedbackList] = useState<FeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ total: 0, avgRating: 0 });
  const { toast } = useToast();

  const loadFeedback = async () => {
    if (!doctorId) {
      setLoading(false);
      return;
    }
    
    try {
      setLoading(true);

      // Fetch all feedback for the doctor
      const { data: feedbackData, error: feedbackError } = await supabase
        .from('ai_model_feedback')
        .select('*')
        .eq('doctor_id', doctorId)
        .order('created_at', { ascending: false });

      if (feedbackError) throw feedbackError;

      if (!feedbackData || feedbackData.length === 0) {
        setFeedbackList([]);
        setStats({ total: 0, avgRating: 0 });
        setLoading(false);
        return;
      }

      // Group feedback by analysis type
      const facialIds = feedbackData
        .filter(f => f.analysis_type === 'facial')
        .map(f => f.analysis_id);
      const hairIds = feedbackData
        .filter(f => f.analysis_type === 'hair')
        .map(f => f.analysis_id);
      const skinIds = feedbackData
        .filter(f => f.analysis_type === 'skin')
        .map(f => f.analysis_id);

      // Fetch patient names for each analysis type
      const [facialData, hairData, skinData] = await Promise.all([
        facialIds.length > 0
          ? supabase
              .from('comprehensive_facial_analysis')
              .select('id, patient_id, profiles!comprehensive_facial_analysis_patient_id_fkey(full_name)')
              .in('id', facialIds)
          : Promise.resolve({ data: [], error: null }),
        hairIds.length > 0
          ? supabase
              .from('comprehensive_hair_analysis')
              .select('id, patient_id, profiles(full_name)')
              .in('id', hairIds)
          : Promise.resolve({ data: [], error: null }),
        skinIds.length > 0
          ? supabase
              .from('targeted_skin_analysis')
              .select('id, patient_id, profiles(full_name)')
              .in('id', skinIds)
          : Promise.resolve({ data: [], error: null }),
      ]);

      // Create maps for quick lookup
      const patientNameMap = new Map<string, string>();
      
      facialData.data?.forEach((item: any) => {
        patientNameMap.set(item.id, item.profiles?.full_name || 'Unknown Patient');
      });
      
      hairData.data?.forEach((item: any) => {
        patientNameMap.set(item.id, item.profiles?.full_name || 'Unknown Patient');
      });
      
      skinData.data?.forEach((item: any) => {
        patientNameMap.set(item.id, item.profiles?.full_name || 'Unknown Patient');
      });

      // Combine feedback with patient names
      const enrichedFeedback: FeedbackItem[] = feedbackData.map(feedback => ({
        ...feedback,
        patient_name: patientNameMap.get(feedback.analysis_id) || 'Unknown Patient',
      }));

      setFeedbackList(enrichedFeedback);

      // Calculate stats
      const total = enrichedFeedback.length;
      const ratingsSum = enrichedFeedback.reduce((sum, f) => sum + (f.rating || 0), 0);
      const avgRating = total > 0 ? ratingsSum / total : 0;
      
      setStats({ total, avgRating: Math.round(avgRating * 10) / 10 });

    } catch (error) {
      console.error('Error loading feedback:', error);
      toast({
        title: 'Error',
        description: 'Failed to load feedback data',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFeedback();
  }, [doctorId]);

  return { feedbackList, loading, stats, reload: loadFeedback };
};
