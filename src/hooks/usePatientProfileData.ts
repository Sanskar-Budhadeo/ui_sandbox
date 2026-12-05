import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export const usePatientProfileData = (patientId: string) => {
  const { data: profile, isLoading: loading } = useQuery({
    queryKey: ['patient-profile-hub', patientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', patientId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!patientId,
  });

  return { profile, loading };
};
