import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/shared/hooks/useAuth';
import { useUserProfile } from '@/hooks/useUserProfile';
import { DoctorProfile } from '@/types/doctor';

export const useDoctorAuth = () => {
  const { user, loading: authLoading } = useAuth();
  const { isDoctor, isLoading: profileLoading } = useUserProfile();
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const refresh = () => setRefreshKey((key) => key + 1);
    window.addEventListener('doctorProfileUpdated', refresh);
    return () => window.removeEventListener('doctorProfileUpdated', refresh);
  }, []);

  const { data, isLoading } = useQuery({
    queryKey: ['doctor-auth-profile', user?.id, isDoctor, refreshKey],
    enabled: !!user?.id && !authLoading && !profileLoading,
    staleTime: 5 * 60_000,
    gcTime: 10 * 60_000,
    queryFn: async (): Promise<{ doctorProfile: DoctorProfile | null; isAdmin: boolean }> => {
      if (!user) return { doctorProfile: null, isAdmin: false };

      if (isDoctor) {
        const { data: doctorData, error: doctorError } = await supabase
          .from('doctor_profiles')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle();

        if (doctorError) {
          console.error('Error fetching doctor profile:', doctorError);
          return { doctorProfile: null, isAdmin: false };
        }
        return { doctorProfile: doctorData as DoctorProfile, isAdmin: false };
      }

      // Not a doctor — check admin_users
      const { data: adminRow } = await supabase
        .from('admin_users')
        .select('user_id')
        .eq('user_id', user.id)
        .maybeSingle();

      if (adminRow) {
        return {
          isAdmin: true,
          doctorProfile: {
            id: `virtual-doctor-${user.id}`,
            user_id: user.id,
            medical_license_number: 'ADMIN',
            specialization: ['Administrator'],
            credentials: ['Platform Administrator'],
            phone: undefined,
            is_verified: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            max_branches: 999,
            max_kiosks: 999,
            license_tier: 'unlimited' as const,
          } as DoctorProfile,
        };
      }

      // Check clinic_admins
      const { data: clinicAdminRow } = await supabase
        .from('clinic_admins')
        .select('clinic_id')
        .eq('user_id', user.id)
        .maybeSingle();

      if (clinicAdminRow) {
        return {
          isAdmin: true,
          doctorProfile: {
            id: `virtual-doctor-${user.id}`,
            user_id: user.id,
            medical_license_number: 'CLINIC-ADMIN',
            specialization: ['Clinic Administrator'],
            credentials: ['Clinic Administrator'],
            phone: undefined,
            is_verified: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            max_branches: 999,
            max_kiosks: 999,
            license_tier: 'unlimited' as const,
          } as DoctorProfile,
        };
      }

      return { doctorProfile: null, isAdmin: false };
    },
  });

  const doctorProfile = data?.doctorProfile ?? null;
  const isAdmin = data?.isAdmin ?? false;

  return {
    isDoctor: isDoctor || isAdmin,
    isAdmin,
    doctorProfile,
    loading: authLoading || profileLoading || isLoading,
    user,
    refreshDoctorProfile: () => setRefreshKey((key) => key + 1),
  };
};
