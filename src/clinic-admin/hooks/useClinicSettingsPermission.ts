/**
 * Who may edit clinic branding (logo, letterhead), document templates and
 * clinic master settings during onboarding:
 *  - clinic_admins with admin_role owner / manager for that clinic
 *  - platform admin_users with role super_admin / admin / deployment_officer
 * Everyone else gets a read-only view.
 */
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

const PLATFORM_ROLES = ['super_admin', 'admin', 'deployment_officer'];
const CLINIC_ROLES = ['owner', 'manager', 'admin'];

export interface ClinicSettingsPermission {
  canEdit: boolean;
  loading: boolean;
  /** Human-readable role used in the UI and in audit entries. */
  role: string | null;
  reason: string | null;
}

export function useClinicSettingsPermission(clinicId: string | null | undefined): ClinicSettingsPermission {
  const { data, isLoading } = useQuery({
    queryKey: ['clinicSettingsPermission', clinicId],
    enabled: !!clinicId,
    staleTime: 60_000,
    queryFn: async () => {
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData?.user?.id;
      if (!userId) return { canEdit: false, role: null, reason: 'Not signed in.' };

      const { data: platform } = await supabase
        .from('admin_users')
        .select('role')
        .eq('user_id', userId)
        .maybeSingle();
      if (platform?.role && PLATFORM_ROLES.includes(platform.role as string)) {
        return { canEdit: true, role: `platform:${platform.role}`, reason: null };
      }

      const { data: clinicAdmin } = await supabase
        .from('clinic_admins')
        .select('admin_role')
        .eq('user_id', userId)
        .eq('clinic_id', clinicId!)
        .maybeSingle();
      if (clinicAdmin?.admin_role && CLINIC_ROLES.includes(clinicAdmin.admin_role as string)) {
        return { canEdit: true, role: `clinic:${clinicAdmin.admin_role}`, reason: null };
      }

      return {
        canEdit: false,
        role: clinicAdmin?.admin_role ? `clinic:${clinicAdmin.admin_role}` : null,
        reason: 'Only the clinic owner or manager can change branding and clinic settings.',
      };
    },
  });

  return {
    canEdit: !!data?.canEdit,
    loading: isLoading,
    role: data?.role ?? null,
    reason: data?.reason ?? null,
  };
}
