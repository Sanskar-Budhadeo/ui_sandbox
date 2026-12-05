import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface OutcomeScore {
  id: string;
  session_id: string | null;
  patient_id: string;
  doctor_id: string | null;
  clinic_id: string | null;
  score_type: 'gais_doctor' | 'gais_patient' | 'satisfaction' | 'pain' | 'recovery';
  score_value: number;
  scored_by: string | null;
  baseline_photo_url: string | null;
  followup_photo_url: string | null;
  notes: string | null;
  scored_at: string;
  created_at: string;
}

export interface CreateOutcomeScore {
  session_id?: string;
  patient_id: string;
  doctor_id?: string;
  clinic_id?: string;
  score_type: OutcomeScore['score_type'];
  score_value: number;
  scored_by?: string;
  baseline_photo_url?: string;
  followup_photo_url?: string;
  notes?: string;
}

// GAIS Scale Labels
export const GAIS_LABELS: Record<number, { label: string; description: string }> = {
  3: { label: 'Very Much Improved', description: 'Optimal cosmetic result' },
  2: { label: 'Much Improved', description: 'Marked improvement' },
  1: { label: 'Improved', description: 'Noticeable improvement' },
  0: { label: 'No Change', description: 'No difference from baseline' },
  [-1]: { label: 'Worse', description: 'Slight worsening' },
  [-2]: { label: 'Much Worse', description: 'Marked worsening' },
  [-3]: { label: 'Very Much Worse', description: 'Significant deterioration' },
};

export const useOutcomeScores = (sessionId?: string, patientId?: string) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: scores, isLoading, error } = useQuery({
    queryKey: ['outcome-scores', sessionId, patientId],
    queryFn: async () => {
      let query = supabase.from('outcome_scores').select('*');
      
      if (sessionId) {
        query = query.eq('session_id', sessionId);
      }
      if (patientId) {
        query = query.eq('patient_id', patientId);
      }
      
      const { data, error } = await query.order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as OutcomeScore[];
    },
    enabled: !!(sessionId || patientId),
  });

  const createScore = useMutation({
    mutationFn: async (newScore: CreateOutcomeScore) => {
      const { data, error } = await supabase
        .from('outcome_scores')
        .insert([{
          ...newScore,
          scored_at: new Date().toISOString(),
        }])
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['outcome-scores'] });
      toast({
        title: 'Score Recorded',
        description: 'Outcome score has been saved successfully.',
      });
    },
    onError: (error) => {
      toast({
        title: 'Error',
        description: `Failed to save score: ${error.message}`,
        variant: 'destructive',
      });
    },
  });

  const updateScore = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<OutcomeScore> & { id: string }) => {
      const { data, error } = await supabase
        .from('outcome_scores')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['outcome-scores'] });
      toast({
        title: 'Score Updated',
        description: 'Outcome score has been updated.',
      });
    },
    onError: (error) => {
      toast({
        title: 'Error',
        description: `Failed to update score: ${error.message}`,
        variant: 'destructive',
      });
    },
  });

  // Get GAIS scores specifically
  const gaisScores = scores?.filter(s => 
    s.score_type === 'gais_doctor' || s.score_type === 'gais_patient'
  );

  const doctorGAIS = gaisScores?.find(s => s.score_type === 'gais_doctor');
  const patientGAIS = gaisScores?.find(s => s.score_type === 'gais_patient');

  return {
    scores,
    gaisScores,
    doctorGAIS,
    patientGAIS,
    isLoading,
    error,
    createScore,
    updateScore,
  };
};

export const getGAISLabel = (score: number): string => {
  return GAIS_LABELS[score]?.label || 'Unknown';
};

export const getGAISDescription = (score: number): string => {
  return GAIS_LABELS[score]?.description || '';
};

export const getGAISColor = (score: number): string => {
  if (score >= 2) return 'text-scoring-excellent';
  if (score >= 1) return 'text-scoring-good';
  if (score === 0) return 'text-muted-foreground';
  if (score >= -1) return 'text-scoring-average';
  return 'text-scoring-critical';
};

export const getGAISBgColor = (score: number): string => {
  if (score >= 2) return 'bg-scoring-excellent/10';
  if (score >= 1) return 'bg-scoring-good/10';
  if (score === 0) return 'bg-muted';
  if (score >= -1) return 'bg-scoring-average/10';
  return 'bg-scoring-critical/10';
};
