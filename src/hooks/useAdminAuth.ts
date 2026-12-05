import { supabase } from '@/integrations/supabase/client';
const SUPABASE_REF = new URL((supabase as any).supabaseUrl as string).hostname.split('.')[0];
import { useAuth } from '@/consumer/hooks/useAuth';
import { useUserRoles } from '@/hooks/useUserRoles';

export const useAdminAuth = () => {
  const { user, loading: authLoading } = useAuth();
  const roles = useUserRoles();

  const login = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;
    return data;
  };

  const logout = async () => {
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      console.warn('Sign out request failed, clearing local session');
    } finally {
      // Force clear localStorage auth keys regardless of signOut result
      const storageKey = `sb-${SUPABASE_REF}-auth-token`;
      localStorage.removeItem(storageKey);
      // Hard redirect to ensure full state reset
      window.location.href = '/admin/login';
    }
  };

  return {
    user,
    adminRole: roles.adminRole,
    loading: authLoading || roles.loading,
    isAdmin: roles.isAdmin,
    isSuperAdmin: roles.adminRole === 'super_admin',
    isDeploymentOfficer: roles.adminRole === 'deployment_officer',
    login,
    logout,
  };
};
