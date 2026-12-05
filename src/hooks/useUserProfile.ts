import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/consumer/hooks/useAuth';

export interface UserProfile {
  id: string;
  profile_completed: boolean;
  user_role: string;
  age: number | null;
  gender: string | null;
  birth_date: string | null;
  phone: string | null;
}

export const useUserProfile = () => {
  const { user, loading: authLoading } = useAuth();

  const {
    data: profile,
    isLoading: profileLoading,
    error,
    refetch
  } = useQuery({
    queryKey: ['user-profile', user?.id],
    queryFn: async (): Promise<UserProfile | null> => {
      if (!user?.id) return null;

      // Fetch profile data
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (profileError && profileError.code !== 'PGRST116') {
        console.error('❌ PROFILE QUERY: Error fetching profile:', profileError);
        throw profileError;
      }

      // Fetch user role from secure user_roles table
      const { data: roleData } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!profileData) return null;

      // Calculate age from birth_date if age field is not set
      let age = profileData.age;
      if (!age && profileData.birth_date) {
        const birthYear = new Date(profileData.birth_date).getFullYear();
        age = new Date().getFullYear() - birthYear;
      }

      return {
        id: profileData.id,
        profile_completed: profileData.profile_completed || false,
        user_role: roleData?.role || 'individual_user',
        age: age || null,
        gender: profileData.gender || null,
        birth_date: profileData.birth_date || null,
        phone: (profileData as any).phone || null,
      };
    },
    enabled: !!user?.id && !authLoading,
    staleTime: 5 * 60 * 1000, // 5 min — profile rarely changes during a session
    gcTime: 30 * 60 * 1000, // 30 min — survive cross-portal navigation
    retry: 1,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  return {
    profile,
    isLoading: authLoading || profileLoading,
    error,
    refetch,
    // Convenience getters
    isDoctor: profile?.user_role === 'doctor',
    // Only treat as incomplete when we have a profile row AND it's explicitly false.
    // If profile fetch failed (error) or returned null, default to TRUE so we don't
    // wrongly redirect existing users to profile-setup.
    profileCompleted: profile ? !!profile.profile_completed : true,
    userRole: profile?.user_role || 'individual_user'
  };
};