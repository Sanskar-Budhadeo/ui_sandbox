import { useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { v4 as uuidv4 } from 'uuid';

export interface DigitalTwinModel {
  id: string;
  patient_id: string;
  doctor_id: string;
  clinic_id: string | null;
  model_type: 'face' | 'scalp';
  landmark_data: Record<string, any>;
  mesh_data: Record<string, any>;
  texture_url: string | null;
  source_image_urls: string[];
  model_version: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DigitalTwinPin {
  id: string;
  model_id: string;
  patient_id: string;
  doctor_id: string;
  session_id: string | null;
  zone_id: string;
  x: number;
  y: number;
  z: number;
  pin_type: string;
  label: string;
  description: string | null;
  severity: string | null;
  linked_analysis_id: string | null;
  linked_image_url: string | null;
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface AestheticsAssessment {
  id: string;
  patient_id: string;
  doctor_id: string;
  session_id: string | null;
  model_id: string | null;
  assessment_type: string;
  assessment_data: Record<string, any>;
  overall_score: number | null;
  comparison_baseline_id: string | null;
  created_at: string;
  updated_at: string;
}

export const FACIAL_ZONES = [
  { id: 'glabella', label: 'Glabella', color: '#8b5cf6' },
  { id: 'forehead', label: 'Forehead', color: '#6366f1' },
  { id: 'nasal_bridge', label: 'Nasal Bridge', color: '#3b82f6' },
  { id: 'nasal_tip', label: 'Nasal Tip', color: '#0ea5e9' },
  { id: 'malar_left', label: 'Malar (Left)', color: '#10b981' },
  { id: 'malar_right', label: 'Malar (Right)', color: '#10b981' },
  { id: 'nasolabial_left', label: 'Nasolabial (Left)', color: '#f59e0b' },
  { id: 'nasolabial_right', label: 'Nasolabial (Right)', color: '#f59e0b' },
  { id: 'perioral', label: 'Perioral', color: '#ef4444' },
  { id: 'mentum', label: 'Mentum (Chin)', color: '#dc2626' },
  { id: 'periorbital_left', label: 'Periorbital (Left)', color: '#84cc16' },
  { id: 'periorbital_right', label: 'Periorbital (Right)', color: '#84cc16' },
  { id: 'temple_left', label: 'Temple (Left)', color: '#a855f7' },
  { id: 'temple_right', label: 'Temple (Right)', color: '#a855f7' },
];

export const SCALP_ZONES = [
  { id: 'frontal', label: 'Frontal', color: '#3b82f6' },
  { id: 'vertex', label: 'Vertex', color: '#8b5cf6' },
  { id: 'parietal_left', label: 'Parietal (Left)', color: '#10b981' },
  { id: 'parietal_right', label: 'Parietal (Right)', color: '#10b981' },
  { id: 'occipital', label: 'Occipital', color: '#f59e0b' },
  { id: 'temporal', label: 'Temporal', color: '#ef4444' },
];

export const PIN_TYPES = [
  { value: 'lesion', label: 'Lesion', color: '#ef4444' },
  { value: 'injection_site', label: 'Injection Site', color: '#3b82f6' },
  { value: 'scan_result', label: 'Scan Result', color: '#10b981' },
  { value: 'dermascope_image', label: 'Dermascope Image', color: '#8b5cf6' },
  { value: 'treatment_area', label: 'Treatment Area', color: '#f59e0b' },
  { value: 'mole', label: 'Mole', color: '#6b7280' },
  { value: 'scar', label: 'Scar', color: '#d97706' },
  { value: 'pigmentation', label: 'Pigmentation', color: '#64748b' },
  { value: 'concern', label: 'Area of Concern', color: '#dc2626' },
  { value: 'note', label: 'General Note', color: '#94a3b8' },
];

const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result.split(',')[1]);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

const uploadToStorage = async (file: File, bucket: string, path: string): Promise<string> => {
  const { data, error } = await supabase.storage
    .from(bucket)
    .upload(path, file, { contentType: file.type, upsert: true });
  if (error) throw error;
  const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(data.path);
  return urlData.publicUrl;
};

export const useDigitalTwin = (patientId?: string) => {
  const queryClient = useQueryClient();

  // Fetch models
  const { data: models = [], isLoading: modelsLoading } = useQuery({
    queryKey: ['digital-twin-models', patientId],
    queryFn: async () => {
      if (!patientId) return [];
      const { data, error } = await supabase
        .from('digital_twin_models')
        .select('*')
        .eq('patient_id', patientId)
        .eq('is_active', true)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as unknown as DigitalTwinModel[];
    },
    enabled: !!patientId,
  });

  // Fetch pins for a model
  const usePins = (modelId?: string) => {
    return useQuery({
      queryKey: ['digital-twin-pins', modelId],
      queryFn: async () => {
        if (!modelId) return [];
        const { data, error } = await supabase
          .from('digital_twin_pins')
          .select('*')
          .eq('model_id', modelId)
          .order('created_at', { ascending: false });
        if (error) throw error;
        return data as unknown as DigitalTwinPin[];
      },
      enabled: !!modelId,
    });
  };

  // Fetch assessments
  const { data: assessments = [], isLoading: assessmentsLoading } = useQuery({
    queryKey: ['aesthetics-assessments', patientId],
    queryFn: async () => {
      if (!patientId) return [];
      const { data, error } = await supabase
        .from('aesthetics_assessments')
        .select('*')
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as unknown as AestheticsAssessment[];
    },
    enabled: !!patientId,
  });

  // Create model
  const createModel = useMutation({
    mutationFn: async (input: Omit<DigitalTwinModel, 'id' | 'created_at' | 'updated_at' | 'is_active' | 'model_version'>) => {
      const { data, error } = await supabase
        .from('digital_twin_models')
        .insert(input)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['digital-twin-models', patientId] });
      toast.success('Digital Twin model created');
    },
    onError: () => toast.error('Failed to create model'),
  });

  // Create pin
  const createPin = useMutation({
    mutationFn: async (input: Omit<DigitalTwinPin, 'id' | 'created_at' | 'updated_at'>) => {
      const { data, error } = await supabase
        .from('digital_twin_pins')
        .insert(input)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['digital-twin-pins', variables.model_id] });
      toast.success('Pin added');
    },
    onError: () => toast.error('Failed to add pin'),
  });

  // Delete pin
  const deletePin = useMutation({
    mutationFn: async ({ id, modelId }: { id: string; modelId: string }) => {
      const { error } = await supabase
        .from('digital_twin_pins')
        .delete()
        .eq('id', id);
      if (error) throw error;
      return modelId;
    },
    onSuccess: (modelId) => {
      queryClient.invalidateQueries({ queryKey: ['digital-twin-pins', modelId] });
      toast.success('Pin removed');
    },
    onError: () => toast.error('Failed to remove pin'),
  });

  // Create model from image (single photo)
  const createModelFromImage = useMutation({
    mutationFn: async (input: {
      patientId: string;
      doctorId: string;
      clinicId?: string;
      modelType: 'face' | 'scalp';
      file: File;
      additionalFiles?: File[];
      comparisonBaselineId?: string;
    }) => {
      const imageBase64 = await fileToBase64(input.file);
      
      const { data, error } = await supabase.functions.invoke('create-digital-twin-from-image', {
        body: {
          patientId: input.patientId,
          doctorId: input.doctorId,
          clinicId: input.clinicId,
          modelType: input.modelType,
          imageBase64,
          imageMimeType: input.file.type,
        }
      });
      
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      // Upload additional angle photos to storage if provided
      if (input.additionalFiles && input.additionalFiles.length > 0 && data?.model?.id) {
        const uploadPromises = input.additionalFiles.map((file, i) => {
          const path = `${input.patientId}/${data.model.id}/angle_${i}_${Date.now()}.${file.type.split('/')[1] || 'jpg'}`;
          return uploadToStorage(file, 'digital-twin-photos', path);
        });
        const additionalUrls = await Promise.all(uploadPromises);
        
        // Update model with all source image URLs
        const existingUrls = data.model.source_image_urls || [];
        await supabase
          .from('digital_twin_models')
          .update({ source_image_urls: [...existingUrls, ...additionalUrls] } as any)
          .eq('id', data.model.id);
      }

      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['digital-twin-models', patientId] });
      if (data?.model?.id) {
        queryClient.invalidateQueries({ queryKey: ['digital-twin-pins', data.model.id] });
      }
      const pinCount = data?.pins?.length || 0;
      toast.success(`Digital Twin created from photo with ${pinCount} auto-detected findings`);
    },
    onError: (err: any) => toast.error(err.message || 'Failed to create model from image'),
  });

  // Create pin with dermascope image
  const createPinWithImage = useMutation({
    mutationFn: async (input: {
      modelId: string;
      patientId: string;
      doctorId: string;
      sessionId?: string | null;
      zoneId: string;
      coordinates: { x: number; y: number; z: number };
      label: string;
      description?: string;
      severity?: string;
      file: File;
    }) => {
      // Upload dermascope image
      const path = `${input.patientId}/${input.modelId}/dermascope_${input.zoneId}_${Date.now()}.${input.file.type.split('/')[1] || 'jpg'}`;
      const imageUrl = await uploadToStorage(input.file, 'digital-twin-photos', path);

      // Create pin with linked image
      const { data, error } = await supabase
        .from('digital_twin_pins')
        .insert({
          model_id: input.modelId,
          patient_id: input.patientId,
          doctor_id: input.doctorId,
          session_id: input.sessionId || null,
          zone_id: input.zoneId,
          x: input.coordinates.x,
          y: input.coordinates.y,
          z: input.coordinates.z,
          pin_type: 'dermascope_image',
          label: input.label || `Dermascope - ${input.zoneId}`,
          description: input.description || null,
          severity: input.severity || null,
          linked_analysis_id: null,
          linked_image_url: imageUrl,
          metadata: { capture_type: 'dermascope', zone_id: input.zoneId },
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['digital-twin-pins', (data as any).model_id] });
      toast.success('Dermascope image pinned to zone');
    },
    onError: () => toast.error('Failed to capture dermascope image'),
  });

  // Deactivate old model (for follow-up scans)
  const deactivateModel = useMutation({
    mutationFn: async (modelId: string) => {
      const { error } = await supabase
        .from('digital_twin_models')
        .update({ is_active: false } as any)
        .eq('id', modelId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['digital-twin-models', patientId] });
    },
  });

  // Finalize session — save summary assessment
  const finalizeSession = useMutation({
    mutationFn: async (input: {
      patientId: string;
      doctorId: string;
      sessionId?: string | null;
      modelId?: string;
      modelType: 'face' | 'scalp';
      pinCount: number;
      assessmentCount: number;
      simulationCount: number;
    }) => {
      const { data, error } = await supabase
        .from('aesthetics_assessments')
        .insert({
          patient_id: input.patientId,
          doctor_id: input.doctorId,
          session_id: input.sessionId || null,
          model_id: input.modelId || null,
          assessment_type: 'session_summary',
          assessment_data: {
            model_type: input.modelType,
            total_pins: input.pinCount,
            total_assessments: input.assessmentCount,
            total_simulations: input.simulationCount,
            finalized_at: new Date().toISOString(),
          },
          overall_score: null,
          comparison_baseline_id: null,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['aesthetics-assessments', patientId] });
      toast.success('Session finalized and saved');
    },
    onError: () => toast.error('Failed to finalize session'),
  });

  // Group pins by zone
  const getPinsByZone = useCallback((pins: DigitalTwinPin[]) => {
    return pins.reduce((acc, pin) => {
      if (!acc[pin.zone_id]) acc[pin.zone_id] = [];
      acc[pin.zone_id].push(pin);
      return acc;
    }, {} as Record<string, DigitalTwinPin[]>);
  }, []);

  return {
    models,
    modelsLoading,
    assessments,
    assessmentsLoading,
    createModel,
    createModelFromImage,
    createPin,
    createPinWithImage,
    deletePin,
    deactivateModel,
    finalizeSession,
    usePins,
    getPinsByZone,
  };
};
