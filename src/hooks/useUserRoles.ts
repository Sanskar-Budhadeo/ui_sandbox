import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/consumer/hooks/useAuth';

const ROLE_CHECK_TIMEOUT_MS = 8000;

type RoleQueryResult<T> = {
  data: T | null;
  error: unknown | null;
  timedOut: boolean;
};

const withRoleTimeout = async <T,>(query: PromiseLike<{ data: T | null; error: unknown }>): Promise<RoleQueryResult<T>> => {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<RoleQueryResult<T>>((resolve) => {
    timeoutId = setTimeout(() => {
      resolve({ data: null, error: new Error('Role check timed out'), timedOut: true });
    }, ROLE_CHECK_TIMEOUT_MS);
  });

  const request = Promise.resolve(query)
    .then(({ data, error }) => ({ data: data ?? null, error: error ?? null, timedOut: false }))
    .catch((error) => ({ data: null, error, timedOut: false }));

  const result = await Promise.race([request, timeout]);
  if (timeoutId) clearTimeout(timeoutId);
  return result;
};

export interface UserRoles {
  isDoctor: boolean;
  isAdmin: boolean;
  isStaff: boolean;
  isGP: boolean;
  isConsumer: boolean;
  adminRole: 'super_admin' | 'admin' | 'analyst' | 'deployment_officer' | null;
  staffRole: 'front_desk' | 'paramedic' | 'nurse' | 'lab_technician' | 'pharmacist' | 'technician' | 'billing_staff' | 'marketing' | 'customer_support' | 'branch_admin' | null;
  primaryRole: 'doctor' | 'admin' | 'staff' | 'gp' | 'consumer' | null;
  loading: boolean;
}

export const useUserRoles = (): UserRoles => {
  const { user, loading: authLoading } = useAuth();
  const [roles, setRoles] = useState<UserRoles>({
    isDoctor: false,
    isAdmin: false,
    isStaff: false,
    isGP: false,
    isConsumer: false,
    adminRole: null,
    staffRole: null,
    primaryRole: null,
    loading: true,
  });

  const lastUserIdRef = useRef<string | null>(null);
  // Which user the current `roles` value was computed for. Right after sign-in
  // the previous (signed-out) result is still in state for one render; without
  // this, callers saw loading=false + no role and routed admins to the wrong page.
  const [resolvedFor, setResolvedFor] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) {
      return;
    }

    if (!user) {
      if (lastUserIdRef.current !== null) {
        lastUserIdRef.current = null;
      }
      setRoles({
        isDoctor: false,
        isAdmin: false,
        isStaff: false,
        isGP: false,
        isConsumer: false,
        adminRole: null,
        staffRole: null,
        primaryRole: null,
        loading: false,
      });
      return;
    }

    if (lastUserIdRef.current === user.id && !roles.loading) {
      return;
    }

    let isMounted = true;
    lastUserIdRef.current = user.id;

    const checkAllRoles = async () => {
      try {
        const [isDoctorResult, isAdminResult, isStaffResult, isGPResult, adminRoleResult, staffRoleResult, adminRowResult] = await Promise.all([
          withRoleTimeout(supabase.rpc('is_doctor', { user_id: user.id })),
          withRoleTimeout(supabase.rpc('is_admin', { user_id: user.id })),
          withRoleTimeout(supabase.rpc('is_staff', { user_id: user.id })),
          withRoleTimeout(supabase.rpc('is_gp', { p_user_id: user.id })),
          withRoleTimeout(supabase.rpc('get_admin_role', { user_id: user.id })),
          withRoleTimeout(supabase.rpc('get_staff_role', { user_id: user.id })),
          withRoleTimeout(supabase
            .from('admin_users')
            .select('role')
            .eq('user_id', user.id)
            .maybeSingle()),
        ]);

        if (!isMounted) return;

        const roleResults = [isDoctorResult, isAdminResult, isStaffResult, isGPResult, adminRoleResult, staffRoleResult, adminRowResult];
        const roleLookupIncomplete = roleResults.some((result) => result.timedOut || result.error);

        if (roleLookupIncomplete) {
          console.warn('Role checks incomplete; continuing without blocking portal routing.');
        }

        const isDoctor = Boolean(isDoctorResult.data);
        const isAdminFromRpc = Boolean(isAdminResult.data);
        const isStaff = Boolean(isStaffResult.data);
        const isGP = Boolean(isGPResult.data);

        const adminRoleFromRow = adminRowResult.data?.role ?? null;
        const adminRole = (adminRoleFromRow ?? adminRoleResult.data) as UserRoles['adminRole'];
        const isAdmin = isAdminFromRpc || !!adminRoleFromRow;
        const staffRole = staffRoleResult.data;
        const isConsumer = !roleLookupIncomplete && !isDoctor && !isAdmin && !isStaff && !isGP;

        let primaryRole: UserRoles['primaryRole'] = null;
        if (isAdmin) primaryRole = 'admin';
        else if (isDoctor) primaryRole = 'doctor';
        else if (isGP) primaryRole = 'gp';
        else if (isStaff) primaryRole = 'staff';
        else if (isConsumer) primaryRole = 'consumer';

        setRoles({
          isDoctor,
          isAdmin,
          isStaff,
          isGP,
          isConsumer,
          adminRole,
          staffRole: staffRoleResult.data as UserRoles['staffRole'],
          primaryRole,
          loading: false,
        });
        setResolvedFor(user.id);
      } catch (error) {
        console.error('Error checking user roles:', error);
        if (isMounted) {
          setRoles(prev => ({ ...prev, loading: false }));
          setResolvedFor(user.id);
        }
      }
    };

    setRoles(prev => ({ ...prev, loading: true }));
    checkAllRoles();

    return () => {
      isMounted = false;
    };
  }, [user?.id, authLoading]);

  if (authLoading) return { ...roles, loading: true };
  if (user && resolvedFor !== user.id) return { ...roles, loading: true };
  return roles;
};
