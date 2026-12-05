import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface TrainingWorkflowSettings {
  notify_patient_on_reschedule: boolean;
  auto_populate_rx_template_on_diagnosis: boolean;
  doctor_unavailability_auto_reply: boolean;
  doctor_unavailability_message: string;
}
export function resolveTrainingWorkflowSettings(value: Record<string, unknown> | null | undefined): TrainingWorkflowSettings {
  return {
    notify_patient_on_reschedule: value?.notify_patient_on_reschedule !== false,
    auto_populate_rx_template_on_diagnosis: value?.auto_populate_rx_template_on_diagnosis !== false,
    doctor_unavailability_auto_reply: value?.doctor_unavailability_auto_reply === true,
    doctor_unavailability_message: typeof value?.doctor_unavailability_message === 'string' ? value.doctor_unavailability_message :
      '{doctor} is unavailable for consultations on {date}. Please contact the clinic for procedure or medicine collection availability.',
  };
}
export function useTrainingWorkflowSettings(clinicId?: string | null) {
  const qc = useQueryClient();
  const key = ['training-workflow-settings', clinicId];
  const query = useQuery({ queryKey: key, enabled: !!clinicId, queryFn: async () => {
    if (!clinicId) throw new Error('Select a clinic');
    const { data, error } = await supabase.from('clinics').select('settings').eq('id', clinicId).single();
    if (error) throw error;
    return resolveTrainingWorkflowSettings(data.settings as Record<string, unknown> | null);
  }});
  const save = useMutation({ mutationFn: async (settings: Partial<TrainingWorkflowSettings>) => {
    if (!clinicId) throw new Error('Select a clinic');
    const { error } = await supabase.rpc('set_clinic_training_workflow_settings' as any, { p_clinic_id: clinicId, p_settings: settings });
    if (error) throw error;
  }, onSuccess: async () => { await qc.invalidateQueries({ queryKey: key }); }});
  return { settings: query.data || DEFAULT_WORKFLOW_SETTINGS, isLoading: query.isLoading, error: query.error,
    refetch: query.refetch, saveSettings: save.mutateAsync, isSaving: save.isPending };
}
const DEFAULT_WORKFLOW_SETTINGS = resolveTrainingWorkflowSettings(null);