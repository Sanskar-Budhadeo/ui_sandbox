import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, Save, ShieldCheck, Lock, Search } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { useClinic } from '@/hooks/useClinic';
import {
  ROLES,
  PortalKey,
  routesByPortal,
  PortalRouteDef,
  adminPortalRoutes,
} from '@/config/portalRouteCatalog';
import { staffRouteKeysForRole } from '@/shared/lib/roles/staffRoleScreens';


// For doctor role: expose clinic-admin routes as toggleable sections too.
// Re-keyed so they don't collide with the admin-portal role matrix and
// re-grouped with an "Admin · " prefix to keep them visually distinct.
const adminRoutesForDoctor: PortalRouteDef[] = adminPortalRoutes
  .filter((r) => r.group !== 'Home')
  .map((r) => ({ ...r, group: `Admin · ${r.group}` }));
import { useRouteAccess, useSaveRouteAccess } from '@/hooks/useRouteAccess';

const portalLabels: Record<PortalKey, string> = {
  doctor: 'Doctor Portal',
  staff: 'Staff Portal',
  admin: 'Clinic Admin Portal',
};

const groupBy = (items: PortalRouteDef[]): Array<[string, PortalRouteDef[]]> => {
  const m = new Map<string, PortalRouteDef[]>();
  items.forEach((r) => {
    const arr = m.get(r.group) ?? [];
    arr.push(r);
    m.set(r.group, arr);
  });
  return Array.from(m.entries());
};

export default function AccessManagement() {
  const { isClinicOwner, loading: clinicLoading } = useClinic();
  const { map, isRouteEnabled, loading } = useRouteAccess(null);
  const save = useSaveRouteAccess();

  const [activeRole, setActiveRole] = useState<string>('doctor');
  const [draft, setDraft] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState('');

  const role = ROLES.find((r) => r.key === activeRole)!;
  const routes = useMemo<PortalRouteDef[]>(() => {
    const base = routesByPortal(role.portal);
    return role.key === 'doctor' ? [...base, ...adminRoutesForDoctor] : base;
  }, [role]);

  // Initialize draft from server state for the active role
  useEffect(() => {
    if (loading) return;
    const next: Record<string, boolean> = {};
    routes.forEach((r) => {
      const stored = map.get(`${activeRole}:${r.key}`);
      next[r.key] = stored === undefined ? true : stored;
    });
    setDraft(next);
  }, [activeRole, loading, map, routes]);

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? routes.filter(
          (r) =>
            r.label.toLowerCase().includes(q) ||
            r.href.toLowerCase().includes(q) ||
            r.group.toLowerCase().includes(q)
        )
      : routes;
    return groupBy(filtered);
  }, [routes, search]);

  const dirty = useMemo(() => {
    return routes.some((r) => {
      if (r.required) return false;
      const stored = map.get(`${activeRole}:${r.key}`);
      const cur = draft[r.key] ?? true;
      const base = stored === undefined ? true : stored;
      return cur !== base;
    });
  }, [routes, draft, map, activeRole]);

  const applyOwnScreensPreset = () => {
    const own = new Set(staffRouteKeysForRole(activeRole as any));
    setDraft(() => {
      const next: Record<string, boolean> = {};
      routes.forEach((r) => {
        next[r.key] = r.required ? true : own.has(r.key);
      });
      return next;
    });
  };

  const toggle = (key: string, v: boolean) =>
    setDraft((d) => ({ ...d, [key]: v }));

  const toggleGroup = (groupRoutes: PortalRouteDef[], v: boolean) => {
    setDraft((d) => {
      const next = { ...d };
      groupRoutes.forEach((r) => {
        if (!r.required) next[r.key] = v;
      });
      return next;
    });
  };

  const handleSave = async () => {
    const changes = routes
      .filter((r) => !r.required)
      .map((r) => ({
        role_key: activeRole,
        route_key: r.key,
        enabled: draft[r.key] ?? true,
      }));
    try {
      await save.mutateAsync(changes);
      toast.success(`Access updated for ${role.label}`);
    } catch (e: any) {
      toast.error(e?.message ?? 'Failed to save');
    }
  };

  if (clinicLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isClinicOwner) {
    return (
      <Card className="max-w-xl mx-auto mt-12">
        <CardHeader className="text-center">
          <div className="w-12 h-12 rounded-full bg-muted mx-auto flex items-center justify-center mb-3">
            <Lock className="h-5 w-5 text-muted-foreground" />
          </div>
          <CardTitle>Owner only</CardTitle>
          <CardDescription>
            Only the clinic owner can configure Access Management.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const rolesByPortal: Record<PortalKey, typeof ROLES> = {
    doctor: ROLES.filter((r) => r.portal === 'doctor'),
    staff: ROLES.filter((r) => r.portal === 'staff'),
    admin: ROLES.filter((r) => r.portal === 'admin'),
  };

  const routesForRole = (roleKey: string, portal: PortalKey): PortalRouteDef[] => {
    const base = routesByPortal(portal);
    return roleKey === 'doctor' ? [...base, ...adminRoutesForDoctor] : base;
  };

  const enabledCount = (roleKey: string, portal: PortalKey) =>
    routesForRole(roleKey, portal).filter((r) => {
      if (r.required) return true;
      const stored = map.get(`${roleKey}:${r.key}`);
      return stored === undefined ? true : stored;
    }).length;

  return (
    <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
      {/* Role rail */}
      <Card className="h-fit">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Roles
          </CardTitle>
          <CardDescription className="text-xs">
            Pick a role to configure its visible routes.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {(Object.keys(rolesByPortal) as PortalKey[]).map((portal) => (
            <div key={portal}>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 px-1">
                {portalLabels[portal]}
              </div>
              <div className="space-y-0.5">
                {rolesByPortal[portal].map((r) => {
                  const isActive = activeRole === r.key;
                  const total = routesForRole(r.key, portal).length;
                  const on = enabledCount(r.key, portal);
                  return (
                    <button
                      key={r.key}
                      onClick={() => setActiveRole(r.key)}
                      className={[
                        'w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-sm transition-colors',
                        isActive
                          ? 'bg-primary/10 text-primary font-medium'
                          : 'hover:bg-muted text-foreground',
                      ].join(' ')}
                    >
                      <span className="truncate">{r.label}</span>
                      <Badge
                        variant={isActive ? 'default' : 'secondary'}
                        className="text-[10px] shrink-0"
                      >
                        {on}/{total}
                      </Badge>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Detail pane */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2">
              {role.label}
              <Badge variant="outline" className="text-[10px]">
                {portalLabels[role.portal]}
              </Badge>
              {role.key === 'owner' && (
                <Badge variant="secondary" className="text-[10px]">
                  Always full access
                </Badge>
              )}
            </CardTitle>
            <CardDescription>
              {role.description ??
                `Tick the sections this role should see. Unticked sections are hidden from the sidebar and direct URL access is blocked.`}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2 shrink-0">
          {role.portal === 'staff' && (
            <Button size="sm" variant="outline" onClick={applyOwnScreensPreset}>
              Only their own screens
            </Button>
          )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search sections…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-9"
            />
          </div>

          {role.key === 'owner' ? (
            <div className="p-6 rounded-lg border bg-muted/30 text-center text-sm text-muted-foreground">
              The clinic owner always has access to every section.
              <br />
              This role is not gateable.
            </div>
          ) : (
            filteredGroups.map(([group, items]) => {
              const allOn = items
                .filter((r) => !r.required)
                .every((r) => (draft[r.key] ?? true) === true);
              const anyToggleable = items.some((r) => !r.required);
              return (
                <div key={group}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold">{group}</h3>
                      <Badge variant="secondary" className="text-[10px]">
                        {items.length}
                      </Badge>
                    </div>
                    {anyToggleable && (
                      <button
                        onClick={() => toggleGroup(items, !allOn)}
                        className="text-[11px] text-primary hover:underline"
                      >
                        {allOn ? 'Disable all' : 'Enable all'}
                      </button>
                    )}
                  </div>
                  <div className="grid gap-2 md:grid-cols-2">
                    {items.map((r) => {
                      const enabled = r.required
                        ? true
                        : draft[r.key] ?? true;
                      return (
                        <div
                          key={r.key}
                          className="flex items-center justify-between rounded-md border border-stone-200 bg-[#FCFCFB] px-3 py-2"
                        >
                          <div className="min-w-0 pr-2">
                            <div className="text-sm font-medium truncate">
                              {r.label}
                            </div>
                            <div className="text-[11px] text-muted-foreground truncate">
                              {r.href}
                            </div>
                          </div>
                          {r.required ? (
                            <Badge variant="outline" className="text-[10px]">
                              Required
                            </Badge>
                          ) : (
                            <Switch
                              checked={enabled}
                              onCheckedChange={(v) => toggle(r.key, v)}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <Separator className="mt-4" />
                </div>
              );
            })
          )}
        </CardContent>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-[#FEFEFD] px-6 py-3.5 rounded-b-xl">
          <p className="text-xs text-stone-600">
            {role.key === 'owner'
              ? 'Clinic owner permissions are fixed across all modules.'
              : dirty
                ? 'Unsaved permission changes for this role.'
                : 'Permissions are synced for this role.'}
          </p>
          <Button
            size="sm"
            onClick={handleSave}
            disabled={!dirty || save.isPending || role.key === 'owner'}
            className="bg-slate-900 hover:bg-slate-800 text-white"
          >
            {save.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Save changes
          </Button>
        </div>
      </Card>
    </div>
  );
}
