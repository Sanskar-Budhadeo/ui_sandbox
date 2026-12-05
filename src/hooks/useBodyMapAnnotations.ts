import { useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface BodyMapAnnotation {
  id: string;
  patient_id: string;
  doctor_id: string;
  session_id: string | null;
  body_region: string;
  x_coordinate: number;
  y_coordinate: number;
  annotation_type: string;
  label: string;
  description: string | null;
  severity: string | null;
  color: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateAnnotationInput {
  patient_id: string;
  doctor_id: string;
  session_id?: string;
  body_region: string;
  x_coordinate: number;
  y_coordinate: number;
  annotation_type: string;
  label: string;
  description?: string;
  severity?: string;
  color?: string;
}

export const ANNOTATION_TYPES = [
  { value: 'lesion', label: 'Lesion', color: '#ef4444' },
  { value: 'scar', label: 'Scar', color: '#f59e0b' },
  { value: 'mole', label: 'Mole', color: '#8b5cf6' },
  { value: 'pigmentation', label: 'Pigmentation', color: '#6b7280' },
  { value: 'injection_site', label: 'Injection Site', color: '#3b82f6' },
  { value: 'treatment_area', label: 'Treatment Area', color: '#10b981' },
  { value: 'concern', label: 'Area of Concern', color: '#dc2626' },
  { value: 'note', label: 'General Note', color: '#64748b' },
];

export const SEVERITY_LEVELS = [
  { value: 'mild', label: 'Mild', color: '#84cc16' },
  { value: 'moderate', label: 'Moderate', color: '#f59e0b' },
  { value: 'severe', label: 'Severe', color: '#ef4444' },
];

// Body regions are now driven from the taxonomy source of truth so the
// lesion tracker, body-map annotator, and dermatoscope wizard all speak
// the same vocabulary. Legacy anatomical splits (left/right arm etc.)
// are appended for backwards compatibility with existing annotations.
import { SCAN_TAXONOMY } from '@/dermatoscope/lib/scanTaxonomy';

const LEGACY_REGIONS = [
  { value: 'face_front', label: 'Face (Front)' },
  { value: 'face_left', label: 'Face (Left)' },
  { value: 'face_right', label: 'Face (Right)' },
  { value: 'scalp', label: 'Scalp' },
  { value: 'chest', label: 'Chest' },
  { value: 'back', label: 'Back' },
  { value: 'abdomen', label: 'Abdomen' },
  { value: 'arm_left', label: 'Left Arm' },
  { value: 'arm_right', label: 'Right Arm' },
  { value: 'hand_left', label: 'Left Hand' },
  { value: 'hand_right', label: 'Right Hand' },
  { value: 'leg_left', label: 'Left Leg' },
  { value: 'leg_right', label: 'Right Leg' },
  { value: 'foot_left', label: 'Left Foot' },
  { value: 'foot_right', label: 'Right Foot' },
];

export const BODY_REGIONS = [
  ...SCAN_TAXONOMY.map((r) => ({ value: r.region, label: r.label })),
  ...LEGACY_REGIONS,
];

export const useBodyMapAnnotations = (patientId?: string) => {
  const queryClient = useQueryClient();

  const { data: annotations = [], isLoading, refetch } = useQuery({
    queryKey: ['body-map-annotations', patientId],
    queryFn: async () => {
      if (!patientId) return [];
      
      const { data, error } = await supabase
        .from('body_map_annotations')
        .select('*')
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as BodyMapAnnotation[];
    },
    enabled: !!patientId,
  });

  const createAnnotation = useMutation({
    mutationFn: async (input: CreateAnnotationInput | CreateAnnotationInput[]) => {
      const { data, error } = await supabase
        .from('body_map_annotations')
        .insert(input)
        .select()
        ;

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['body-map-annotations', patientId] });
      toast.success('Annotation saved');
    },
    onError: (error) => {
      console.error('Error creating annotation:', error);
      toast.error('Failed to save annotation');
    },
  });

  const createAnnotationsBatch = useMutation({
    mutationFn: async (inputs: CreateAnnotationInput[]) => {
      const { data, error } = await supabase
        .from('body_map_annotations')
        .insert(inputs)
        .select();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['body-map-annotations', patientId] });
      toast.success(data && data.length > 1 ? `${data.length} annotations saved` : 'Annotation saved');
    },
    onError: (error) => {
      console.error('Error creating annotations batch:', error);
      toast.error('Failed to save annotations');
    },
  });

  const updateAnnotation = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<BodyMapAnnotation> & { id: string }) => {
      const { data, error } = await supabase
        .from('body_map_annotations')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['body-map-annotations', patientId] });
      toast.success('Annotation updated');
    },
    onError: (error) => {
      console.error('Error updating annotation:', error);
      toast.error('Failed to update annotation');
    },
  });

  const deleteAnnotation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('body_map_annotations')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['body-map-annotations', patientId] });
      toast.success('Annotation deleted');
    },
    onError: (error) => {
      console.error('Error deleting annotation:', error);
      toast.error('Failed to delete annotation');
    },
  });

  const getSessionAnnotations = useCallback((sessionId: string) => {
    return annotations.filter(a => a.session_id === sessionId);
  }, [annotations]);

  const getRegionAnnotations = useCallback((region: string) => {
    return annotations.filter(a => a.body_region === region);
  }, [annotations]);

  return {
    annotations,
    isLoading,
    refetch,
    createAnnotation,
    createAnnotationsBatch,
    updateAnnotation,
    deleteAnnotation,
    getSessionAnnotations,
    getRegionAnnotations,
  };
};
