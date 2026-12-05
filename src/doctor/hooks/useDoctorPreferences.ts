import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface DoctorPreferences {
  isCompactView: boolean;
  autoSaveReports: boolean;
  displayOrientation: 'vertical' | 'horizontal';
}
export function normalizeDoctorPreferences(raw: Partial<DoctorPreferences> | null): DoctorPreferences {
  return {
    isCompactView: raw?.isCompactView === true,
    autoSaveReports: raw?.autoSaveReports !== false,
    displayOrientation: raw?.displayOrientation === 'horizontal' ? 'horizontal' : 'vertical',
  };
}

export function useDoctorPreferences(userId?: string) {
  const client = useQueryClient();
  const key = ['doctor-preferences', userId];
  const query = useQuery({
    queryKey: key, enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      if (data.user?.id !== userId) throw new Error('Please sign in again.');
      return (data.user.user_metadata.doctor_preferences as DoctorPreferences | undefined) ?? null;
    },
  });
  const mutation = useMutation({
    mutationFn: async (patch: Partial<DoctorPreferences>) => {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      if (data.user?.id !== userId) throw new Error('Please sign in again.');
      const next = normalizeDoctorPreferences({ ...data.user.user_metadata.doctor_preferences, ...patch });
      const result = await supabase.auth.updateUser({ data: { doctor_preferences: next } });
      if (result.error) throw result.error;
      return next;
    },
    onSuccess: next => client.setQueryData(key, next),
  });
  return { preferences: normalizeDoctorPreferences(query.data ?? null), saved: !!query.data, loading: query.isLoading, saving: mutation.isPending, error: query.error, reload: query.refetch, save: mutation.mutateAsync };
}