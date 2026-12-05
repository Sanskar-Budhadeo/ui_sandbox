import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { toast } from 'sonner';
import { Loader2, Shield, Save, RotateCcw } from 'lucide-react';
import { getSystemRolePermission } from '@/hooks/useRolePermissions';
import { ALL_STAFF_ROLES, STAFF_ROLE_LABELS, StaffRole } from '@/config/roleConfig';
import { PERMISSION_MODULES } from '@/config/roleConfig';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { useQueryClient } from '@tanstack/react-query';

type PermissionKey = 'can_view' | 'can_create' | 'can_edit' | 'can_delete';
const PERMISSION_KEYS: PermissionKey[] = ['can_view', 'can_create', 'can_edit', 'can_delete'];
const PERMISSION_SHORT: Record<PermissionKey, string> = {
  can_view: 'V',
  can_create: 'C',
  can_edit: 'E',
  can_delete: 'D',
};

interface MatrixCell {
  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
}

type MatrixState = Record<string, Record<string, MatrixCell>>; // role -> module -> cell

export default function RoleResponsibilityMatrix() {
  const { clinicId } = useClinicAdminAuth();
  const queryClient = useQueryClient();
  const [matrix, setMatrix] = useState<MatrixState>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [overrides, setOverrides] = useState<Set<string>>(new Set());
  const [loadError, setLoadError] = useState(false);
  const currentClinic = useRef(clinicId);
  currentClinic.current = clinicId;

  useEffect(() => {
    if (!clinicId) return;
    loadMatrix();
  }, [clinicId]);

  const loadMatrix = async () => {
    if (!clinicId) return;
    const scope = clinicId;
    setLoading(true);
    setDirty(false);
    setLoadError(false);
    const { data, error } = await supabase
      .from('role_responsibilities')
      .select('*')
      .eq('clinic_id', clinicId);

    if (scope !== currentClinic.current) return;
    if (error) {
      setLoadError(true);
      setLoading(false);
      toast.error('Could not load clinic permissions. Please retry.');
      return;
    }

    const m: MatrixState = {};
    const saved = new Set<string>();
    ALL_STAFF_ROLES.forEach(role => {
      m[role] = {};
      PERMISSION_MODULES.forEach(mod => {
        m[role][mod.key] = getSystemRolePermission(role, mod.key);
      });
    });

    if (!error && data) {
      data.forEach((row: any) => {
        if (m[row.staff_role] && m[row.staff_role][row.module]) {
          saved.add(`${row.staff_role}:${row.module}`);
          m[row.staff_role][row.module] = {
            can_view: row.can_view,
            can_create: row.can_create,
            can_edit: row.can_edit,
            can_delete: row.can_delete,
          };
        }
      });
    }

    setMatrix(m);
    setOverrides(saved);
    setLoading(false);
  };

  const togglePermission = (role: string, module: string, key: PermissionKey) => {
    setOverrides(prev => new Set(prev).add(`${role}:${module}`));
    setMatrix(prev => ({
      ...prev,
      [role]: {
        ...prev[role],
        [module]: {
          ...prev[role][module],
          [key]: !prev[role][module][key],
        },
      },
    }));
    setDirty(true);
  };

  const resetDefaults = (onlyRole?: string) => {
    const defaults: MatrixState = {};
    ALL_STAFF_ROLES.forEach(role => {
      defaults[role] = {};
      PERMISSION_MODULES.forEach(mod => { defaults[role][mod.key] = getSystemRolePermission(role, mod.key); });
    });
    setMatrix(prev => onlyRole ? { ...prev, [onlyRole]: defaults[onlyRole] } : defaults);
    setOverrides(prev => onlyRole ? new Set([...prev].filter(key => !key.startsWith(`${onlyRole}:`))) : new Set());
    setDirty(true);
  };

  const handleSave = async () => {
    if (!clinicId) return;
    setSaving(true);

    try {
      const rows: any[] = [];
      Object.entries(matrix).forEach(([role, modules]) => {
        Object.entries(modules).forEach(([module, perms]) => {
          rows.push({
            clinic_id: clinicId,
            staff_role: role,
            module,
            ...perms,
          });
        });
      });

      // Upsert all rows
      const { error } = await supabase
        .from('role_responsibilities')
        .upsert(rows, { onConflict: 'clinic_id,staff_role,module' });

      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ['clinic-action-permissions', clinicId] });
      queryClient.invalidateQueries({ queryKey: ['role-permissions', clinicId] });
      toast.success('Permissions saved');
      setOverrides(new Set(rows.map(row => `${row.staff_role}:${row.module}`)));
      setDirty(false);
    } catch (err) {
      console.error(err);
      toast.error('Failed to save permissions');
    } finally {
      setSaving(false);
    }
  };

  if (!clinicId) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Role & Responsibility Matrix
          </h2>
          <p className="text-sm text-muted-foreground">Configure what each staff role can access</p>
        </div>
        <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => resetDefaults()} disabled={loading || saving || loadError}>
          <RotateCcw className="h-4 w-4 mr-2" />Reset to System Defaults
        </Button>
        {dirty && (
          <Button onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            Save Changes
          </Button>
        )}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin" /></div>
      ) : loadError ? (
        <Button variant="outline" onClick={loadMatrix}>Retry loading permissions</Button>
      ) : (
        <Card>
          <CardContent className="p-0">
            <ScrollArea className="w-full">
              <div className="min-w-[900px]">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="py-3 px-4 text-left font-semibold sticky left-0 bg-muted/50 z-10 min-w-[140px]">Module</th>
                      {ALL_STAFF_ROLES.map(role => (
                        <th key={role} className="py-3 px-2 text-center font-medium min-w-[90px]">
                          <span className="text-[10px] leading-tight block">{STAFF_ROLE_LABELS[role]}</span>
                          <Button variant="ghost" size="icon" className="h-6 w-6 mt-1" disabled={saving} title={`Restore ${STAFF_ROLE_LABELS[role]} defaults`} aria-label={`Restore ${STAFF_ROLE_LABELS[role]} defaults`} onClick={() => resetDefaults(role)}>
                            <RotateCcw className="h-3 w-3" />
                          </Button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {PERMISSION_MODULES.map(mod => (
                      <tr key={mod.key} className="border-b hover:bg-muted/20 transition-colors">
                        <td className="py-2.5 px-4 font-medium sticky left-0 bg-background z-10">
                          {mod.label}
                        </td>
                        {ALL_STAFF_ROLES.map(role => {
                          const cell = matrix[role]?.[mod.key];
                          if (!cell) return <td key={role} />;
                          return (
                            <td key={role} className="py-2.5 px-2">
                              <div className="flex gap-0.5 justify-center">
                                {PERMISSION_KEYS.map(pk => (
                                  <Button
                                    key={pk}
                                    variant="ghost"
                                    disabled={saving}
                                    aria-pressed={cell[pk]}
                                    aria-label={`${pk.replace('can_', '')} — ${STAFF_ROLE_LABELS[role as StaffRole]} — ${mod.label}`}
                                    onClick={() => togglePermission(role, mod.key, pk)}
                                    className={cn(
                                      'w-5 h-5 p-0 rounded text-[9px] font-bold transition-all',
                                      cell[pk]
                                        ? 'bg-primary text-primary-foreground'
                                        : 'bg-muted text-muted-foreground hover:bg-muted/80'
                                    )}
                                    title={`${pk.replace('can_', '')} — ${STAFF_ROLE_LABELS[role as StaffRole]} — ${mod.label}`}
                                  >
                                    {PERMISSION_SHORT[pk]}
                                  </Button>
                                ))}
                              </div>
                              <div className="text-center mt-1"><Badge variant="outline" className="text-[9px] px-1">{overrides.has(`${role}:${mod.key}`) && PERMISSION_KEYS.some(key => cell[key] !== getSystemRolePermission(role, mod.key)[key]) ? 'Clinic Override' : 'System Default'}</Badge></div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ScrollBar orientation="horizontal" />
            </ScrollArea>
          </CardContent>
        </Card>
      )}

      <div className="flex gap-3 text-xs text-muted-foreground">
        <span><strong>V</strong> = View</span>
        <span><strong>C</strong> = Create</span>
        <span><strong>E</strong> = Edit</span>
        <span><strong>D</strong> = Delete</span>
      </div>
    </div>
  );
}
