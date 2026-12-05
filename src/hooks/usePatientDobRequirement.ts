import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { requiresPatientDob } from '@/lib/supabase-shared/patient-dob-policy';

/** Read the active clinic, not whichever portal provider happens to be mounted. */
export function usePatientDobRequirement(clinicId?: string | null) {
  const query = useQuery({
    queryKey: ['patient-dob-requirement', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) throw new Error('Select a clinic first');
      const { data, error } = await supabase.from('clinics').select('settings').eq('id', clinicId).single();
      if (error) throw error;
      return requiresPatientDob(data.settings);
    },
    staleTime: 0,
  });
  return { requirePatientDob: query.data === true, dobPolicyLoading: !!clinicId && query.isPending, dobPolicyError: query.error };
}