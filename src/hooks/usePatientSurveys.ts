import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';

export interface PatientSurvey {
  id: string;
  patient_id: string;
  clinic_id: string;
  template_id: string;
  appointment_id: string | null;
  procedure_session_id: string | null;
  status: 'pending' | 'started' | 'completed' | 'expired';
  responses: Record<string, any>;
  overall_rating: number | null;
  nps_score: number | null;
  sentiment_score: number | null;
  submitted_at: string | null;
  expires_at: string | null;
  created_at: string;
  template?: {
    template_name: string;
    questions: any[];
    reward_points: number;
  };
  clinic?: {
    clinic_name: string;
  };
}

export const usePatientSurveys = (patientId?: string) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [surveys, setSurveys] = useState<PatientSurvey[]>([]);
  const [pendingSurveys, setPendingSurveys] = useState<PatientSurvey[]>([]);
  const [loading, setLoading] = useState(true);

  const targetPatientId = patientId || user?.id;

  useEffect(() => {
    if (targetPatientId) {
      fetchSurveys();
    }
  }, [targetPatientId]);

  const fetchSurveys = async () => {
    if (!targetPatientId) return;
    setLoading(true);

    try {
      const { data, error } = await supabase
        .from('patient_surveys')
        .select(`
          *,
          template:survey_templates(template_name, questions, reward_points),
          clinic:clinics(clinic_name)
        `)
        .eq('patient_id', targetPatientId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const formattedSurveys = (data || []).map((s: any) => ({
        ...s,
        template: s.template,
        clinic: s.clinic,
      }));

      setSurveys(formattedSurveys);
      setPendingSurveys(formattedSurveys.filter((s: PatientSurvey) => 
        s.status === 'pending' && (!s.expires_at || new Date(s.expires_at) > new Date())
      ));
    } catch (error) {
      console.error('Error fetching surveys:', error);
    } finally {
      setLoading(false);
    }
  };

  const startSurvey = async (surveyId: string) => {
    try {
      const { error } = await supabase
        .from('patient_surveys')
        .update({ status: 'started' })
        .eq('id', surveyId)
        .eq('patient_id', targetPatientId);

      if (error) throw error;
      await fetchSurveys();
      return { success: true };
    } catch (error: any) {
      console.error('Error starting survey:', error);
      return { success: false, error: error.message };
    }
  };

  const submitSurvey = async (surveyId: string, responses: Record<string, any>, overallRating?: number, npsScore?: number) => {
    try {
      const { error } = await supabase
        .from('patient_surveys')
        .update({
          status: 'completed',
          responses,
          overall_rating: overallRating,
          nps_score: npsScore,
          submitted_at: new Date().toISOString(),
        })
        .eq('id', surveyId)
        .eq('patient_id', targetPatientId);

      if (error) throw error;

      toast({ title: 'Survey submitted', description: 'Thank you for your feedback!' });
      await fetchSurveys();
      return { success: true };
    } catch (error: any) {
      console.error('Error submitting survey:', error);
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
      return { success: false, error: error.message };
    }
  };

  return {
    surveys,
    pendingSurveys,
    loading,
    startSurvey,
    submitSurvey,
    refetch: fetchSurveys,
  };
};
