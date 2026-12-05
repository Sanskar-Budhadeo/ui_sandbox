import { describe, expect, it, vi } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
import { getSystemRolePermission, CANONICAL_ROLE_DEFAULTS } from '@/hooks/useRolePermissions';
import { ALL_STAFF_ROLES, PERMISSION_MODULES } from '@/config/roleConfig';

describe('role matrix uses existing access defaults', () => {
  it('defines defaults for every role and module without granting new write access', () => {
    for (const role of ALL_STAFF_ROLES) {
      for (const module of PERMISSION_MODULES) expect(CANONICAL_ROLE_DEFAULTS[role]?.[module.key]).toBeDefined();
    }
    expect(getSystemRolePermission('nurse', 'billing').can_create).toBe(false);
    expect(getSystemRolePermission('pharmacist', 'settings').can_edit).toBe(false);
  });
  it('shows doctor billing view/create but not edit/delete', () => {
    expect(getSystemRolePermission('doctor', 'billing')).toEqual({ can_view: true, can_create: true, can_edit: false, can_delete: false });
  });
  it('shows therapist billing as unavailable', () => {
    expect(getSystemRolePermission('therapist', 'billing')).toEqual({ can_view: false, can_create: false, can_edit: false, can_delete: false });
  });
  it('preserves the existing view-only fallback for unconfigured roles', () => {
    expect(getSystemRolePermission('nurse', 'settings')).toEqual({ can_view: true, can_create: false, can_edit: false, can_delete: false });
  });
});