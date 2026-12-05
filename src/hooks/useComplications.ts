import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface Complication {
  id: string;
  session_id: string | null;
  patient_id: string;
  doctor_id: string | null;
  clinic_id: string | null;
  procedure_id: string | null;
  complication_type: string;
  severity: 'mild' | 'moderate' | 'severe';
  onset_date: string | null;
  reported_at: string;
  reported_by: string | null;
  resolution_date: string | null;
  resolution_notes: string | null;
  requires_followup: boolean;
  followup_scheduled_at: string | null;
  treatment_provided: string | null;
  photo_urls: string[];
  is_resolved: boolean;
  created_at: string;
}

export interface CreateComplication {
  session_id?: string;
  patient_id: string;
  doctor_id?: string;
  clinic_id?: string;
  procedure_id?: string;
  complication_type: string;
  severity: Complication['severity'];
  onset_date?: string;
  reported_by?: string;
  requires_followup?: boolean;
  treatment_provided?: string;
  photo_urls?: string[];
}

// Common dermatology complication types
export const COMPLICATION_TYPES = [
  { value: 'pih', label: 'Post-Inflammatory Hyperpigmentation (PIH)' },
  { value: 'hypopigmentation', label: 'Hypopigmentation' },
  { value: 'scarring_hypertrophic', label: 'Hypertrophic Scarring' },
  { value: 'scarring_keloid', label: 'Keloid Scarring' },
  { value: 'scarring_atrophic', label: 'Atrophic Scarring' },
  { value: 'infection', label: 'Infection' },
  { value: 'allergic_reaction', label: 'Allergic Reaction' },
  { value: 'burn_thermal', label: 'Thermal Burn' },
  { value: 'burn_chemical', label: 'Chemical Burn' },
  { value: 'bruising', label: 'Bruising/Hematoma' },
  { value: 'erythema', label: 'Persistent Erythema' },
  { value: 'blistering', label: 'Blistering' },
  { value: 'necrosis', label: 'Necrosis' },
  { value: 'edema', label: 'Edema/Swelling' },
  { value: 'pruritus', label: 'Pruritus (Itching)' },
  { value: 'pain', label: 'Persistent Pain' },
  { value: 'other', label: 'Other' },
] as const;

export const SEVERITY_LEVELS = [
  { value: 'mild', label: 'Mild', description: 'Minor issue, self-resolving', color: 'text-scoring-good' },
  { value: 'moderate', label: 'Moderate', description: 'Requires intervention', color: 'text-scoring-average' },
  { value: 'severe', label: 'Severe', description: 'Urgent attention needed', color: 'text-scoring-critical' },
] as const;

export const useComplications = (options?: { 
  sessionId?: string; 
  patientId?: string; 
  clinicId?: string;
  unresolvedOnly?: boolean;
}) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: complications, isLoading, error } = useQuery({
    queryKey: ['complications', options],
    queryFn: async () => {
      let query = supabase.from('complications').select('*');
      
      if (options?.sessionId) {
        query = query.eq('session_id', options.sessionId);
      }
      if (options?.patientId) {
        query = query.eq('patient_id', options.patientId);
      }
      if (options?.clinicId) {
        query = query.eq('clinic_id', options.clinicId);
      }
      if (options?.unresolvedOnly) {
        query = query.eq('is_resolved', false);
      }
      
      const { data, error } = await query.order('reported_at', { ascending: false });
      
      if (error) throw error;
      return data as Complication[];
    },
    enabled: !!(options?.sessionId || options?.patientId || options?.clinicId),
  });

  const createComplication = useMutation({
    mutationFn: async (newComplication: CreateComplication) => {
      const { data, error } = await supabase
        .from('complications')
        .insert([{
          ...newComplication,
          photo_urls: newComplication.photo_urls || [],
        }])
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['complications'] });
      toast({
        title: 'Complication Reported',
        description: 'The complication has been logged for tracking.',
      });
    },
    onError: (error) => {
      toast({
        title: 'Error',
        description: `Failed to report complication: ${error.message}`,
        variant: 'destructive',
      });
    },
  });

  const resolveComplication = useMutation({
    mutationFn: async ({ 
      id, 
      resolution_notes, 
      treatment_provided 
    }: { 
      id: string; 
      resolution_notes?: string; 
      treatment_provided?: string;
    }) => {
      const { data, error } = await supabase
        .from('complications')
        .update({
          is_resolved: true,
          resolution_date: new Date().toISOString(),
          resolution_notes,
          treatment_provided,
        })
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['complications'] });
      toast({
        title: 'Complication Resolved',
        description: 'The complication has been marked as resolved.',
      });
    },
    onError: (error) => {
      toast({
        title: 'Error',
        description: `Failed to resolve complication: ${error.message}`,
        variant: 'destructive',
      });
    },
  });

  const scheduleFollowup = useMutation({
    mutationFn: async ({ id, followup_date }: { id: string; followup_date: string }) => {
      const { data, error } = await supabase
        .from('complications')
        .update({
          requires_followup: true,
          followup_scheduled_at: followup_date,
        })
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['complications'] });
      toast({
        title: 'Follow-up Scheduled',
        description: 'The follow-up appointment has been scheduled.',
      });
    },
    onError: (error) => {
      toast({
        title: 'Error',
        description: `Failed to schedule follow-up: ${error.message}`,
        variant: 'destructive',
      });
    },
  });

  // Statistics
  const stats = {
    total: complications?.length || 0,
    unresolved: complications?.filter(c => !c.is_resolved).length || 0,
    severe: complications?.filter(c => c.severity === 'severe').length || 0,
    needingFollowup: complications?.filter(c => c.requires_followup && !c.is_resolved).length || 0,
  };

  return {
    complications,
    stats,
    isLoading,
    error,
    createComplication,
    resolveComplication,
    scheduleFollowup,
  };
};

export const getComplicationLabel = (type: string): string => {
  return COMPLICATION_TYPES.find(c => c.value === type)?.label || type;
};

export const getSeverityColor = (severity: string): string => {
  return SEVERITY_LEVELS.find(s => s.value === severity)?.color || 'text-muted-foreground';
};
