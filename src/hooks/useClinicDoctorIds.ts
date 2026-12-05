import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';

/**
 * Returns the doctor IDs relevant to the current user context.
 * - Doctor portal (/doctor/*): returns [currentUser.id]
 * - Clinic admin portal (/clinic-admin/*): returns all doctor user_ids in the admin's clinic
 */
export const useClinicDoctorIds = () => {
  const { user } = useAuth();
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const location = useLocation();
  const isClinicAdmin = location.pathname.startsWith('/clinic-admin') || 
                        location.pathname.startsWith('/clinic') || 
                        location.pathname.startsWith('/staff');

  const { data: doctorIds = [], isLoading } = useQuery({
    queryKey: ['clinic-doctor-ids', user?.id, isClinicAdmin, clinicId],
    queryFn: async () => {
      if (!user?.id || !clinicId) return [];

      if (!isClinicAdmin) {
        // Doctor portal: just return own user id
        return [user.id];
      }

      // Clinic admin portal: get the admin's clinic_id, then all doctors in that clinic
      const { data: doctors, error: doctorsError } = await supabase
        .from('doctor_profiles')
        .select('user_id')
        .eq('clinic_id', clinicId);

      if (doctorsError || !doctors || doctors.length === 0) {
        return [];
      }

      return doctors.map((d) => d.user_id);
    },
    enabled: !!user?.id,
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });

  return { doctorIds, clinicId, isClinicAdmin, isLoading };
};
