import { useAuth } from '@/contexts/AuthContext';
import { useClinic } from '@/hooks/useClinic';

/**
 * Resolves the current user's effective role inside the clinic-admin portal.
 * - Owner => 'owner' (bypasses route gating)
 * - Otherwise reads `admin_role` from clinic_admins
 * - Falls back to 'manager' so admins are never accidentally locked out.
 */
export const useAdminRoleKey = (): { roleKey: string | null; loading: boolean } => {
  const { user } = useAuth();
  const { clinicAdmins, isClinicOwner, loading: clinicLoading } = useClinic();

  if (clinicLoading) return { roleKey: null, loading: true };
  if (isClinicOwner) return { roleKey: 'owner', loading: false };
  const adminRole = clinicAdmins.find((admin) => admin.user_id === user?.id)?.admin_role;
  return { roleKey: adminRole ?? 'manager', loading: false };
};
