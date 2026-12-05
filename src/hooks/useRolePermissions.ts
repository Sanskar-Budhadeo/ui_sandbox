import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { ALL_STAFF_ROLES, PERMISSION_MODULES } from '@/config/roleConfig';

export type PermissionModule =
  | 'appointments'
  | 'patients'
  | 'billing'
  | 'inventory'
  | 'reports'
  | 'marketing'
  | 'hr'
  | 'equipment'
  | 'settings';

interface RolePermission {
  module: string;
  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
}

export const CANONICAL_ROLE_DEFAULTS: Record<string, Record<string, { can_view: boolean; can_create: boolean; can_edit: boolean; can_delete: boolean }>> = {
  clinic_admin: {
    appointments: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    patients: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    billing: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    inventory: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    reports: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    marketing: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    hr: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    equipment: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    settings: { can_view: true, can_create: true, can_edit: true, can_delete: true },
  },
  accounts_manager: {
    appointments: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    patients: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    billing: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    inventory: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    reports: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    marketing: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    hr: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    equipment: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    settings: { can_view: false, can_create: false, can_edit: false, can_delete: false },
  },
  accounts: {
    appointments: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    patients: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    billing: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    inventory: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    reports: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    marketing: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    hr: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    equipment: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    settings: { can_view: false, can_create: false, can_edit: false, can_delete: false },
  },
  receptionist: {
    appointments: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    patients: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    billing: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    inventory: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    reports: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    marketing: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    hr: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    equipment: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    settings: { can_view: false, can_create: false, can_edit: false, can_delete: false },
  },
  doctor: {
    appointments: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    patients: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    billing: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    inventory: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    reports: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    marketing: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    hr: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    equipment: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    settings: { can_view: false, can_create: false, can_edit: false, can_delete: false },
  },
  therapist: {
    appointments: { can_view: true, can_create: false, can_edit: true, can_delete: false },
    patients: { can_view: true, can_create: false, can_edit: true, can_delete: false },
    billing: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    inventory: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    reports: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    marketing: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    hr: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    equipment: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    settings: { can_view: false, can_create: false, can_edit: false, can_delete: false },
  },
};

// Make every configured staff role explicit, retaining its existing view-only
// fallback rather than silently granting new clinical/financial write access.
for (const role of ALL_STAFF_ROLES) {
  if (!CANONICAL_ROLE_DEFAULTS[role]) {
    CANONICAL_ROLE_DEFAULTS[role] = Object.fromEntries(PERMISSION_MODULES.map(module => [module.key, {
      can_view: true, can_create: false, can_edit: false, can_delete: false,
    }]));
  }
}

/** Shared display fallback; server authorization remains authoritative. */
export function getSystemRolePermission(role: string, module: string): Omit<RolePermission, 'module'> {
  const normalizedRole = role.toLowerCase().trim();
  const defaults = CANONICAL_ROLE_DEFAULTS[normalizedRole]?.[module];
  if (defaults) return { ...defaults };
  const admin = normalizedRole === 'clinic_admin' || normalizedRole === 'clinic_owner';
  return { can_view: true, can_create: admin, can_edit: admin, can_delete: admin };
}

export function useRolePermissions(clinicId: string | null, staffRole: string | null) {
  const normalizedRole = (staffRole || '').toLowerCase().trim();

  const { data: dbPermissions = [], isLoading } = useQuery({
    queryKey: ['role-permissions', clinicId, normalizedRole],
    queryFn: async () => {
      if (!clinicId || !normalizedRole) return [];
      const { data, error } = await supabase
        .from('role_responsibilities')
        .select('module, can_view, can_create, can_edit, can_delete')
        .eq('clinic_id', clinicId)
        .eq('staff_role', normalizedRole);
      if (error) throw error;
      return (data || []) as RolePermission[];
    },
    enabled: !!clinicId && !!normalizedRole,
  });

  const getPermission = (module: PermissionModule): RolePermission | undefined => {
    const fromDb = dbPermissions.find(p => p.module === module);
    if (fromDb) return fromDb;

    return { module, ...getSystemRolePermission(normalizedRole, module) };
  };

  const canView = (module: PermissionModule): boolean => {
    const p = getPermission(module);
    return p ? p.can_view : false;
  };

  const canCreate = (module: PermissionModule): boolean => {
    const p = getPermission(module);
    return p ? p.can_create : false;
  };

  const canEdit = (module: PermissionModule): boolean => {
    const p = getPermission(module);
    return p ? p.can_edit : false;
  };

  const canDelete = (module: PermissionModule): boolean => {
    const p = getPermission(module);
    return p ? p.can_delete : false;
  };

  return { permissions: dbPermissions, isLoading, canView, canCreate, canEdit, canDelete, getPermission };
}

export function useRolePermission(actionKey: string, clinicId?: string | null, staffRole?: string | null) {
  const { canView, canCreate, canEdit, canDelete } = useRolePermissions(clinicId || null, staffRole || null);

  const [module, action] = actionKey.split(':') as [PermissionModule, 'view' | 'create' | 'edit' | 'delete'];
  if (action === 'create') return canCreate(module);
  if (action === 'edit') return canEdit(module);
  if (action === 'delete') return canDelete(module);
  return canView(module);
}
