import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface AssessmentTypeRecord {
  id: string;
  type_key: string;
  label: string;
  icon: string;
  category: 'face' | 'scalp' | 'both';
  kind: 'assessment' | 'simulation';
  description: string | null;
  parameters_schema: Record<string, any>;
  sort_order: number;
  is_active: boolean;
}

export function useAssessmentTypes() {
  const { data, isLoading } = useQuery({
    queryKey: ['digital-twin-assessment-types'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('digital_twin_assessment_types' as any)
        .select('*')
        .eq('is_active', true)
        .order('sort_order');

      if (error) throw error;
      return (data || []) as unknown as AssessmentTypeRecord[];
    },
    staleTime: 1000 * 60 * 30, // 30 min cache
  });

  const assessmentTypes = (data || []).filter(t => t.kind === 'assessment');
  
  // Ensure procedure_prediction is always available
  if (data && !assessmentTypes.some(t => t.type_key === 'procedure_prediction')) {
    assessmentTypes.push({
      id: 'procedure-prediction-fallback',
      type_key: 'procedure_prediction',
      label: 'Procedure Prediction',
      icon: '✨',
      category: 'face',
      kind: 'assessment',
      description: 'Predicts botox, fillers and other aesthetic procedures',
      parameters_schema: {},
      sort_order: 7,
      is_active: true
    });
  }

  const simulationTypes = (data || []).filter(t => t.kind === 'simulation');

  return { assessmentTypes, simulationTypes, isLoading };
}
