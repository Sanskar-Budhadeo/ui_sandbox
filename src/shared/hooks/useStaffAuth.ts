import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { User } from '@supabase/supabase-js';
import { StaffRole } from '@/config/roleConfig';
import { getImpersonatedClinicId } from '@/shared/lib/impersonation';

export interface StaffProfile {
  id: string;
  user_id: string;
  doctor_id: string;
  branch_id: string;
  clinic_id: string | null;
  email: string;
  full_name: string;
  staff_role: StaffRole | string;
  phone: string | null;
  is_active: boolean;
}

export const useStaffAuth = () => {
  const [user, setUser] = useState<User | null>(null);
  const [staffProfile, setStaffProfile] = useState<StaffProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingTimedOut, setLoadingTimedOut] = useState(false);

  // 6-second timeout to prevent infinite loading
  useEffect(() => {
    const timer = setTimeout(() => {
      console.warn('⏰ useStaffAuth: Loading timed out after 6s');
      setLoadingTimedOut(true);
      setLoading(false);
    }, 6000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        await checkStaffProfile(session.user);
      } else {
        setLoading(false);
      }
    };

    getSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (session?.user) {
          setTimeout(() => {
            checkStaffProfile(session.user);
          }, 0);
        } else {
          setUser(null);
          setStaffProfile(null);
          setLoading(false);
        }
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  const checkStaffProfile = async (authUser: User) => {
    try {
      setUser(authUser);
      
      const userType = authUser.user_metadata?.user_type;
      console.log('Checking staff profile for user:', authUser.id, 'type:', userType);

      // 1. First check if user has an active branch_staff profile
      const { data: profile } = await supabase
        .from('branch_staff')
        .select('*')
        .eq('user_id', authUser.id)
        .eq('is_active', true)
        .limit(1)
        .maybeSingle();

      if (profile) {
        let resolvedClinicId = profile.clinic_id;
        if (!resolvedClinicId && profile.branch_id) {
          const { data: b } = await supabase
            .from('clinic_branches')
            .select('clinic_id')
            .eq('id', profile.branch_id)
            .limit(1)
            .maybeSingle();
          if (b?.clinic_id) resolvedClinicId = b.clinic_id;
        }
        setStaffProfile({ ...(profile as any), clinic_id: resolvedClinicId } as unknown as StaffProfile);
        setLoading(false);
        return;
      }

      // Resolve a real default branch so branch-scoped screens (billing, petty cash)
      // don't silently query with an empty branch id.
      const resolveDefaultBranchId = async (clinicId: string | null) => {
        if (!clinicId) return '';
        const { data: branch } = await supabase
          .from('clinic_branches')
          .select('id')
          .eq('clinic_id', clinicId)
          .eq('is_active', true)
          .order('created_at', { ascending: true })
          .limit(1)
          .maybeSingle();
        return branch?.id ?? '';
      };

      // 2. Check clinic_admins (clinic owners, administrators, managers)
      let clinicAdminClinicId: string | null = getImpersonatedClinicId();
      if (!clinicAdminClinicId) {
        const { data: clinicAdminRow } = await supabase
          .from('clinic_admins')
          .select('clinic_id')
          .eq('user_id', authUser.id)
          .limit(1)
          .maybeSingle();
        clinicAdminClinicId = clinicAdminRow?.clinic_id ?? null;
      }

      if (clinicAdminClinicId) {
        const { data: profileData } = await supabase
          .from('profiles')
          .select('full_name, email, phone')
          .eq('id', authUser.id)
          .limit(1)
          .maybeSingle();

        const virtualStaffProfile: StaffProfile = {
          id: authUser.id,
          user_id: authUser.id,
          doctor_id: '',
          branch_id: await resolveDefaultBranchId(clinicAdminClinicId),
          clinic_id: clinicAdminClinicId,
          email: profileData?.email || authUser.email || '',
          full_name: profileData?.full_name || authUser.user_metadata?.full_name || authUser.user_metadata?.name || 'Clinic Admin',
          staff_role: 'branch_admin',
          phone: profileData?.phone || null,
          is_active: true,
        };

        setStaffProfile(virtualStaffProfile);
        setLoading(false);
        return;
      }

      // 3. Check admin_users (superadmins / platform admins)
      const { data: adminRow } = await supabase
        .from('admin_users')
        .select('user_id')
        .eq('user_id', authUser.id)
        .limit(1)
        .maybeSingle();

      if (adminRow) {
        const { data: profileData } = await supabase
          .from('profiles')
          .select('full_name, email, phone')
          .eq('id', authUser.id)
          .limit(1)
          .maybeSingle();

        const virtualStaffProfile: StaffProfile = {
          id: authUser.id,
          user_id: authUser.id,
          doctor_id: '',
          branch_id: '',
          clinic_id: null,
          email: profileData?.email || authUser.email || '',
          full_name: profileData?.full_name || authUser.user_metadata?.full_name || authUser.user_metadata?.name || 'Admin',
          staff_role: 'branch_admin',
          phone: profileData?.phone || null,
          is_active: true,
        };

        setStaffProfile(virtualStaffProfile);
        setLoading(false);
        return;
      }

      // 4. Check doctor_profiles (doctors switching into staff portal to see front desk, queue, or vitals)
      const { data: doctorProfile } = await supabase
        .from('doctor_profiles')
        .select('id, clinic_id')
        .eq('user_id', authUser.id)
        .limit(1)
        .maybeSingle();

      if (doctorProfile?.clinic_id) {
        const { data: profileData } = await supabase
          .from('profiles')
          .select('full_name, email, phone')
          .eq('id', authUser.id)
          .limit(1)
          .maybeSingle();

        const virtualStaffProfile: StaffProfile = {
          id: authUser.id,
          user_id: authUser.id,
          doctor_id: doctorProfile.id,
          branch_id: await resolveDefaultBranchId(doctorProfile.clinic_id),
          clinic_id: doctorProfile.clinic_id,
          email: profileData?.email || authUser.email || '',
          full_name: profileData?.full_name || authUser.user_metadata?.full_name || authUser.user_metadata?.name || 'Doctor',
          staff_role: 'branch_admin',
          phone: profileData?.phone || null,
          is_active: true,
        };

        setStaffProfile(virtualStaffProfile);
        setLoading(false);
        return;
      }

      console.log('User has no staff or admin access');
      setStaffProfile(null);
    } catch (error) {
      console.error('Error checking staff profile:', error);
      setStaffProfile(null);
    } finally {
      setLoading(false);
    }
  };

  const login = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;
    return data;
  };

  const logout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    
    setUser(null);
    setStaffProfile(null);
  };

  const updatePassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) throw error;
  };

  return {
    user,
    staffProfile,
    loading,
    loadingTimedOut,
    isStaff: !!staffProfile,
    login,
    logout,
    updatePassword,
  };
};
