import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export type TrialAccessStatus = 'none' | 'pending' | 'approved' | 'rejected';

interface ClinicTrialAccess {
  status: TrialAccessStatus;
  application: any | null;
  loading: boolean;
}

export const useClinicTrialAccess = (clinicId: string | null): ClinicTrialAccess => {
  const { data, isLoading } = useQuery({
    queryKey: ['clinic-trial-access', clinicId],
    queryFn: async () => {
      if (!clinicId) return null;
      const { data, error } = await supabase
        .from('clinical_trial_applications')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!clinicId,
  });

  if (!clinicId || isLoading) {
    return { status: 'none', application: null, loading: isLoading };
  }

  if (!data) {
    return { status: 'none', application: null, loading: false };
  }

  return {
    status: data.status as TrialAccessStatus,
    application: data,
    loading: false,
  };
};
