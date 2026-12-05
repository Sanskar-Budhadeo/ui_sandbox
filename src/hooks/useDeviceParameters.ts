import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export type DeviceType = 'laser' | 'ipl' | 'rf' | 'ultrasound' | 'microneedling' | 'cryotherapy' | 'other';
export type CoolingType = 'contact' | 'cryogen' | 'air' | 'none';
export type EndpointReaction = 'none' | 'erythema' | 'edema' | 'whitening' | 'purpura' | 'frosting' | 'other';

export interface DeviceParameterLog {
  id: string;
  clinic_id: string;
  procedure_session_id?: string;
  resource_id?: string;
  patient_id?: string;
  doctor_id?: string;
  device_type: DeviceType;
  device_model?: string;
  fluence?: number;
  pulse_duration?: number;
  spot_size?: number;
  frequency?: number;
  wavelength?: number;
  cooling_type?: CoolingType;
  cooling_temperature?: number;
  cooling_duration?: number;
  treatment_zone?: string;
  passes_count?: number;
  total_pulses?: number;
  additional_settings?: Record<string, any>;
  endpoint_reaction?: EndpointReaction;
  notes?: string;
  logged_at: string;
  logged_by?: string;
  created_at: string;
}

export interface CreateDeviceParameterInput {
  clinic_id: string;
  procedure_session_id?: string;
  resource_id?: string;
  patient_id?: string;
  doctor_id?: string;
  device_type: DeviceType;
  device_model?: string;
  fluence?: number;
  pulse_duration?: number;
  spot_size?: number;
  frequency?: number;
  wavelength?: number;
  cooling_type?: CoolingType;
  cooling_temperature?: number;
  cooling_duration?: number;
  treatment_zone?: string;
  passes_count?: number;
  total_pulses?: number;
  additional_settings?: Record<string, any>;
  endpoint_reaction?: EndpointReaction;
  notes?: string;
}

export const TREATMENT_ZONES = [
  { value: 'face_full', label: 'Full Face' },
  { value: 'face_forehead', label: 'Forehead' },
  { value: 'face_cheeks', label: 'Cheeks' },
  { value: 'face_chin', label: 'Chin' },
  { value: 'face_upper_lip', label: 'Upper Lip' },
  { value: 'neck', label: 'Neck' },
  { value: 'chest', label: 'Chest' },
  { value: 'back', label: 'Back' },
  { value: 'arms', label: 'Arms' },
  { value: 'underarms', label: 'Underarms' },
  { value: 'hands', label: 'Hands' },
  { value: 'legs', label: 'Legs' },
  { value: 'bikini', label: 'Bikini Area' },
  { value: 'scalp', label: 'Scalp' },
  { value: 'other', label: 'Other' },
];

export const DEVICE_TYPES: { value: DeviceType; label: string }[] = [
  { value: 'laser', label: 'Laser' },
  { value: 'ipl', label: 'IPL (Intense Pulsed Light)' },
  { value: 'rf', label: 'Radiofrequency' },
  { value: 'ultrasound', label: 'Ultrasound' },
  { value: 'microneedling', label: 'Microneedling' },
  { value: 'cryotherapy', label: 'Cryotherapy' },
  { value: 'other', label: 'Other' },
];

export const COOLING_TYPES: { value: CoolingType; label: string }[] = [
  { value: 'contact', label: 'Contact Cooling' },
  { value: 'cryogen', label: 'Cryogen Spray' },
  { value: 'air', label: 'Air Cooling' },
  { value: 'none', label: 'No Cooling' },
];

export const ENDPOINT_REACTIONS: { value: EndpointReaction; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'erythema', label: 'Erythema (Redness)' },
  { value: 'edema', label: 'Edema (Swelling)' },
  { value: 'whitening', label: 'Whitening' },
  { value: 'purpura', label: 'Purpura' },
  { value: 'frosting', label: 'Frosting' },
  { value: 'other', label: 'Other' },
];

export function useDeviceParameters(clinicId?: string) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch all parameter logs for a clinic
  const {
    data: parameterLogs = [],
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['device-parameter-logs', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      
      const { data, error } = await supabase
        .from('device_parameter_logs')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('logged_at', { ascending: false });
      
      if (error) throw error;
      return data as DeviceParameterLog[];
    },
    enabled: !!clinicId,
  });

  // Fetch logs for a specific patient
  const usePatientLogs = (patientId?: string) => {
    return useQuery({
      queryKey: ['device-parameter-logs', 'patient', patientId],
      queryFn: async () => {
        if (!patientId) return [];
        
        const { data, error } = await supabase
          .from('device_parameter_logs')
          .select('*')
          .eq('patient_id', patientId)
          .order('logged_at', { ascending: false });
        
        if (error) throw error;
        return data as DeviceParameterLog[];
      },
      enabled: !!patientId,
    });
  };

  // Fetch logs for a specific procedure session
  const useSessionLogs = (sessionId?: string) => {
    return useQuery({
      queryKey: ['device-parameter-logs', 'session', sessionId],
      queryFn: async () => {
        if (!sessionId) return [];
        
        const { data, error } = await supabase
          .from('device_parameter_logs')
          .select('*')
          .eq('procedure_session_id', sessionId)
          .order('logged_at', { ascending: false });
        
        if (error) throw error;
        return data as DeviceParameterLog[];
      },
      enabled: !!sessionId,
    });
  };

  // Create a new parameter log
  const createLog = useMutation({
    mutationFn: async (input: CreateDeviceParameterInput) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('device_parameter_logs')
        .insert({
          ...input,
          logged_by: user.id,
          logged_at: new Date().toISOString(),
        })
        .select()
        .single();
      
      if (error) throw error;
      return data as DeviceParameterLog;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['device-parameter-logs'] });
      toast({
        title: 'Device parameters logged',
        description: 'Treatment parameters have been recorded successfully.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Failed to log parameters',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Update an existing log
  const updateLog = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<DeviceParameterLog> & { id: string }) => {
      const { data, error } = await supabase
        .from('device_parameter_logs')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data as DeviceParameterLog;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['device-parameter-logs'] });
      toast({
        title: 'Parameters updated',
        description: 'Device parameters have been updated.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Failed to update',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  return {
    parameterLogs,
    isLoading,
    refetch,
    createLog,
    updateLog,
    usePatientLogs,
    useSessionLogs,
  };
}
