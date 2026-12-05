import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface AcademyAuth {
  isInstructor: boolean;
  isStudent: boolean;
  isAdmin: boolean;
  clinicId: string | null;
  academyEnabled: boolean;
  loading: boolean;
  instructorProfile: any | null;
  studentProfile: any | null;
}

export const useAcademyAuth = (): AcademyAuth => {
  const { user, loading: authLoading } = useAuth();
  const [state, setState] = useState<AcademyAuth>({
    isInstructor: false,
    isStudent: false,
    isAdmin: false,
    clinicId: null,
    academyEnabled: false,
    loading: true,
    instructorProfile: null,
    studentProfile: null,
  });

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setState(prev => ({ ...prev, loading: false, isInstructor: false, isStudent: false, isAdmin: false }));
      return;
    }

    let mounted = true;

    const checkAcademyAccess = async () => {
      try {
        // Check academy roles
        const { data: roles } = await supabase
          .from('academy_user_roles' as any)
          .select('role, clinic_id')
          .eq('user_id', user.id)
          .eq('is_active', true);

        if (!roles?.length) {
          // No academy roles — check if admin
          const { data: adminRow } = await supabase
            .from('admin_users')
            .select('user_id')
            .eq('user_id', user.id)
            .maybeSingle();

          if (adminRow && mounted) {
            const { data: profile } = await supabase
              .from('profiles')
              .select('full_name, email')
              .eq('id', user.id)
              .maybeSingle();

            setState({
              isInstructor: true,
              isStudent: false,
              isAdmin: true,
              clinicId: null,
              academyEnabled: true,
              loading: false,
              instructorProfile: {
                id: `virtual-instructor-${user.id}`,
                user_id: user.id,
                full_name: (profile as any)?.full_name || 'Administrator',
                bio: 'Platform Administrator',
                specialization: ['Administration'],
                is_active: true,
              },
              studentProfile: null,
            });
            return;
          }

          // Fallback: check clinic_admins
          if (mounted) {
            const { data: clinicAdminRow } = await supabase
              .from('clinic_admins')
              .select('clinic_id')
              .eq('user_id', user.id)
              .maybeSingle();

            if (clinicAdminRow) {
              const { data: profile } = await supabase
                .from('profiles')
                .select('full_name, email')
                .eq('id', user.id)
                .maybeSingle();

              setState({
                isInstructor: true,
                isStudent: false,
                isAdmin: true,
                clinicId: clinicAdminRow.clinic_id,
                academyEnabled: true,
                loading: false,
                instructorProfile: {
                  id: `virtual-instructor-${user.id}`,
                  user_id: user.id,
                  full_name: (profile as any)?.full_name || 'Clinic Administrator',
                  bio: 'Clinic Administrator',
                  specialization: ['Administration'],
                  is_active: true,
                },
                studentProfile: null,
              });
              return;
            }
          }

          if (mounted) setState(prev => ({ ...prev, loading: false }));
          return;
        }

        const instructorRole = (roles as any[]).find((r: any) => r.role === 'academy_instructor');
        const studentRole = (roles as any[]).find((r: any) => r.role === 'academy_student');
        const clinicId = instructorRole?.clinic_id || studentRole?.clinic_id;

        // Check if academy is enabled for this clinic
        let academyEnabled = false;
        if (clinicId) {
          const { data: clinic } = await supabase
            .from('clinics')
            .select('academy_enabled')
            .eq('id', clinicId)
            .single();
          academyEnabled = (clinic as any)?.academy_enabled || false;
        }

        // Fetch instructor/student profile
        let instructorProfile = null;
        let studentProfile = null;

        if (instructorRole) {
          const { data } = await supabase
            .from('academy_instructors' as any)
            .select('*')
            .eq('user_id', user.id)
            .eq('clinic_id', clinicId)
            .maybeSingle();
          instructorProfile = data;
        }

        if (studentRole) {
          const { data } = await supabase
            .from('academy_students' as any)
            .select('*')
            .eq('user_id', user.id)
            .eq('clinic_id', clinicId)
            .maybeSingle();
          studentProfile = data;
        }

        if (mounted) {
          setState({
            isInstructor: !!instructorRole,
            isStudent: !!studentRole,
            isAdmin: false,
            clinicId,
            academyEnabled,
            loading: false,
            instructorProfile,
            studentProfile,
          });
        }
      } catch (err) {
        console.error('Academy auth error:', err);
        if (mounted) setState(prev => ({ ...prev, loading: false }));
      }
    };

    checkAcademyAccess();
    return () => { mounted = false; };
  }, [user?.id, authLoading]);

  return state;
};
